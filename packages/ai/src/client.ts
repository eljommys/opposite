import Anthropic from "@anthropic-ai/sdk";

export const MODEL = "claude-opus-4-7";

let _client: Anthropic | null = null;

export function client(): Anthropic {
  if (!_client) {
    // Prefer OPPOSITE_ANTHROPIC_API_KEY first because some shells (e.g.
    // Claude Code CLI) export an empty `ANTHROPIC_API_KEY=` for safety,
    // which then shadows the value loaded from .env.local at process spawn.
    const apiKey =
      (process.env.OPPOSITE_ANTHROPIC_API_KEY || "").trim() ||
      (process.env.ANTHROPIC_API_KEY || "").trim();
    if (!apiKey) {
      throw new Error(
        "OPPOSITE_ANTHROPIC_API_KEY (o ANTHROPIC_API_KEY) missing. " +
          "Si tu shell exporta ANTHROPIC_API_KEY vacío (Claude Code CLI), " +
          "usa el nombre OPPOSITE_ANTHROPIC_API_KEY en .env.local.",
      );
    }
    _client = new Anthropic({ apiKey });
  }
  return _client;
}
