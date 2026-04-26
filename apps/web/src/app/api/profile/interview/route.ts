import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { interviewTurn, type InterviewMessage } from "@opposite/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const body = (await req.json()) as { messages: InterviewMessage[] };
  if (!Array.isArray(body.messages)) {
    return NextResponse.json({ error: "messages required" }, { status: 400 });
  }

  try {
    const resp = await interviewTurn(body.messages);

    let assistantText = "";
    let savedMarkdown: string | null = null;
    for (const block of resp.content) {
      if (block.type === "text") assistantText += block.text;
      if (block.type === "tool_use" && block.name === "save_profile") {
        const input = block.input as { markdown?: string };
        if (input.markdown) savedMarkdown = input.markdown;
      }
    }

    return NextResponse.json({
      assistantText,
      savedMarkdown,
      stopReason: resp.stop_reason,
    });
  } catch (e) {
    const msg = e instanceof Error ? e.message : "unknown";
    return new Response(msg, { status: 500 });
  }
}
