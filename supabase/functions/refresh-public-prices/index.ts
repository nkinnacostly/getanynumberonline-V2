// ============================================================
// Edge Function: refresh-public-prices  (cron, every 5 minutes)
//
// Keeps public.public_prices current for the public pages (/pricing,
// /numbers/*, /receive-sms/*), a few prices at a time.
//
// Why this exists: SMSPool answers one price per (service, country) pair, and
// /pricing needs 96 of them. The site used to ask for all 96 while rendering.
// SMSPool answered the first 60 and refused the rest, so on 2026-12-31 every
// Philippine and Indonesian price, and all of Signal and Uber, went out as
// "n/a" while they were in stock. Now this job asks slowly, and a pair that
// gets no answer keeps its last good price.
//
// Pace: BATCH pairs a run, one every GAP_MS plus the request itself, is about
// 30 requests a minute at most. 288 pairs at 24 a run is a full pass an hour.
//
// PROTECTED: called by pg_cron with x-reconcile-secret (_shared/reconcile-auth.ts).
// ============================================================

import { createClient } from "https://esm.sh/@supabase/supabase-js@2";
import { applyMarkup } from "../_shared/number-markup.ts";
import { isReconcileAuthorized } from "../_shared/reconcile-auth.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers":
    "authorization, x-client-info, apikey, content-type, x-reconcile-secret",
};

const BATCH = 24;
const GAP_MS = 1500;
/** Older than this and the job is not keeping up: say so where alerts look. */
const STALE_ALERT_MS = 6 * 60 * 60 * 1000;

interface Pair {
  service_id: number;
  country_id: number;
}

type Answer =
  | { kind: "price"; price: number; successRate: number | null }
  /** SMSPool answered, and sells nothing for this pair. */
  | { kind: "none" }
  | { kind: "limited" }
  | { kind: "failed"; reason: string };

/**
 * One keyless price lookup. "No answer" must never look like "no stock":
 * only a well-formed reply counts, everything else leaves the row alone.
 */
async function askPrice({ service_id, country_id }: Pair): Promise<Answer> {
  try {
    const body = new FormData();
    body.append("service", String(service_id));
    body.append("country", String(country_id));
    const res = await fetch("https://api.smspool.net/request/price", {
      method: "POST",
      body,
      signal: AbortSignal.timeout(10_000),
    });
    if (res.status === 429) return { kind: "limited" };
    if (!res.ok) return { kind: "failed", reason: `HTTP ${res.status}` };

    // Checked 2026-12-31: a pair it doesn't sell is answered with a bare 0.
    const reply: unknown = await res.json();
    if (reply === 0) return { kind: "none" };
    if (!reply || typeof reply !== "object" || !("price" in reply)) {
      return { kind: "failed", reason: "unexpected response shape" };
    }
    const json = reply as {
      price: string | number | null;
      success_rate?: string | number | null;
    };
    const raw = parseFloat(String(json.price ?? ""));
    if (!Number.isFinite(raw) || raw <= 0) return { kind: "none" };

    const rate = parseFloat(String(json.success_rate ?? ""));
    return {
      kind: "price",
      price: applyMarkup(raw),
      successRate: Number.isFinite(rate) ? Math.round(rate) : null,
    };
  } catch (err: unknown) {
    return { kind: "failed", reason: err instanceof Error ? err.message : String(err) };
  }
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const supabase = createClient(
      Deno.env.get("SUPABASE_URL")!,
      Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
    );
    if (!(await isReconcileAuthorized(req, supabase))) {
      return errorResponse("Forbidden", 403);
    }

    // Whoever has waited longest goes first, so no pair can be starved.
    const { data: due, error: dueError } = await supabase
      .from("public_prices")
      .select("service_id, country_id")
      .order("attempted_at", { ascending: true, nullsFirst: true })
      .limit(BATCH);
    if (dueError) throw dueError;

    const counts = { price: 0, none: 0, failed: 0 };
    let limited = false;

    for (const [i, pair] of ((due ?? []) as Pair[]).entries()) {
      if (i > 0) await new Promise((r) => setTimeout(r, GAP_MS));

      const answer = await askPrice(pair);
      if (answer.kind === "limited") {
        // Asking again only extends the block. These rows are untouched, so
        // they are first in line on the next run.
        limited = true;
        console.warn(`refresh-public-prices: rate limited after ${i} lookups, stopping`);
        break;
      }

      const now = new Date().toISOString();
      const change: Record<string, unknown> = { attempted_at: now };
      if (answer.kind === "price") {
        Object.assign(change, {
          price: answer.price, success_rate: answer.successRate, priced_at: now,
        });
      } else if (answer.kind === "none") {
        Object.assign(change, { price: null, success_rate: null, priced_at: now });
      } else {
        console.warn(
          `refresh-public-prices: service ${pair.service_id} country ${pair.country_id}: ${answer.reason}`,
        );
      }
      const { error } = await supabase
        .from("public_prices")
        .update(change)
        .match({ service_id: pair.service_id, country_id: pair.country_id });
      if (error) throw error;
      counts[answer.kind]++;
    }

    const { count: stale, error: staleError } = await supabase
      .from("public_prices")
      .select("*", { count: "exact", head: true })
      .lt("priced_at", new Date(Date.now() - STALE_ALERT_MS).toISOString());
    if (staleError) throw staleError;
    if (stale) {
      console.error(`ALERT refresh-public-prices: ${stale} prices have had no answer for over 6 hours`);
    }

    return jsonResponse({ success: true, ...counts, limited, stale: stale ?? 0 });
  } catch (err: unknown) {
    console.error("refresh-public-prices unhandled error:", err);
    return errorResponse("Internal server error", 500);
  }
});

function jsonResponse(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
function errorResponse(message: string, status: number) {
  return new Response(JSON.stringify({ success: false, error: message }), {
    status,
    headers: { ...corsHeaders, "Content-Type": "application/json" },
  });
}
