"use client";

import { useMemo } from "react";
import { useToast } from "@/components/dashboard/Toast";
import { useCopy } from "@/hooks/useCopy";
import { splitPhone } from "@/lib/phone";

/**
 * A number the customer paid for, with its country code held apart.
 *
 * The big button copies only the local digits, because most apps ask for the
 * country separately. The full number has its own, clearly named button for
 * apps with a single field.
 */
export default function PhoneNumberField({
  number,
  country,
}: {
  number: string;
  country: string;
}) {
  const { toast } = useToast();
  const { copy, isCopied } = useCopy();
  const parts = useMemo(() => splitPhone(number, country), [number, country]);

  const doCopy = async (text: string, key: string) => {
    const ok = await copy(text, key);
    if (!ok) toast("Couldn't copy. Select it manually", "error");
  };

  return (
    <div className="font-mono">
      <div className="flex items-stretch rounded-lg overflow-hidden bg-field border border-line-strong">
        {parts && (
          <div className="shrink-0 px-3 py-2.5 border-r border-line-strong">
            <span className="block text-[11px] text-muted">Country code</span>
            <span className="block text-lg text-foreground">{parts.callingCode}</span>
          </div>
        )}
        <button
          type="button"
          onClick={() => doCopy(parts?.local ?? number, "local")}
          aria-label={parts ? "Copy number without country code" : "Copy number"}
          className="flex-1 min-w-0 flex items-center justify-between gap-2 px-3 py-2.5 text-left"
        >
          <span className="min-w-0">
            <span className="block text-[11px] text-muted">Number</span>
            <span className="block text-lg text-foreground break-words">
              {parts?.localDisplay ?? number}
            </span>
          </span>
          <span className="text-xs text-accent shrink-0">
            {isCopied("local") ? "✓ copied" : "copy"}
          </span>
        </button>
      </div>

      {parts && (
        <>
          <p className="text-[13px] text-foreground mt-2">
            In the app, choose {country} ({parts.callingCode}) first, then paste
            the number.
          </p>
          <button
            type="button"
            onClick={() => doCopy(parts.e164, "full")}
            className="min-h-[44px] text-[13px] text-accent text-left"
          >
            {isCopied("full")
              ? `✓ copied ${parts.e164}`
              : `No country picker? Copy ${parts.e164}`}
          </button>
        </>
      )}
    </div>
  );
}
