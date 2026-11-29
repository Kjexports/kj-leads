"use client";

import { useActionState, useState } from "react";
import { addActivity } from "@/app/actions/crm";
import {
  ACTIVITY_TYPES, CHANNELS, DIRECTIONS, INTEREST_FOLLOWUP_DAYS, INTERESTS, type SettingsShape,
} from "@/lib/constants";
import { addDays } from "@/lib/dates";
import type { FormState } from "@/lib/form";
import { FormMessage } from "./form-message";
import { SubmitButton } from "./submit-button";
import { useKeepForm } from "./use-keep-form";

export function ActivityForm({
  clientId, today, me, settings,
}: {
  clientId: string; today: string; me: string; settings: SettingsShape;
}) {
  const [date, setDate] = useState(today);
  const [followup, setFollowup] = useState("");
  const [round, setRound] = useState(0);
  const [state, action] = useActionState(async (prev: FormState, fd: FormData) => {
    const r = await addActivity(prev, fd);
    if (r?.ok) {
      setRound((n) => n + 1); // fresh, empty form after a save
      setFollowup("");
    }
    return r;
  }, undefined);
  const { onSubmit, pending } = useKeepForm(action);

  return (
    <form key={round} onSubmit={onSubmit} className="grid gap-3 sm:grid-cols-2">
      <input type="hidden" name="clientId" value={clientId} />
      <L label="Date"><input type="date" name="date" value={date} onChange={(e) => setDate(e.target.value)} className="input" /></L>
      <L label="Time"><input type="time" name="time" className="input" /></L>
      <L label="Direction"><S name="direction" options={[...DIRECTIONS]} /></L>
      <L label="Channel"><S name="channel" options={[...CHANNELS]} /></L>
      <L label="Type"><S name="type" options={[...ACTIVITY_TYPES]} /></L>
      <L label="Interest">
        <select
          name="interest"
          className="input"
          defaultValue=""
          onChange={(e) => {
            const d = INTEREST_FOLLOWUP_DAYS[e.target.value];
            if (d) setFollowup(addDays(date || today, d));
          }}
        >
          <option value="">—</option>
          {INTERESTS.map((i) => <option key={i} value={i}>{i}{INTEREST_FOLLOWUP_DAYS[i] ? ` (+${INTEREST_FOLLOWUP_DAYS[i]}d)` : ""}</option>)}
        </select>
      </L>
      <L label="Brands (comma separated)"><input name="brands" className="input" list="brands-act" /></L>
      <L label="Offer / price"><input name="offer" className="input" /></L>
      <L label="Currency"><S name="currency" options={settings.currencies} blank /></L>
      <L label="Unit"><S name="unit" options={settings.units} blank /></L>
      <L label="Summary" wide><textarea name="summary" rows={2} className="input" /></L>
      <L label="Client response" wide><textarea name="response" rows={2} className="input" /></L>
      <L label="Follow-up date"><input type="date" name="followupDate" value={followup} onChange={(e) => setFollowup(e.target.value)} className="input" /></L>
      <L label="Next action"><input name="nextAction" className="input" /></L>
      <L label="Handled by"><S name="handledBy" options={settings.employees} value={me} /></L>
      <datalist id="brands-act">{settings.brands.map((b) => <option key={b} value={b} />)}</datalist>
      <div className="flex items-center gap-3 sm:col-span-2">
        <SubmitButton pending={pending}>Save activity</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

function L({ label, children, wide }: { label: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={wide ? "sm:col-span-2" : ""}>
      <span className="label">{label}</span>
      {children}
    </div>
  );
}

function S({ name, options, value, blank }: { name: string; options: string[]; value?: string; blank?: boolean }) {
  const opts = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <select name={name} defaultValue={value ?? (blank ? "" : options[0])} className="input">
      {blank && <option value="">—</option>}
      {opts.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}
