import Link from "next/link";
import {
  completeFollowup,
  logNudge,
  markPromiseSent,
  setDelivery,
  snoozeFollowup,
} from "@/app/actions/crm";
import { SubmitButton } from "@/components/submit-button";
import { WaButton } from "@/components/wa-button";
import { actorName, requireUser } from "@/lib/auth";
import { getToday, type TodayRow } from "@/lib/crm";
import { formatDay, relativeDay } from "@/lib/dates";

type SP = Promise<{ who?: string }>;

export default async function TodayPage({ searchParams }: { searchParams: SP }) {
  const user = await requireUser();
  const sp = await searchParams;
  const me = actorName(user);
  // Staff see their own clients first; Admin sees everyone. Either can switch.
  const who = sp.who === "all" || sp.who === "mine" ? sp.who : user.role === "ADMIN" ? "all" : "mine";
  const t = await getToday(who === "mine" ? me : null);

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h1 className="text-lg font-semibold">Today · {formatDay(t.today)}</h1>
        <div className="flex rounded-lg border border-gray-300 bg-white p-0.5 text-sm">
          <Link href="/?who=mine" className={`rounded-md px-3 py-1 ${who === "mine" ? "bg-brand-600 text-white" : ""}`}>
            Mine
          </Link>
          <Link href="/?who=all" className={`rounded-md px-3 py-1 ${who === "all" ? "bg-brand-600 text-white" : ""}`}>
            All
          </Link>
        </div>
      </div>

      <Section title="Overdue follow-ups" tone="red" rows={t.overdue} empty="Nothing overdue."
        render={(r) => <FollowupActions r={r} />} showDate />
      <Section title="Due today" tone="amber" rows={t.dueToday} empty="No follow-ups due today."
        render={(r) => <FollowupActions r={r} />} />
      <Section title="Waiting for our reply" tone="blue" rows={t.waiting} empty="Everyone has a reply."
        showDate render={(r) => (
          <>
            <WaButton whatsapp={r.whatsapp} />
            <Link href={`/clients/${r.clientId}#log`} className="btn btn-sm">Log reply</Link>
          </>
        )} />
      <Section title="Promised, not sent" tone="purple" rows={t.promised} empty="No open promises."
        showDate render={(r) => (
          <>
            <WaButton whatsapp={r.whatsapp} />
            <form action={markPromiseSent}>
              <input type="hidden" name="id" value={r.id} />
              <SubmitButton className="btn-primary btn-sm" pendingText="…">Mark sent</SubmitButton>
            </form>
          </>
        )} />
      <Section title="No response 3+ days after an offer" tone="gray" rows={t.noResponse}
        empty="No silent offers." showDate render={(r) => (
          <>
            <WaButton whatsapp={r.whatsapp} />
            <form action={logNudge}>
              <input type="hidden" name="clientId" value={r.clientId} />
              <SubmitButton className="btn btn-sm" pendingText="…">Nudged (+5d)</SubmitButton>
            </form>
          </>
        )} />
      <Section title="Not delivered" tone="red" rows={t.notDelivered} empty="All broadcasts delivered."
        render={(r) => (
          <form action={setDelivery}>
            <input type="hidden" name="clientId" value={r.clientId} />
            <input type="hidden" name="status" value="Delivered" />
            <SubmitButton className="btn btn-sm" pendingText="…">Delivered now</SubmitButton>
          </form>
        )} />
    </div>
  );
}

function FollowupActions({ r }: { r: TodayRow }) {
  return (
    <>
      <WaButton whatsapp={r.whatsapp} />
      <form action={completeFollowup}>
        <input type="hidden" name="id" value={r.id} />
        <input type="hidden" name="allDue" value="1" />
        <SubmitButton className="btn-primary btn-sm" pendingText="…">Done</SubmitButton>
      </form>
      <form action={snoozeFollowup}>
        <input type="hidden" name="id" value={r.id} />
        <input type="hidden" name="days" value="1" />
        <input type="hidden" name="allDue" value="1" />
        <SubmitButton className="btn btn-sm" pendingText="…">+1d</SubmitButton>
      </form>
    </>
  );
}

const TONES = {
  red: "bg-red-50 text-red-800",
  amber: "bg-amber-50 text-amber-800",
  blue: "bg-blue-50 text-blue-800",
  purple: "bg-purple-50 text-purple-800",
  gray: "bg-gray-100 text-gray-800",
};

function Section({
  title,
  rows,
  empty,
  tone,
  render,
  showDate,
}: {
  title: string;
  rows: TodayRow[];
  empty: string;
  tone: keyof typeof TONES;
  render: (r: TodayRow) => React.ReactNode;
  showDate?: boolean;
}) {
  return (
    <section className="card overflow-hidden">
      <h2 className={`flex items-center justify-between px-4 py-2 text-sm font-semibold ${TONES[tone]}`}>
        {title}
        <span className="text-xs font-normal">{rows.length || ""}</span>
      </h2>
      {rows.length === 0 ? (
        <p className="px-4 py-3 text-sm text-gray-400">{empty}</p>
      ) : (
        <ul className="divide-y divide-gray-100">
          {rows.map((r) => (
            <li key={r.id} className="flex flex-wrap items-center gap-x-3 gap-y-2 px-4 py-2.5">
              <div className="min-w-0 flex-1 basis-48">
                <Link href={`/clients/${r.clientId}`} className="font-medium text-gray-900">
                  {r.name || r.company || "(no name)"}
                </Link>
                {r.stopped ? <span className="chip ml-2 bg-red-100 text-red-700">Stopped</span> : null}
                <div className="truncate text-xs text-gray-500">
                  {[r.company && r.name ? r.company : null, r.handledBy,
                    showDate && r.date ? relativeDay(r.date) : null, r.detail]
                    .filter(Boolean)
                    .join(" · ")}
                </div>
              </div>
              <div className="flex shrink-0 items-center gap-1.5">{render(r)}</div>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
