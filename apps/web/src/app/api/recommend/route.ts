import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma, RecoTrigger } from "@opposite/db";
import { streamRecommendation, type Snapshot } from "@opposite/ai";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function sse(event: object) {
  return `data: ${JSON.stringify(event)}\n\n`;
}

export async function POST() {
  const session = await getServerSession(authOptions);
  if (!session) {
    return new Response("unauthorized", { status: 401 });
  }

  const profile = await prisma.profile.findUnique({ where: { id: 1 } });
  if (!profile) {
    return new Response("profile_missing", { status: 400 });
  }

  const assets = await prisma.asset.findMany({ include: { holdings: true } });
  const bySymbol = new Map(assets.map((a) => [a.symbol, a]));

  const valued = assets.map((a) => {
    const lotsQty = a.holdings.reduce((s, h) => s + h.quantity, 0);
    const qty =
      a.kind === "cash" ? (a.manualValue ?? 0) + lotsQty : lotsQty;
    return { a, qty, value: qty * a.currentPrice };
  });
  const totalValue = valued.reduce((s, v) => s + v.value, 0);

  const headlines = await prisma.newsItem.findMany({
    orderBy: { publishedAt: "desc" },
    take: 25,
  });
  const activeAlerts = await prisma.alert.findMany({
    where: { dismissedAt: null },
    include: { asset: true },
    take: 20,
  });

  const snapshot: Snapshot = {
    totalValue,
    currency: "USD",
    holdings: valued.map(({ a, qty, value }) => {
      const currentPct = totalValue > 0 ? (value / totalValue) * 100 : 0;
      const dev = currentPct - a.targetPct;
      let state: "in" | "over" | "under" = "in";
      if (dev > a.tolerancePct) state = "over";
      else if (dev < -a.tolerancePct) state = "under";
      return {
        symbol: a.symbol,
        name: a.name,
        kind: a.kind,
        quantity: qty,
        price: a.currentPrice,
        value,
        currentPct,
        targetPct: a.targetPct,
        tolerancePct: a.tolerancePct,
        state,
      };
    }),
    alerts: activeAlerts.map((al) => ({
      symbol: al.asset.symbol,
      kind: al.kind,
      currentPct: al.currentPct,
      targetPct: al.targetPct,
      suggestedDeltaQty: al.suggestedDeltaQty,
      suggestedDeltaValue: al.suggestedDeltaValue,
    })),
    headlines: headlines.map((h) => ({
      source: h.feedSource,
      title: h.title,
      publishedAt: h.publishedAt.toISOString(),
      tags: h.assetTags,
    })),
  };

  const encoder = new TextEncoder();

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const send = (event: object) =>
        controller.enqueue(encoder.encode(sse(event)));

      const heartbeat = setInterval(() => {
        controller.enqueue(encoder.encode(":\n\n"));
      }, 15000);

      try {
        send({
          type: "status",
          message: `Snapshot listo (${snapshot.holdings.length} activos, ${snapshot.headlines.length} headlines).`,
        });

        let finalRaw = "";
        let finalOutput: unknown = null;
        let finalUsage: unknown = null;

        for await (const ev of streamRecommendation({
          profileMarkdown: profile.markdown,
          snapshot,
        })) {
          if (ev.type === "delta") {
            finalRaw += ev.text;
            send({ type: "delta", text: ev.text });
          } else if (ev.type === "status") {
            send(ev);
          } else if (ev.type === "error") {
            send(ev);
          } else if (ev.type === "done") {
            finalOutput = ev.result.output;
            finalUsage = ev.result.tokenUsage;
            finalRaw = ev.result.raw;
          }
        }

        if (!finalOutput) {
          send({ type: "error", message: "No se obtuvo recomendación válida." });
          clearInterval(heartbeat);
          controller.close();
          return;
        }

        send({ type: "status", message: "Persistiendo…" });

        const rec = await prisma.recommendation.create({
          data: {
            trigger: RecoTrigger.manual,
            inputSnapshot: snapshot as unknown as object,
            responseMarkdown: (finalOutput as { commentary: string }).commentary,
            responseJson: finalOutput as object,
            tokenUsage: finalUsage as object,
          },
        });

        const now = new Date();
        for (const item of (finalOutput as {
          riskAssessment: {
            symbol: string;
            riskScore: number;
            aiTargetPct: number;
            rationale: string;
          }[];
        }).riskAssessment) {
          const asset = bySymbol.get(item.symbol);
          if (!asset) continue;
          const lo = Math.max(0, asset.targetPct - asset.tolerancePct);
          const hi = Math.min(100, asset.targetPct + asset.tolerancePct);
          const clamped = Math.min(hi, Math.max(lo, item.aiTargetPct));
          await prisma.$transaction([
            prisma.assetRiskAssessment.create({
              data: {
                assetId: asset.id,
                recommendationId: rec.id,
                riskScore: item.riskScore,
                aiTargetPct: clamped,
                aiTargetRaw: item.aiTargetPct,
                rationale: item.rationale,
              },
            }),
            prisma.asset.update({
              where: { id: asset.id },
              data: {
                aiTargetPct: clamped,
                aiTargetUpdatedAt: now,
                aiRiskScore: item.riskScore,
              },
            }),
          ]);
        }

        send({ type: "done", id: rec.id });
      } catch (e) {
        controller.enqueue(
          encoder.encode(
            sse({
              type: "error",
              message: e instanceof Error ? e.message : "unknown",
            }),
          ),
        );
      } finally {
        clearInterval(heartbeat);
        controller.close();
      }
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
