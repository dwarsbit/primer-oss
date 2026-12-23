import { useEffect, useState } from "react";
import { Check, Copy, Download } from "lucide-react";
import { QrCode } from "@scholarkit/account-menu/qr";
import { BUTTON, PRIMARY_BUTTON } from "@scholarkit/editor/components/Dialog";
import { cn } from "@scholarkit/editor/lib/cn";
import { t } from "@scholarkit/i18n";
import { addressLine, saveQr } from "@/lib/sharing";

/** An address for students: its QR code, the address, and copying or saving either. */
export function ShareLink({ url, note }: { url: string; note: string }) {
  const [copied, setCopied] = useState(false);
  useEffect(() => {
    if (!copied) return;
    const timer = setTimeout(() => setCopied(false), 1_500);
    return () => clearTimeout(timer);
  }, [copied]);
  return (
    <div className="flex items-start gap-3.5">
      <QrCode
        text={url}
        label={t("QR code of the address")}
        className="size-[104px] flex-none rounded-lg border"
      />
      <div className="grid min-w-0 flex-1 gap-2">
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="text-[13px] font-medium break-all hover:underline"
        >
          {addressLine(url)}
        </a>
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            className={cn(PRIMARY_BUTTON, "inline-flex items-center gap-1.5")}
            onClick={() => {
              void navigator.clipboard.writeText(url).then(() => setCopied(true));
            }}
          >
            {copied ? (
              <Check className="size-3.5" aria-hidden />
            ) : (
              <Copy className="size-3.5" aria-hidden />
            )}
            <span aria-live="polite">{copied ? t("Copied") : t("Copy link")}</span>
          </button>
          <button
            type="button"
            className={cn(BUTTON, "inline-flex items-center gap-1.5")}
            onClick={() => saveQr(url)}
          >
            <Download className="size-3.5" aria-hidden />
            {t("QR code")}
          </button>
        </div>
        <p className="text-xs text-muted-foreground">{note}</p>
      </div>
    </div>
  );
}
