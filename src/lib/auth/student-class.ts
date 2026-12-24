/**
 * Edge & browser compatible student class/name helpers.
 * Intentionally has zero Node.js dependencies so it is safe in middleware and client components.
 */

/**
 * Türkçe karakter duyarlı (İ/I, ş/Ş, ğ/Ğ, ü/Ü, ö/Ö, ç/Ç) isim normalizasyonu.
 * Hem sunucu hem istemci tarafında aynı sonucu üretir.
 */
export function normalizeStudentName(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .replace(/\s+/g, " ")
    .toLocaleUpperCase("tr-TR");
}

export function deriveClassInfo(
  rawClassName?: string | null,
  rawGender?: string | null
): { className: "5A" | "5B" | string; gender: "Kız" | "Erkek" | string } {
  const cleaned = (rawClassName ?? "")
    .trim()
    .replace(/[-\s]/g, "")
    .toLocaleUpperCase("tr-TR");

  const className =
    cleaned === "5A" || cleaned === "5B"
      ? cleaned
      : (rawClassName ?? "").trim();

  let gender = (rawGender ?? "").trim();
  if (!gender) {
    if (className === "5A") gender = "Kız";
    else if (className === "5B") gender = "Erkek";
  }

  return { className, gender };
}
