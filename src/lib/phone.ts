// WhatsApp numbers are stored as "+<countrycode><digits>", e.g. +905550000001.

const DIAL_CODES: Record<string, string> = {
  india: "91",
  turkey: "90",
  turkiye: "90",
  "türkiye": "90",
  istanbul: "90",
  uae: "971",
  "united arab emirates": "971",
  dubai: "971",
  "saudi arabia": "966",
  saudi: "966",
  ksa: "966",
  qatar: "974",
  kuwait: "965",
  oman: "968",
  bahrain: "973",
  yemen: "967",
  iraq: "964",
  iran: "98",
  jordan: "962",
  lebanon: "961",
  syria: "963",
  egypt: "20",
  morocco: "212",
  algeria: "213",
  tunisia: "216",
  libya: "218",
  nigeria: "234",
  ghana: "233",
  kenya: "254",
  tanzania: "255",
  uganda: "256",
  ethiopia: "251",
  "south africa": "27",
  pakistan: "92",
  bangladesh: "880",
  "sri lanka": "94",
  nepal: "977",
  afghanistan: "93",
  russia: "7",
  kazakhstan: "7",
  belarus: "375",
  ukraine: "380",
  poland: "48",
  serbia: "381",
  romania: "40",
  bulgaria: "359",
  greece: "30",
  georgia: "995",
  armenia: "374",
  azerbaijan: "994",
  uzbekistan: "998",
  germany: "49",
  france: "33",
  italy: "39",
  spain: "34",
  netherlands: "31",
  belgium: "32",
  "united kingdom": "44",
  uk: "44",
  usa: "1",
  "united states": "1",
  canada: "1",
  panama: "507",
  mexico: "52",
  brazil: "55",
  singapore: "65",
  malaysia: "60",
  indonesia: "62",
  thailand: "66",
  vietnam: "84",
  philippines: "63",
  china: "86",
  "hong kong": "852",
  japan: "81",
  "south korea": "82",
  australia: "61",
};

export function dialCodeFor(country: string | null | undefined): string | null {
  if (!country) return null;
  return DIAL_CODES[country.trim().toLowerCase()] ?? null;
}

export type NormalisedPhone = { value: string; confident: boolean } | null;

/**
 * Normalises a phone/WhatsApp number to +<countrycode><digits>.
 * `confident` is false when we had to guess or could not find a country code
 * (the raw digits are returned then, and the client is flagged for review).
 */
export function normalisePhone(raw: unknown, country?: string | null): NormalisedPhone {
  if (raw === null || raw === undefined) return null;
  const s = String(raw).trim();
  if (!s) return null;
  let digits = s.replace(/\D/g, "");
  if (digits.length < 6) return null;

  if (s.startsWith("+")) return { value: "+" + digits, confident: true };
  if (digits.startsWith("00")) return { value: "+" + digits.slice(2), confident: true };

  const code = dialCodeFor(country);
  if (code) {
    if (digits.startsWith("0")) digits = digits.replace(/^0+/, "");
    if (digits.startsWith(code) && digits.length > code.length + 7) {
      return { value: "+" + digits, confident: false };
    }
    // Guessed from the country field, so worth a human check.
    return { value: "+" + code + digits, confident: false };
  }
  // No country: 11+ digits not starting with 0 probably already has a code.
  if (!digits.startsWith("0") && digits.length >= 11) {
    return { value: "+" + digits, confident: false };
  }
  return { value: digits, confident: false };
}

/** Digits only, for wa.me links. Returns null when the number isn't usable. */
export function waDigits(whatsapp: string | null | undefined): string | null {
  if (!whatsapp || !whatsapp.startsWith("+")) return null;
  const d = whatsapp.replace(/\D/g, "");
  return d.length >= 8 ? d : null;
}

export function waLink(whatsapp: string | null | undefined, text?: string): string | null {
  const d = waDigits(whatsapp);
  if (!d) return null;
  return `https://wa.me/${d}${text ? `?text=${encodeURIComponent(text)}` : ""}`;
}
