"use client";

import { useState } from "react";
import Link from "next/link";
import { useTableParams } from "@/hooks/useTableParams";
import { DASHBOARD_PAGE_SIZE, DASHBOARD_PAGE_SIZES } from "@/lib/pagination";
import LocalTime, { SHORT_DATETIME } from "@/components/site/LocalTime";
import { createClient } from "@/lib/supabase/client";
import Pager from "@/components/dashboard/Pager";
import { formatBytes } from "@/lib/esim-api";
import { formatPhone } from "@/lib/phone";

export type HistoryTab = "orders" | "rentals" | "esims";

export interface OrderRow {
  id: string;
  created_at: string;
  service_name: string | null;
  country_name: string | null;
  phone_number: string | null;
  status: string;
  cost: number;
}

export interface RentalRow {
  id: string;
  created_at: string;
  service_name: string | null;
  country_name: string | null;
  phone_number: string | null;
  days: number;
  status: string;
  cost: number;
}

export interface EsimHistoryRow {
  id: string;
  created_at: string;
  country_name: string | null;
  country: string | null;
  data_gb: number | null;
  /** Authoritative volume from the provider; data_gb is the display fallback. */
  total_bytes: number | null;
  iccid: string | null;
  duration_days: number | null;
  status: string;
  cost: number;
}

interface Message {
  code: string;
  full_sms: string | null;
}

const STATUS_TABS: Record<HistoryTab, { id: string; label: string }[]> = {
  orders: [
    { id: "all", label: "All" },
    { id: "active", label: "Active" },
    { id: "cancelled", label: "Cancelled" },
    { id: "expired", label: "Expired" },
    { id: "refunded", label: "Refunded" },
  ],
  rentals: [
    { id: "all", label: "All" },
    { id: "active", label: "Active" },
    { id: "expired", label: "Expired" },
    { id: "cancelled", label: "Cancelled" },
  ],
  esims: [
    { id: "all", label: "All" },
    { id: "active", label: "Active" },
    { id: "expired", label: "Expired" },
    { id: "cancelled", label: "Cancelled" },
    { id: "archived", label: "Archived" },
    { id: "failed", label: "Failed" },
  ],
};

function statusBadge(status: string) {
  const map: Record<string, { bg: string; color: string; border: string }> = {
    pending: { bg: "color-mix(in srgb, var(--warning) 12%, transparent)", color: "var(--warning)", border: "color-mix(in srgb, var(--warning) 32%, transparent)" },
    active: { bg: "color-mix(in srgb, var(--accent) 10%, transparent)", color: "var(--accent)", border: "color-mix(in srgb, var(--accent) 32%, transparent)" },
    completed: { bg: "color-mix(in srgb, var(--accent) 10%, transparent)", color: "var(--accent)", border: "color-mix(in srgb, var(--accent) 32%, transparent)" },
    cancelled: { bg: "color-mix(in srgb, var(--danger) 10%, transparent)", color: "var(--danger)", border: "color-mix(in srgb, var(--danger) 32%, transparent)" },
    failed: { bg: "color-mix(in srgb, var(--danger) 10%, transparent)", color: "var(--danger)", border: "color-mix(in srgb, var(--danger) 32%, transparent)" },
    expired: { bg: "var(--field)", color: "var(--muted)", border: "var(--line-strong)" },
    archived: { bg: "var(--field)", color: "var(--muted)", border: "var(--line-strong)" },
    refunded: { bg: "color-mix(in srgb, var(--warning) 12%, transparent)", color: "var(--warning)", border: "color-mix(in srgb, var(--warning) 32%, transparent)" },
  };
  const s = map[status] || map.expired;
  return (
    <span
      className="inline-block px-2 py-0.5 rounded text-[10px] font-mono font-medium uppercase"
      style={{ backgroundColor: s.bg, color: s.color, border: `1px solid ${s.border}` }}
    >
      {status}
    </span>
  );
}


