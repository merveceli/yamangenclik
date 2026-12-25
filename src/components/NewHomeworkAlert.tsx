import Link from "next/link";
import {
  AlertCircle,
  ArrowRight,
  Calendar,
  ClipboardCheck,
  FileCheck2,
  Layers,
} from "lucide-react";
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

function getDueMeta(iso: string | null): {
  label: string;
  isOverdue: boolean;
  isSoon: boolean;
} | null {
  if (!iso) return null;
  const dueMs = new Date(iso).getTime();
  if (!Number.isFinite(dueMs)) return null;
  const diffMs = dueMs - Date.now();
  if (diffMs < 0) {
    return {
      label: `Süresi doldu (${formatDueTr(iso)})`,
      isOverdue: true,
      isSoon: false,
    };
  }
  if (diffMs <= 2 * 86_400_000) {
    return {
      label: `Yaklaşıyor: ${formatDueTr(iso)}`,
      isOverdue: false,
      isSoon: true,
    };
  }
  return {
    label: `Son teslim: ${formatDueTr(iso)}`,
    isOverdue: false,
    isSoon: false,
  };
}

export default function NewHomeworkAlert({
  pendingCount,
  pendingExamCount = 0,
  pendingFlashcardCount = 0,
  latestTitle,
  latestId,
  latestType = "homework",
  latestDueDate,
}: {
  pendingCount: number;
  pendingExamCount?: number;
  pendingFlashcardCount?: number;
  latestTitle: string;
  latestId: string;
  latestType?: string;
  latestDueDate: string | null;
}) {
  if (pendingCount <= 0 && pendingFlashcardCount <= 0) return null;

  const hasActivities = pendingCount > 0;
  const hasExam = pendingExamCount > 0 || latestType === "exam";
  const dueMeta = hasActivities ? getDueMeta(latestDueDate) : null;

  const href = hasActivities
    ? pendingCount === 1
      ? `/etkinlikler/${latestId}`
      : "/etkinlikler"
    : "/flash-kartlar";

  const badgeLabel = hasExam
    ? "Sınav Bildirimi"
    : hasActivities
    ? "Yeni Ödevin Var!"
    : "Flash Kart Görevi";

  const titleText = hasActivities
    ? pendingCount === 1
      ? latestTitle
      : pendingExamCount > 0
      ? `${pendingExamCount} sınav dahil toplam ${pendingCount} bekleyen görev!`
      : `Tamamlaman gereken ${pendingCount} yeni ödev var!`
    : `${pendingFlashcardCount} flash kart seti seni bekliyor!`;

  const subTextParts: string[] = [];
  if (hasActivities && pendingCount > 1) {
    subTextParts.push(`En yeni: ${latestTitle}`);
  } else if (hasActivities) {
    subTextParts.push(
      hasExam
        ? "Öğretmenin yeni bir sınav yayınladı. Hazırsan başlayabilirsin!"
        : "Öğretmenin yeni bir ödev ekledi. Hemen başla!"
    );
  }
  if (pendingFlashcardCount > 0 && hasActivities) {
    subTextParts.push(`${pendingFlashcardCount} flash kart seti bekliyor`);
  } else if (!hasActivities) {
    subTextParts.push("Atanan kart setlerini tamamlayarak puan topla.");
  }

  const ctaLabel = hasActivities
    ? pendingCount === 1
      ? hasExam
        ? "Sınava Başla"
        : "Ödeve Başla"
      : "Görevlere Git"
    : "Kartlara Git";

  return (
    <Link href={href} className="nha-card" aria-label={badgeLabel}>
      <div className="nha-left">
        <div className="nha-icon" aria-hidden="true">
          {hasExam ? (
            <FileCheck2 size={22} strokeWidth={2.4} />
          ) : hasActivities ? (
            <ClipboardCheck size={22} strokeWidth={2.4} />
          ) : (
            <Layers size={22} strokeWidth={2.4} />
          )}
        </div>
        <div className="nha-body">
          <div className="nha-badge-row">
            <span className="nha-badge">{badgeLabel}</span>
            {dueMeta && (
              <span
                className="nha-due"
                style={{
                  display: "inline-flex",
                  alignItems: "center",
                  gap: "4px",
                  color: dueMeta.isOverdue
                    ? "#b91c1c"
                    : dueMeta.isSoon
                    ? "#c2410c"
                    : undefined,
                }}
              >
                {dueMeta.isOverdue ? (
                  <AlertCircle size={12} />
                ) : (
                  <Calendar size={12} />
                )}
                {dueMeta.label}
              </span>
            )}
          </div>
          <p className="nha-title">{titleText}</p>
          <p className="nha-sub">{subTextParts.join(" · ")}</p>
        </div>
      </div>

      <span className="nha-cta">
        {ctaLabel}
        <ArrowRight size={15} strokeWidth={2.6} />
      </span>
    </Link>
  );
}
