import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import {
  CATALOG,
  listCoinbasePairs,
  searchCatalog,
  searchYahoo,
  type CatalogEntry,
  type CatalogKind,
} from "@opposite/prices";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const VALID_KINDS: CatalogKind[] = ["crypto", "metal", "equity", "cash"];

function asKind(s: string | null): CatalogKind | undefined {
  if (!s) return undefined;
  return (VALID_KINDS as string[]).includes(s) ? (s as CatalogKind) : undefined;
}

export async function GET(req: Request) {
  const session = await getServerSession(authOptions);
  if (!session) return NextResponse.json({ error: "unauthorized" }, { status: 401 });

  const url = new URL(req.url);
  const q = (url.searchParams.get("q") ?? "").trim();
  const kind = asKind(url.searchParams.get("kind"));

  // Local catalog first (always present, even with empty q).
  const local = searchCatalog(q, kind);
  const seen = new Set<string>(local.map((c) => c.symbol.toUpperCase()));
  const results: CatalogEntry[] = [...local];

  // Live search only when there's a meaningful query.
  if (q.length >= 2) {
    if (!kind || kind === "crypto") {
      try {
        const products = await listCoinbasePairs();
        const upper = q.toUpperCase();
        const matches = products
          .filter((p) => p.status === "online" && p.quote_currency === "USD")
          .filter((p) => p.base_currency.startsWith(upper));
        for (const p of matches) {
          const sym = p.base_currency;
          if (seen.has(sym)) continue;
          seen.add(sym);
          results.push({
            symbol: sym,
            name: p.display_name ?? sym,
            kind: "crypto",
            priceSource: "coinbase",
            priceSourceId: p.id,
            currency: "USD",
            category: "live",
          });
        }
      } catch {
        // ignore live failures, catalog still served
      }
    }

    if (!kind || kind === "equity" || kind === "cash") {
      try {
        const hits = await searchYahoo(q);
        for (const h of hits) {
          const sym = h.symbol;
          if (seen.has(sym.toUpperCase())) continue;
          // FX symbols like EURUSD=X have quoteType=CURRENCY; classify as cash.
          const inferredKind: CatalogKind =
            h.quoteType === "CURRENCY" ? "cash" : "equity";
          if (kind && inferredKind !== kind) continue;
          seen.add(sym.toUpperCase());
          results.push({
            symbol: sym,
            name: h.exchange ? `${h.name} · ${h.exchange}` : h.name,
            kind: inferredKind,
            priceSource: "yahoo",
            priceSourceId: sym,
            currency: "USD",
            category: "live",
          });
        }
      } catch {
        // ignore live failures
      }
    }
  }

  return NextResponse.json({ results: results.slice(0, 30) });
}

// Avoid unused import warning when CATALOG is referenced indirectly above.
void CATALOG;
