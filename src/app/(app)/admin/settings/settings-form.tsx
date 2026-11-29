"use client";

import { useActionState } from "react";
import { saveSettings } from "@/app/actions/admin";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { useKeepForm } from "@/components/use-keep-form";
import { SETTING_LABELS, SETTING_KEYS, type SettingsShape } from "@/lib/constants";

export function SettingsForm({ settings }: { settings: SettingsShape }) {
  const [state, action] = useActionState(saveSettings, undefined);
  const { onSubmit, pending } = useKeepForm(action);
  return (
    <form onSubmit={onSubmit} className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        {SETTING_KEYS.map((k) => (
          <div key={k} className="card p-3">
            <label className="label" htmlFor={k}>{SETTING_LABELS[k]} — one per line</label>
            <textarea id={k} name={k} defaultValue={settings[k].join("\n")} rows={k === "brands" ? 12 : 6} className="input" />
          </div>
        ))}
      </div>
      <div className="flex items-center gap-3">
        <SubmitButton pending={pending}>Save settings</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}
