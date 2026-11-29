"use client";

import { useActionState, useState } from "react";
import { quickLog, type QuickKind } from "@/app/actions/crm";
import { INTEREST_FOLLOWUP_DAYS } from "@/lib/constants";
import { addDays } from "@/lib/dates";
import type { FormState } from "@/lib/form";
import { FormMessage } from "./form-message";
import { SubmitButton } from "./submit-button";

const KINDS: { kind: QuickKind; label: string; placeholder: string; defaultDays?: number; dateLabel: string }[] = [
  { kind: "sent_offer", label: "Sent offer", placeholder: "What did we offer? e.g. Dove soap price list", dateLabel: "Follow up on" },
  { kind: "client_replied", label: "Client replied", placeholder: "What did they say?", dateLabel: "Follow up on" },
  { kind: "asked_price", label: "Asked price", placeholder: "Which product / quantity?", defaultDays: 1, dateLabel: "Follow up on" },
  { kind: "not_interested", label: "Not interested", placeholder: "Reason (optional)", dateLabel: "" },
  { kind: "promised", label: "Promised to send", placeholder: "What did we promise? e.g. stock photos", defaultDays: 1, dateLabel: "Send by" },
];

const REPLY_INTERESTS = ["Interested", "Requested More Details", "Asked for Price", "Negotiating", "Order Confirmed"];

export function QuickLog({ clientId, today }: { clientId: string; today: string }) {
  const [kind, setKind] = useState<QuickKind | null>(null);
  const [date, setDate] = useState("");
  const [interest, setInterest] = useState("");
  const [state, action] = useActionState(async (prev: FormState, fd: FormData) => {
    const res = await quickLog(prev, fd);
    if (res?.ok) {
      // Collapse after a successful save.
      setKind(null);
      setDate("");
      setInterest("");
    }
    return res;
  }, undefined);
  const k = KINDS.find((x) => x.kind === kind);

  function choose(next: QuickKind) {
    const def = KINDS.find((x) => x.kind === next)?.defaultDays;
    setKind(next === kind ? null : next);
    setInterest("");
    setDate(def ? addDays(today, def) : "");
  }

  function chooseInterest(i: string) {
    const next = i === interest ? "" : i;
    setInterest(next);
    const days = INTEREST_FOLLOWUP_DAYS[next];
    if (days) setDate(addDays(today, days));
  }

  return (
    <div id="log" className="card space-y-3 p-3">
      <div className="flex flex-wrap gap-2">
        {KINDS.map((x) => (
          <button
            key={x.kind}
            type="button"
            onClick={() => choose(x.kind)}
            className={x.kind === kind ? "btn-primary" : x.kind === "not_interested" ? "btn-red" : "btn"}
          >
            {x.label}
          </button>
        ))}
      </div>
      {!kind && state?.ok && <FormMessage state={state} />}

      {k && (
        <form action={action} className="space-y-3">
          <input type="hidden" name="clientId" value={clientId} />
          <input type="hidden" name="kind" value={k.kind} />
          <input type="hidden" name="interest" value={interest} />
          <textarea
            name="summary"
            rows={2}
            className="input"
            placeholder={k.placeholder}
            required={k.kind === "promised"}
            autoFocus
          />

          {k.kind === "client_replied" && (
            <div className="flex flex-wrap gap-1.5">
              {REPLY_INTERESTS.map((i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => chooseInterest(i)}
                  className={`btn-sm ${interest === i ? "btn-primary" : "btn"}`}
                >
                  {i}
                  {INTEREST_FOLLOWUP_DAYS[i] ? ` +${INTEREST_FOLLOWUP_DAYS[i]}` : ""}
                </button>
              ))}
            </div>
          )}

          {k.kind !== "not_interested" && (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs text-gray-600">{k.dateLabel}</span>
              {[1, 3, 7].map((d) => (
                <button
                  key={d}
                  type="button"
                  className={`btn-sm ${date === addDays(today, d) ? "btn-primary" : "btn"}`}
                  onClick={() => setDate(addDays(today, d))}
                >
                  +{d}
                </button>
              ))}
              <input
                type="date"
                name="followupDate"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="input w-auto"
              />
              {date && (
                <button type="button" className="text-xs text-gray-500 underline" onClick={() => setDate("")}>
                  clear
                </button>
              )}
            </div>
          )}

          <div className="flex items-center gap-3">
            <SubmitButton>Save</SubmitButton>
            <button type="button" className="btn" onClick={() => setKind(null)}>Cancel</button>
            <FormMessage state={state?.error ? state : undefined} />
          </div>
        </form>
      )}
    </div>
  );
}
