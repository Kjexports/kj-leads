"use client";

import { useActionState, useState } from "react";
import { deleteTemplate, saveTemplate } from "@/app/actions/admin";
import { CopyButton } from "@/components/copy-button";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { useKeepForm } from "@/components/use-keep-form";
import { fillTemplate } from "@/lib/templates";

type T = { id: string; title: string; body: string; category: string | null; sortOrder: number };

export function TemplatesList({ templates, isAdmin, me }: { templates: T[]; isAdmin: boolean; me: string }) {
  const [name, setName] = useState("");
  const [editing, setEditing] = useState<string | null>(null);

  return (
    <div className="space-y-3">
      <div className="card p-3">
        <label className="label" htmlFor="fill-name">Client name (fills [Name])</label>
        <input id="fill-name" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="e.g. Ali" />
      </div>
      <ul className="space-y-2">
        {templates.map((t) => {
          const text = fillTemplate(t.body, { name: name || null, me });
          return (
            <li key={t.id} className="card p-3">
              {editing === t.id ? (
                <Editor t={t} onDone={() => setEditing(null)} />
              ) : (
                <>
                  <div className="mb-1 flex items-start justify-between gap-2">
                    <div>
                      <div className="font-medium">{t.title}</div>
                      {t.category && <div className="text-xs text-gray-500">{t.category}</div>}
                    </div>
                    <div className="flex shrink-0 gap-1">
                      <CopyButton text={text} className="btn-primary btn-sm" />
                      {isAdmin && <button className="btn btn-sm" onClick={() => setEditing(t.id)}>Edit</button>}
                    </div>
                  </div>
                  <p className="text-sm whitespace-pre-wrap text-gray-700">{text}</p>
                </>
              )}
            </li>
          );
        })}
      </ul>
      {templates.length === 0 && <p className="text-sm text-gray-500">No templates yet.</p>}
      {isAdmin && (
        <details className="card p-3">
          <summary className="cursor-pointer text-sm font-semibold">+ New template</summary>
          <div className="pt-3"><Editor /></div>
        </details>
      )}
    </div>
  );
}

function Editor({ t, onDone }: { t?: T; onDone?: () => void }) {
  const [state, action] = useActionState(async (prev: Parameters<typeof saveTemplate>[0], fd: FormData) => {
    const r = await saveTemplate(prev, fd);
    if (r?.ok) onDone?.();
    return r;
  }, undefined);
  const { onSubmit, pending } = useKeepForm(action);
  return (
    <div className="space-y-2">
      <form onSubmit={onSubmit} className="space-y-2">
        {t && <input type="hidden" name="id" value={t.id} />}
        <input name="title" defaultValue={t?.title} placeholder="Title" className="input" required />
        <div className="grid grid-cols-2 gap-2">
          <input name="category" defaultValue={t?.category ?? ""} placeholder="Category" className="input" />
          <input name="sortOrder" type="number" defaultValue={t?.sortOrder ?? 0} placeholder="Order" className="input" />
        </div>
        <textarea name="body" defaultValue={t?.body} rows={4} className="input" placeholder="Text. Use [Name] and [your name]." required />
        <div className="flex items-center gap-2">
          <SubmitButton pending={pending}>Save</SubmitButton>
          {onDone && <button type="button" className="btn" onClick={onDone}>Cancel</button>}
          <FormMessage state={state} />
        </div>
      </form>
      {t && (
        <form action={deleteTemplate}>
          <input type="hidden" name="id" value={t.id} />
          <SubmitButton className="btn-red btn-sm" pendingText="…">Delete template</SubmitButton>
        </form>
      )}
    </div>
  );
}
