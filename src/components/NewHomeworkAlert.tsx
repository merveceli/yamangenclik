import Link from "next/link";
import { ArrowRight, Calendar, ClipboardCheck } from "lucide-react";
import "./NewHomeworkAlert.css";

function formatDueTr(iso: string | null): string {
  if (!iso) return "";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso.slice(0, 10);
  return new Intl.DateTimeFormat("tr-TR", {
    timeZone: "Europe/Istanbul",
    day: "numeric",
    month: "long",
  }).format(d);
}

export default function NewHomeworkAlert({
  pendingCount,
  latestTitle,
  latestId,
  latestDueDate,
}: {
  pendingCount: number;
  latestTitle: string;
  latestId: string;
  latestDueDate: string | null;
}) {
  if (pendingCount <= 0) return null;

  const href =
    pendingCount === 1 ? `/etkinlikler/${latestId}` : "/etkinlikler";

  return (
    <Link href={href} className="nha-card" aria-label="Yeni ödevin var">
      <div className="nha-left">
        <div className="nha-icon" aria-hidden="true">
          <ClipboardCheck size={22} strokeWidth={2.4} />
        </div>
        <div className="nha-body">
          <div className="nha-badge-row">
            <span className="nha-badge">Yeni Ödevin Var!</span>
            {latestDueDate && (
              <span className="nha-due" style={{ display: "inline-flex", alignItems: "center", gap: "4px" }}>
                <Calendar size={12} />
                Son teslim: {formatDueTr(latestDueDate)}
              </span>
            )}
          </div>
          <p className="nha-title">
            {pendingCount === 1
              ? latestTitle
              : `Tamamlaman gereken ${pendingCount} yeni ödev var!`}
          </p>
          <p className="nha-sub">
            {pendingCount === 1
              ? "Hasan Hoca yeni bir ödev ekledi. Hemen başla!"
              : `En yeni: ${latestTitle}`}
          </p>
        </div>
      </div>

      <span className="nha-cta">
        {pendingCount === 1 ? "Ödeve Başla" : "Ödevlere Git"}
        <ArrowRight size={15} strokeWidth={2.6} />
      </span>
    </Link>
  );
}
