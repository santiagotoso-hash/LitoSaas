import Image from "next/image";
import { whatsappLink } from "@/lib/phone";

export function WhatsAppButton({ phone, message, label }: { phone: string; message: string; label: string }) {
  return (
    <a
      href={whatsappLink(phone, message)}
      target="_blank"
      rel="noopener noreferrer"
      className="inline-flex items-center gap-2 px-3 py-2 rounded-xl bg-white border border-emerald-200 text-emerald-800 text-xs font-semibold hover:bg-emerald-50 whitespace-nowrap"
    >
      <Image src="/whatsapp.png" alt="" width={20} height={20} className="w-5 h-5" />
      {label}
    </a>
  );
}
