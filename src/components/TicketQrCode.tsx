import Image from "next/image";
import QRCode from "qrcode";

interface TicketQrCodeProps {
  qrToken: string;
  label: string;
}

export function formatShortTicketCode(qrToken: string): string {
  const raw = qrToken.replace(/^ap_/i, "").slice(0, 8).toUpperCase();
  return `AP-${raw}`;
}

export async function TicketQrCode({ qrToken, label }: TicketQrCodeProps) {
  const dataUrl = await QRCode.toDataURL(qrToken, {
    width: 240,
    margin: 2,
    errorCorrectionLevel: "M",
    color: {
      dark: "#0f172a",
      light: "#ffffff",
    },
  });

  const shortCode = formatShortTicketCode(qrToken);

  return (
    <div className="flex flex-col items-center gap-2">
      <div className="rounded-2xl border border-slate-200 bg-white p-2.5 shadow-xs">
        <Image
          src={dataUrl}
          alt={`QR code for ${label} (${shortCode})`}
          width={168}
          height={168}
          unoptimized
          className="h-40 w-40 rounded-lg sm:h-44 sm:w-44"
        />
      </div>
      <span className="rounded-md bg-slate-100 px-2.5 py-1 font-mono text-xs font-semibold tracking-wider text-slate-700">
        {shortCode}
      </span>
    </div>
  );
}
