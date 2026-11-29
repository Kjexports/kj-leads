"use client";

import { useActionState } from "react";
import { saveClient } from "@/app/actions/crm";
import { CLIENT_STATUSES, LEAD_TEMPERATURES, PRIORITIES } from "@/lib/constants";
import type { SettingsShape } from "@/lib/constants";
import { FormMessage } from "./form-message";
import { SubmitButton } from "./submit-button";
import { useKeepForm } from "./use-keep-form";

export type ClientFormValues = {
  id?: string;
  name?: string;
  company?: string | null;
  designation?: string | null;
  country?: string | null;
  city?: string | null;
  website?: string | null;
  clientType?: string | null;
  whatsapp?: string | null;
  phones?: string[];
  emails?: string[];
  brands?: string[];
  productsText?: string | null;
  targetMarket?: string | null;
  requirements?: string | null;
  status?: string;
  handledBy?: string | null;
  leadTemperature?: string | null;
  priority?: string | null;
  notes?: string | null;
  source?: string | null;
};

export function ClientForm({
  values,
  settings,
  countries,
}: {
  values: ClientFormValues;
  settings: SettingsShape;
  countries: string[];
}) {
  const [state, action] = useActionState(saveClient, undefined);
  const { onSubmit, pending } = useKeepForm(action);
  const v = values;
  const allCountries = [...new Set([...settings.countries, ...countries])];

  return (
    <form onSubmit={onSubmit} className="space-y-4">
      {v.id && <input type="hidden" name="id" value={v.id} />}
      <div className="card grid gap-3 p-4 sm:grid-cols-2">
        <Field label="Name" name="name" value={v.name} autoFocus />
        <Field label="Company" name="company" value={v.company} />
        <Field label="WhatsApp (with country code, e.g. +90 555 000 0001)" name="whatsapp" value={v.whatsapp} type="tel" />
        <Field label="Designation" name="designation" value={v.designation} />
        <Field label="Country" name="country" value={v.country} list="countries" />
        <Field label="City" name="city" value={v.city} />
        <Field label="Other phones (comma separated)" name="phones" value={v.phones?.join(", ")} />
        <Field label="Emails (comma separated)" name="emails" value={v.emails?.join(", ")} />
        <Field label="Website" name="website" value={v.website} />
        <Sel label="Client type" name="clientType" value={v.clientType} options={settings.clientTypes} />
      </div>

      <div className="card grid gap-3 p-4 sm:grid-cols-2">
        <Sel label="Status" name="status" value={v.status ?? "New"} options={[...CLIENT_STATUSES]} noBlank />
        <Sel label="Handled by" name="handledBy" value={v.handledBy} options={settings.employees} />
        <Sel label="Lead temperature" name="leadTemperature" value={v.leadTemperature} options={[...LEAD_TEMPERATURES]} />
        <Sel label="Priority" name="priority" value={v.priority} options={[...PRIORITIES]} />
        <Field label="Brands (comma separated)" name="brands" value={v.brands?.join(", ")} list="brands" />
        <Field label="Target market" name="targetMarket" value={v.targetMarket} />
        <Field label="Source" name="source" value={v.source} />
      </div>

      <div className="card grid gap-3 p-4">
        <Area label="Products" name="productsText" value={v.productsText} />
        <Area label="Requirements" name="requirements" value={v.requirements} />
        <Area label="Notes" name="notes" value={v.notes} />
      </div>

      <datalist id="countries">
        {allCountries.map((c) => <option key={c} value={c} />)}
      </datalist>
      <datalist id="brands">
        {settings.brands.map((b) => <option key={b} value={b} />)}
      </datalist>

      <div className="flex items-center gap-3">
        <SubmitButton pending={pending}>{v.id ? "Save changes" : "Add client"}</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

function Field({
  label, name, value, type = "text", list, autoFocus,
}: {
  label: string; name: string; value?: string | null; type?: string; list?: string; autoFocus?: boolean;
}) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <input id={name} name={name} type={type} defaultValue={value ?? ""} list={list} className="input" autoFocus={autoFocus} />
    </div>
  );
}

function Area({ label, name, value }: { label: string; name: string; value?: string | null }) {
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <textarea id={name} name={name} defaultValue={value ?? ""} rows={2} className="input" />
    </div>
  );
}

function Sel({
  label, name, value, options, noBlank,
}: {
  label: string; name: string; value?: string | null; options: string[]; noBlank?: boolean;
}) {
  // Keep an old value (e.g. from an import) selectable even if it's not in the list.
  const opts = value && !options.includes(value) ? [value, ...options] : options;
  return (
    <div>
      <label className="label" htmlFor={name}>{label}</label>
      <select id={name} name={name} defaultValue={value ?? ""} className="input">
        {!noBlank && <option value="">—</option>}
        {opts.map((o) => <option key={o} value={o}>{o}</option>)}
      </select>
    </div>
  );
}
