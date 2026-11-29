/** Fills [Name] and [your name]; other [placeholders] are left for the user. */
export function fillTemplate(body: string, vars: { name?: string | null; me?: string | null }) {
  let out = body;
  if (vars.name) out = out.replace(/\[name\]/gi, vars.name);
  if (vars.me) out = out.replace(/\[your name\]/gi, vars.me);
  return out;
}

/** Starter templates, added by `npm run db:seed` only when there are none. */
export const DEFAULT_TEMPLATES: { title: string; category: string; body: string }[] = [
  {
    title: "Offer follow-up (Day 2)",
    category: "Follow-up",
    body: "Hello [Name], hope you received our offer for [brand/product]. Shall I share the price list or stock photos?",
  },
  {
    title: "Value nudge (Day 5)",
    category: "Follow-up",
    body: "Dear [Name], sharing our latest [price list / stock availability] for [brand]. Prices valid till [date]. Happy to arrange samples.",
  },
  {
    title: "Last try (Day 12)",
    category: "Follow-up",
    body: "Dear [Name], I don't want to disturb you with too many messages. Whenever you need [brand/product], just message here and we'll reply the same day.",
  },
  {
    title: "Price reply",
    category: "Reply",
    body: "Thank you [Name]. For [qty] of [item], price is [price] [currency] [unit], [FOB/CIF port]. Delivery in [X] days. Shall we proceed with a proforma invoice?",
  },
  {
    title: "Interested",
    category: "Reply",
    body: "Great, [Name]. Please confirm quantity, destination port and required date so we can send the best offer.",
  },
  {
    title: "Not delivered / save number",
    category: "Broadcast",
    body: "Hello [Name], this is [your name] from KJ Enterprises. Please save this number to receive our offers and stock updates.",
  },
  {
    title: "Not interested",
    category: "Reply",
    body: "No problem, [Name]. Thank you for replying. We're here whenever you need FMCG supplies.",
  },
  {
    title: "Repeat order",
    category: "Follow-up",
    body: "Dear [Name], it's been [X weeks] since your last order of [item]. Shall we keep the same quantity ready? Current price is [price].",
  },
];
