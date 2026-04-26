import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { dirname, join } from "node:path";
import { client, MODEL } from "./client";
import {
  RecommendationOutputSchema,
  type RecommendationOutput,
  type Snapshot,
} from "./schemas";

const __dirname = dirname(fileURLToPath(import.meta.url));

let _systemPrompt: string | null = null;
async function systemPrompt(): Promise<string> {
  if (_systemPrompt) return _systemPrompt;
  _systemPrompt = await readFile(
    join(__dirname, "prompts", "system.md"),
    "utf-8",
  );
  return _systemPrompt;
}

export type RecommendInput = {
  profileMarkdown: string;
  snapshot: Snapshot;
};

export type RecommendResult = {
  output: RecommendationOutput;
  raw: string;
  tokenUsage: { inputTokens: number; outputTokens: number; cacheReadInputTokens?: number; cacheCreationInputTokens?: number };
};

export async function generateRecommendation(
  input: RecommendInput,
): Promise<RecommendResult> {
  const sys = await systemPrompt();
  const c = client();

  const resp = await c.messages.create({
    model: MODEL,
    max_tokens: 4096,
    system: [
      {
        type: "text",
        text: sys,
        cache_control: { type: "ephemeral" },
      },
    ],
    messages: [
      {
        role: "user",
        content: [
          {
            type: "text",
            text: `## Perfil de inversor\n\n${input.profileMarkdown}`,
            cache_control: { type: "ephemeral" },
          },
          {
            type: "text",
            text: `## Snapshot actual\n\n\`\`\`json\n${JSON.stringify(input.snapshot, null, 2)}\n\`\`\`\n\nGenera la recomendación con el formato JSON especificado.`,
          },
        ],
      },
    ],
  });

  const textBlock = resp.content.find((b) => b.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Claude no devolvió texto");
  }

  const json = extractJson(textBlock.text);
  const parsed = RecommendationOutputSchema.parse(json);

  return {
    output: parsed,
    raw: textBlock.text,
    tokenUsage: {
      inputTokens: resp.usage.input_tokens,
      outputTokens: resp.usage.output_tokens,
      cacheReadInputTokens: resp.usage.cache_read_input_tokens ?? undefined,
      cacheCreationInputTokens:
        resp.usage.cache_creation_input_tokens ?? undefined,
    },
  };
}

function extractJson(text: string): unknown {
  const fence = text.match(/```json\s*([\s\S]*?)```/);
  const raw = fence ? fence[1] : text;
  return JSON.parse(raw.trim());
}

export type StreamEvent =
  | { type: "status"; message: string }
  | { type: "delta"; text: string }
  | { type: "done"; result: RecommendResult }
  | { type: "error"; message: string };

export async function* streamRecommendation(
  input: RecommendInput,
): AsyncGenerator<StreamEvent> {
  const sys = await systemPrompt();
  const c = client();

  yield { type: "status", message: "Llamando a Claude…" };

  let raw = "";
  let usage: RecommendResult["tokenUsage"] = {
    inputTokens: 0,
    outputTokens: 0,
  };

  try {
    const stream = c.messages.stream({
      model: MODEL,
      max_tokens: 4096,
      system: [
        {
          type: "text",
          text: sys,
          cache_control: { type: "ephemeral" },
        },
      ],
      messages: [
        {
          role: "user",
          content: [
            {
              type: "text",
              text: `## Perfil de inversor\n\n${input.profileMarkdown}`,
              cache_control: { type: "ephemeral" },
            },
            {
              type: "text",
              text: `## Snapshot actual\n\n\`\`\`json\n${JSON.stringify(input.snapshot, null, 2)}\n\`\`\`\n\nGenera la recomendación con el formato JSON especificado.`,
            },
          ],
        },
      ],
    });

    // Push a bridge between SDK events and our generator.
    const queue: StreamEvent[] = [];
    let resolve: (() => void) | null = null;
    let done = false;

    const push = (e: StreamEvent) => {
      queue.push(e);
      if (resolve) {
        resolve();
        resolve = null;
      }
    };

    stream.on("text", (delta: string) => {
      raw += delta;
      push({ type: "delta", text: delta });
    });

    stream.finalMessage()
      .then((msg) => {
        usage = {
          inputTokens: msg.usage.input_tokens,
          outputTokens: msg.usage.output_tokens,
          cacheReadInputTokens: msg.usage.cache_read_input_tokens ?? undefined,
          cacheCreationInputTokens:
            msg.usage.cache_creation_input_tokens ?? undefined,
        };
        done = true;
        if (resolve) {
          resolve();
          resolve = null;
        }
      })
      .catch((err: unknown) => {
        push({
          type: "error",
          message: err instanceof Error ? err.message : "stream error",
        });
        done = true;
        if (resolve) {
          resolve();
          resolve = null;
        }
      });

    while (!done || queue.length > 0) {
      while (queue.length > 0) yield queue.shift()!;
      if (done) break;
      await new Promise<void>((r) => (resolve = r));
    }

    yield { type: "status", message: "Parseando respuesta…" };

    let json: unknown;
    try {
      json = extractJson(raw);
    } catch (e) {
      yield {
        type: "error",
        message: `JSON inválido: ${e instanceof Error ? e.message : "?"}`,
      };
      return;
    }
    const parsed = RecommendationOutputSchema.parse(json);

    yield {
      type: "done",
      result: { output: parsed, raw, tokenUsage: usage },
    };
  } catch (e) {
    yield {
      type: "error",
      message: e instanceof Error ? e.message : "stream failed",
    };
  }
}
