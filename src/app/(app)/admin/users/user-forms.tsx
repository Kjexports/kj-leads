"use client";

import { useActionState } from "react";
import { createUser, updateUser } from "@/app/actions/admin";
import { FormMessage } from "@/components/form-message";
import { SubmitButton } from "@/components/submit-button";
import { useKeepForm } from "@/components/use-keep-form";

type U = { id: string; name: string; email: string; role: string; employeeName: string | null; active: boolean };

export function NewUserForm({ employees }: { employees: string[] }) {
  const [state, action] = useActionState(createUser, undefined);
  const { onSubmit, pending } = useKeepForm(action);
  return (
    <form onSubmit={onSubmit} className="card grid gap-3 p-4 sm:grid-cols-2" key={state?.ok ? state.message : "new"}>
      <h2 className="text-sm font-semibold sm:col-span-2">Add user</h2>
      <div><label className="label">Name</label><input name="name" className="input" required /></div>
      <div><label className="label">Email (login)</label><input name="email" type="email" className="input" required /></div>
      <div>
        <label className="label">Works as (Handled by)</label>
        <select name="employeeName" className="input" defaultValue="">
          <option value="">Same as name</option>
          {employees.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Role</label>
        <select name="role" className="input" defaultValue="STAFF">
          <option value="STAFF">Staff</option>
          <option value="ADMIN">Admin</option>
        </select>
      </div>
      <div className="sm:col-span-2">
        <label className="label">First password (min 8 characters, tell them privately)</label>
        <input name="password" type="password" autoComplete="new-password" className="input" required minLength={8} />
      </div>
      <div className="flex items-center gap-3 sm:col-span-2">
        <SubmitButton pending={pending}>Add user</SubmitButton>
        <FormMessage state={state} />
      </div>
    </form>
  );
}

export function EditUserForm({ u, employees }: { u: U; employees: string[] }) {
  const [state, action] = useActionState(updateUser, undefined);
  const { onSubmit, pending } = useKeepForm(action);
  const emps = u.employeeName && !employees.includes(u.employeeName) ? [u.employeeName, ...employees] : employees;
  return (
    <form onSubmit={onSubmit} className="grid gap-2 p-4 sm:grid-cols-5 sm:items-end">
      <input type="hidden" name="id" value={u.id} />
      <div className="sm:col-span-5 text-sm">
        <span className="font-medium">{u.name}</span> <span className="text-gray-500">{u.email}</span>
      </div>
      <div><label className="label">Name</label><input name="name" defaultValue={u.name} className="input" /></div>
      <div>
        <label className="label">Works as</label>
        <select name="employeeName" className="input" defaultValue={u.employeeName ?? ""}>
          <option value="">—</option>
          {emps.map((e) => <option key={e} value={e}>{e}</option>)}
        </select>
      </div>
      <div>
        <label className="label">Role</label>
        <select name="role" className="input" defaultValue={u.role}>
          <option value="STAFF">Staff</option>
          <option value="ADMIN">Admin</option>
        </select>
      </div>
      <div>
        <label className="label">New password (optional)</label>
        <input name="password" type="password" autoComplete="new-password" className="input" minLength={8} />
      </div>
      <div className="flex items-center gap-3">
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={u.active} /> Active</label>
        <SubmitButton className="btn-primary btn-sm" pending={pending}>Save</SubmitButton>
      </div>
      <div className="sm:col-span-5"><FormMessage state={state} /></div>
    </form>
  );
}