export default function HistoryClient({
  tab,
  status,
  page,
  pageSize,
  total,
  loadError,
  orders,
  rentals,
  esims,
}: {
  tab: HistoryTab;
  status: string;
  page: number;
  pageSize: number;
  total: number;
  /** The server query errored — say so instead of implying an empty history. */
  loadError?: boolean;
  orders: OrderRow[];
  rentals: RentalRow[];
  esims: EsimHistoryRow[];
}) {
  /**
   * Paging and both filters live in the URL, and the server render is what
   * fetches the rows — so these are real navigations, not a shallow rewrite.
   */
  const { setPage, setSize, setFilter, apply } = useTableParams({
    source: "server",
    defaultSize: DASHBOARD_PAGE_SIZE,
  });
  const [expandedId, setExpandedId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Record<string, Message | null>>({});

  const totalPages = Math.max(1, Math.ceil(total / pageSize));

  // Switching tab clears the status too: "refunded" is an order status and
  // means nothing on the eSIM list.
  const goTab = (t: HistoryTab) =>
    apply({ tab: t === "orders" ? null : t, status: null, page: 1 });
  const goStatus = (s: string) => setFilter("status", s === "all" ? null : s);

  const toggleRow = async (order: OrderRow) => {
    if (expandedId === order.id) {
      setExpandedId(null);
      return;
    }
    setExpandedId(order.id);
    if (messages[order.id] === undefined) {
      const supabase = createClient();
      // messages.order_id is the orders ROW id, not the SMSPool reference.
      // maybeSingle, because "no SMS yet" is an ordinary state, not an error.
      const { data, error } = await supabase
        .from("messages")
        .select("code, full_sms")
        .eq("order_id", order.id)
        .order("received_at", { ascending: false })
        .limit(1)
        .maybeSingle();
      if (error) console.error("history: could not load SMS", error.message);
      setMessages((prev) => ({ ...prev, [order.id]: (data as Message) ?? null }));
    }
  };

  const chip = (id: string, label: string, active: boolean, onClick: () => void) => (
    <button
      key={id}
      onClick={onClick}
      className="px-3 py-1.5 rounded-lg text-xs font-medium transition-colors"
      style={{
        backgroundColor: active ? "var(--field)" : "transparent",
        color: active ? "var(--accent)" : "var(--muted)",
        border: `1px solid ${active ? "var(--accent)" : "var(--line)"}`,
      }}
    >
      {label}
    </button>
  );

  const rows =
    tab === "orders" ? orders : tab === "rentals" ? rentals : esims;

  return (
    <div>
      {/* Header + tabs */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 mb-4">
        <h1 className="text-2xl font-bold" style={{ color: "var(--foreground)" }}>
          History
        </h1>
        <div className="flex gap-2">
          {chip("orders", "One-time orders", tab === "orders", () => goTab("orders"))}
          {chip("rentals", "Rentals", tab === "rentals", () => goTab("rentals"))}
          {chip("esims", "eSIMs", tab === "esims", () => goTab("esims"))}
        </div>
      </div>

      {/* Status filter */}
      <div className="flex gap-2 flex-wrap mb-5">
        {STATUS_TABS[tab].map((f) =>
          chip(f.id, f.label, f.id === status, () => goStatus(f.id)),
        )}
      </div>

      {loadError ? (
        <div className="text-center py-16">
          <p className="text-sm mb-2" style={{ color: "var(--danger)" }} role="alert">
            We could not load your {tab}. Your records are safe. Please
            refresh, and contact support if this keeps happening.
          </p>
        </div>
      ) : rows.length === 0 ? (
        <div className="text-center py-16">
          <p className="text-sm mb-2" style={{ color: "var(--muted)" }}>
            {status === "all" ? `No ${tab} yet.` : `No ${status} ${tab}.`}
          </p>
          <Link
            href={
              tab === "orders"
                ? "/dashboard"
                : tab === "rentals"
                  ? "/dashboard/rentals"
                  : "/dashboard/esim"
            }
            className="text-sm font-medium hover:underline"
            style={{ color: "var(--accent)" }}
          >
            {tab === "orders"
              ? "Get a number →"
              : tab === "rentals"
                ? "Rent a number →"
                : "Buy an eSIM →"}
          </Link>
        </div>
      ) : (
        <div
          className="rounded-xl overflow-hidden"
          style={{ border: "1px solid var(--line)" }}
        >
          {tab === "orders"
            ? orders.map((o, i) => (
                <div
                  key={o.id}
                  style={{ borderTop: i === 0 ? "none" : "1px solid var(--line)" }}
                >
                  <button
                    onClick={() => toggleRow(o)}
                    className="w-full text-left px-4 py-3.5 flex items-center justify-between gap-3"
                  >
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        {statusBadge(o.status)}
                        <span className="text-[13px]" style={{ color: "var(--foreground)" }}>
                          {o.service_name || "Unknown service"}
                        </span>
                      </div>
                      <div
                        className="font-mono text-[11px] mt-1 truncate"
                        style={{ color: "var(--muted)" }}
                      >
                        <LocalTime iso={o.created_at} options={SHORT_DATETIME} /> · {o.country_name || "Unknown country"}
                        {o.phone_number ? ` · ${formatPhone(o.phone_number, o.country_name)}` : ""}
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-mono text-sm" style={{ color: "var(--accent)" }}>
                        ${o.cost.toFixed(2)}
                      </div>
                      <div className="text-[10px] mt-1" style={{ color: "var(--muted)" }}>
                        {expandedId === o.id ? "▲ hide" : "▼ code"}
                      </div>
                    </div>
                  </button>

                  {expandedId === o.id && (
                    <div className="px-4 pb-4 pt-1" style={{ backgroundColor: "var(--field)" }}>
                      {messages[o.id] === undefined ? (
                        <div className="flex items-center gap-2 py-2">
                          <span
                            className="auth-spinner"
                            style={{ borderColor: "var(--accent)", borderTopColor: "transparent" }}
                          />
                          <span className="text-xs" style={{ color: "var(--muted)" }}>
                            Loading…
                          </span>
                        </div>
                      ) : messages[o.id] === null ? (
                        <p className="text-xs py-2" style={{ color: "var(--muted)" }}>
                          No SMS received for this order
                        </p>
                      ) : (
                        <div
                          className="rounded-lg p-3"
                          style={{ backgroundColor: "var(--surface)", border: "1px solid var(--line)" }}
                        >
                          <p className="text-xs mb-1" style={{ color: "var(--muted)" }}>
                            Received code
                          </p>
                          <p className="font-mono text-2xl font-bold" style={{ color: "var(--accent)" }}>
                            {messages[o.id]!.code}
                          </p>
                          {messages[o.id]!.full_sms && (
                            <p className="text-xs mt-2" style={{ color: "var(--muted)" }}>
                              {messages[o.id]!.full_sms}
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ))
            : tab === "rentals"
            ? rentals.map((r, i) => (
                <div
                  key={r.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                  style={{ borderTop: i === 0 ? "none" : "1px solid var(--line)" }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {statusBadge(r.status)}
                      <span className="text-[13px]" style={{ color: "var(--foreground)" }}>
                        {r.service_name}
                      </span>
                    </div>
                    <div
                      className="font-mono text-[11px] mt-1 truncate"
                      style={{ color: "var(--muted)" }}
                    >
                      <LocalTime iso={r.created_at} options={SHORT_DATETIME} /> · {r.country_name}
                      {r.phone_number ? ` · ${formatPhone(r.phone_number, r.country_name)}` : ""} · {r.days}d
                    </div>
                  </div>
                  <div className="font-mono text-sm shrink-0" style={{ color: "var(--accent)" }}>
                    ${r.cost.toFixed(2)}
                  </div>
                </div>
              ))
            : esims.map((e, i) => (
                <div
                  key={e.id}
                  className="px-4 py-3.5 flex items-center justify-between gap-3"
                  style={{ borderTop: i === 0 ? "none" : "1px solid var(--line)" }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      {statusBadge(e.status)}
                      <span className="text-[13px]" style={{ color: "var(--foreground)" }}>
                        {e.country_name || e.country || "eSIM"}
                      </span>
                    </div>
                    <div
                      className="font-mono text-[11px] mt-1 truncate"
                      style={{ color: "var(--muted)" }}
                    >
                      <LocalTime iso={e.created_at} options={SHORT_DATETIME} /> ·{" "}
                      {e.total_bytes
                        ? formatBytes(e.total_bytes)
                        : `${e.data_gb ?? "?"} GB`}
                      {e.duration_days ? ` · ${e.duration_days}d` : ""}
                      {e.iccid ? ` · ${e.iccid}` : ""}
                    </div>
                  </div>
                  <div className="font-mono text-sm shrink-0" style={{ color: "var(--accent)" }}>
                    ${e.cost.toFixed(2)}
                  </div>
                </div>
              ))}
        </div>
      )}

      <Pager
        page={page}
        totalPages={totalPages}
        onPage={setPage}
        size={pageSize}
        onSize={setSize}
        total={total}
        sizes={DASHBOARD_PAGE_SIZES}
      />
    </div>
  );
}
