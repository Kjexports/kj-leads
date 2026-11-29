import { waLink } from "@/lib/phone";

export function WaButton({ whatsapp, text, small = true }: { whatsapp: string | null; text?: string; small?: boolean }) {
  const href = waLink(whatsapp, text);
  if (!href) return null;
  return (
    <a href={href} target="_blank" rel="noopener noreferrer" className={`btn-green ${small ? "btn-sm" : ""}`}>
      WhatsApp
    </a>
  );
}
