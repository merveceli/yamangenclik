"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import {
  Upload,
  UserPlus,
  CheckCircle2,
  AlertCircle,
  Camera,
  Sparkles,
  Loader2,
} from "lucide-react";

interface ClassItem {
  id: string;
  name: string;
  label: string | null;
}

interface StudentItem {
  id: string;
  class_id: string;
  class_name: string | null;
  gender: string | null;
  school_number: string;
  first_name: string;
  last_name: string;
  total_points: number;
  stars: number;
}

interface ParsedStudent {
  schoolNumber: string;
  firstName: string;
  lastName: string;
  className?: string;
  gender?: string;
}

function normalizeHeader(key: string): string {
  return key
    .toLocaleLowerCase("tr-TR")
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]/g, "");
}

function inferClassAndGender(rawName?: string | null, rawGender?: string | null) {
  const cleaned = (rawName ?? "").replace(/[-\s]/g, "").toLocaleUpperCase("tr-TR");
  const className = cleaned === "5A" || cleaned === "5B" ? cleaned : rawName ?? "";
  let gender = (rawGender ?? "").trim();
  if (!gender) {
    if (className === "5A") gender = "Kız";
    else if (className === "5B") gender = "Erkek";
  }
  return { className, gender };
}

export default function TeacherStudentImport({
  classes,
  initialStudents,
  initialClassId,
}: {
  classes: ClassItem[];
  initialStudents: StudentItem[];
  initialClassId: string;
}) {
  const router = useRouter();
  const [selectedClassId, setSelectedClassId] = useState(
    initialClassId || classes[0]?.id || ""
  );
  const [genderFilter, setGenderFilter] = useState<"Tümü" | "Kız" | "Erkek">("Tümü");
  const [students, setStudents] = useState<StudentItem[]>(initialStudents);

  // Single add state
  const [schoolNumber, setSchoolNumber] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");

  // Bulk import state
  const [previewRows, setPreviewRows] = useState<ParsedStudent[]>([]);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);
  const [aiScanning, setAiScanning] = useState(false);

  const selectedClass = classes.find((c) => c.id === selectedClassId);
  const selectedInfo = inferClassAndGender(selectedClass?.name);

  const visibleStudents = students.filter((s) => {
    if (s.class_id !== selectedClassId) return false;
    if (genderFilter !== "Tümü") {
      const info = inferClassAndGender(s.class_name ?? selectedClass?.name, s.gender);
      return info.gender === genderFilter;
    }
    return true;
  });

  async function refreshStudents() {
    const res = await fetch("/api/teacher/students");
    if (res.ok) {
      const data = await res.json();
      setStudents(data.students ?? []);
    }
    router.refresh();
  }

  async function handleSingleAdd(e: React.FormEvent) {
    e.preventDefault();
    setStatusMsg(null);
    setBusy(true);
    try {
      const res = await fetch("/api/teacher/students", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: selectedClassId,
          className: selectedInfo.className,
          gender: selectedInfo.gender,
          schoolNumber,
          firstName,
          lastName,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: "err", text: data.error ?? "Eklenemedi." });
        return;
      }
      setSchoolNumber("");
      setFirstName("");
      setLastName("");
      setStatusMsg({ type: "ok", text: "Öğrenci kaydedildi." });
      await refreshStudents();
    } finally {
      setBusy(false);
    }
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    setStatusMsg(null);
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (evt) => {
      try {
        const data = evt.target?.result;
        const workbook = XLSX.read(data, { type: "array", codepage: 65001 });
        const sheet = workbook.Sheets[workbook.SheetNames[0]];
        const rawRows = XLSX.utils.sheet_to_json<Record<string, unknown>>(
          sheet,
          { defval: "" }
        );

        const parsed: ParsedStudent[] = [];
        for (const row of rawRows) {
          let num = "";
          let fname = "";
          let lname = "";
          let cname = "";
          let gdr = "";

          for (const [k, v] of Object.entries(row)) {
            const nk = normalizeHeader(k);
            const val = String(v ?? "").trim();
            if (
              nk.includes("okulno") ||
              nk === "no" ||
              nk.includes("numara") ||
              nk === "schoolnumber"
            ) {
              num = val;
            } else if (
              nk === "ad" ||
              nk === "adi" ||
              nk === "isim" ||
              nk === "firstname"
            ) {
              fname = val;
            } else if (
              nk === "soyad" ||
              nk === "soyadi" ||
              nk === "lastname"
            ) {
              lname = val;
            } else if (nk.includes("sinif") || nk === "classname" || nk === "class") {
              cname = val;
            } else if (nk.includes("cinsiyet") || nk === "gender") {
              gdr = val;
            }
          }

          if (num && fname && lname) {
            const info = inferClassAndGender(cname || selectedInfo.className, gdr);
            parsed.push({
              schoolNumber: num,
              firstName: fname.toLocaleUpperCase("tr-TR"),
              lastName: lname.toLocaleUpperCase("tr-TR"),
              className: info.className,
              gender: info.gender,
            });
          }
        }

        if (parsed.length === 0) {
          setStatusMsg({
            type: "err",
            text: "Geçerli satır bulunamadı. Sütunlar: Okul No, Ad, Soyad (isteğe bağlı: Sınıf, Cinsiyet).",
          });
          setPreviewRows([]);
          return;
        }

        setPreviewRows(parsed);
      } catch {
        setStatusMsg({
          type: "err",
          text: "Excel/CSV dosyası okunamadı.",
        });
      }
    };
    reader.readAsArrayBuffer(file);
  }

  async function handleAiRosterUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    setStatusMsg(null);
    setAiScanning(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("defaultClass", selectedInfo.className);
      formData.append("defaultGender", selectedInfo.gender);

      const res = await fetch("/api/teacher/students/ai-extract", {
        method: "POST",
        body: formData,
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusMsg({
          type: "err",
          text: data.error ?? "Liste dosyası okunamadı.",
        });
        return;
      }

      const rows = Array.isArray(data.students) ? data.students : [];
      if (rows.length === 0) {
        setStatusMsg({
          type: "err",
          text: "Dosyada öğrenci listesi bulunamadı. Daha net bir görsel veya tablo içeren belge deneyin.",
        });
        return;
      }

      setPreviewRows(
        rows.map((r: ParsedStudent) => {
          const info = inferClassAndGender(
            r.className || selectedInfo.className,
            r.gender || selectedInfo.gender
          );
          return {
            schoolNumber: String(r.schoolNumber ?? "").trim(),
            firstName: String(r.firstName ?? "")
              .trim()
              .toLocaleUpperCase("tr-TR"),
            lastName: String(r.lastName ?? "")
              .trim()
              .toLocaleUpperCase("tr-TR"),
            className: info.className,
            gender: info.gender,
          };
        })
      );
      setStatusMsg({
        type: "ok",
        text: `${rows.length} öğrenci "${file.name}" dosyasından AI ile okundu! Önizlemeyi kontrol edip kaydedebilirsiniz.`,
      });
    } catch {
      setStatusMsg({
        type: "err",
        text: "Dosya işlenirken bağlantı hatası oluştu.",
      });
    } finally {
      setAiScanning(false);
      e.target.value = "";
    }
  }

  async function handleBulkImport() {
    if (previewRows.length === 0) return;
    setBusy(true);
    setStatusMsg(null);
    try {
      const res = await fetch("/api/teacher/students/import", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          classId: selectedClassId,
          students: previewRows,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setStatusMsg({ type: "err", text: data.error ?? "İçe aktarma hatası." });
        return;
      }
      setStatusMsg({
        type: "ok",
        text: `${data.count} öğrenci başarıyla sınıfa aktarıldı.`,
      });
      setPreviewRows([]);
      await refreshStudents();
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="space-y-6">
      {/* Class Tabs + Gender Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-3">
          {classes.map((cls) => {
            const info = inferClassAndGender(cls.name);
            return (
              <button
                key={cls.id}
                onClick={() => setSelectedClassId(cls.id)}
                className={`px-5 py-2.5 rounded-2xl font-extrabold text-sm transition cursor-pointer ${
                  selectedClassId === cls.id
                    ? "bg-[#202020] text-[#C5EF54] shadow-md"
                    : "bg-white text-slate-700 border border-slate-200 hover:border-[#202020]"
                }`}
              >
                {info.className} · {info.gender} Sınıfı
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          {(["Tümü", "Kız", "Erkek"] as const).map((g) => (
            <button
              key={g}
              onClick={() => setGenderFilter(g)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-extrabold border transition cursor-pointer ${
                genderFilter === g
                  ? "bg-[#C5EF54] border-[#202020] text-[#202020]"
                  : "bg-white border-slate-200 text-slate-600"
              }`}
            >
              {g}
            </button>
          ))}
        </div>
      </div>

      {statusMsg && (
        <div
          className={`rounded-2xl px-4 py-3 text-sm font-bold flex items-center gap-2 ${
            statusMsg.type === "ok"
              ? "bg-emerald-50 border border-emerald-200 text-emerald-800"
              : "bg-rose-50 border border-rose-200 text-rose-800"
          }`}
        >
          {statusMsg.type === "ok" ? (
            <CheckCircle2 className="w-5 h-5" />
          ) : (
            <AlertCircle className="w-5 h-5" />
          )}
          {statusMsg.text}
        </div>
      )}

      <div className="grid lg:grid-cols-2 gap-6">
        {/* Bulk Excel/CSV Import */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <Upload className="w-5 h-5 text-[#202020]" />
            <h2 className="font-extrabold text-slate-900">
              Excel / CSV ile Toplu Öğrenci Yükle
            </h2>
          </div>
          <p className="text-xs text-slate-500 leading-relaxed">
            Dosyanızda <strong>Okul No</strong>, <strong>Ad</strong> ve{" "}
            <strong>Soyad</strong> sütunları zorunludur. İsteğe bağlı{" "}
            <strong>Sınıf</strong> (5A/5B) ve <strong>Cinsiyet</strong>{" "}
            (Kız/Erkek) sütunları yoksa seçili sınıftan otomatik atanır.
          </p>
          <a
            href={
              "data:text/csv;charset=utf-8,%EF%BB%BFOkul%20No,Ad,Soyad,S%C4%B1n%C4%B1f,Cinsiyet"
            }
            download="yaman-genclik-ogrenci-sablonu.csv"
            className="inline-flex text-xs font-extrabold text-[#202020] underline underline-offset-4"
          >
            Boş CSV şablonunu indir
          </a>

          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="block w-full text-sm text-slate-600 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-[#F6F3EA] file:text-[#202020] hover:file:bg-[#ECE7DA] cursor-pointer"
          />

          <div className="rounded-2xl border-2 border-dashed border-[#FF7139]/60 bg-[#FFF7F3] p-3.5 space-y-2">
            <div className="flex items-center gap-2 text-xs font-black text-[#202020]">
              <Sparkles className="w-4 h-4 text-[#FF7139] shrink-0" />
              Fotoğraf, PDF veya Word Listesinden AI ile Oku
            </div>
            <p className="text-[11px] text-slate-600">
              Excel dosyanız yoksa e-Okul çıktısı, Word (.docx / .doc) listesi
              veya el yazısı yoklama fotoğrafını yükleyin.
            </p>
            <label className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2.5 rounded-xl bg-[#202020] hover:bg-black text-[#C5EF54] text-xs font-extrabold cursor-pointer leading-snug text-center">
              {aiScanning ? (
                <Loader2 className="w-4 h-4 animate-spin shrink-0" />
              ) : (
                <Camera className="w-4 h-4 shrink-0" />
              )}
              {aiScanning
                ? "Liste AI ile Okunuyor..."
                : "Fotoğraf / PDF / Word Yükle"}
              <input
                type="file"
                accept="image/*,.pdf,.docx,.doc,application/vnd.openxmlformats-officedocument.wordprocessingml.document,application/msword"
                disabled={aiScanning || busy}
                onChange={handleAiRosterUpload}
                className="hidden"
              />
            </label>
          </div>

          {previewRows.length > 0 && (
            <div className="space-y-3">
              <div className="text-xs font-bold text-slate-600">
                Önizleme ({previewRows.length} öğrenci):
              </div>
              <div className="max-h-44 overflow-y-auto rounded-2xl border border-slate-200">
                <table className="w-full text-xs text-left">
                  <thead className="bg-slate-50 text-slate-600 font-bold">
                    <tr>
                      <th className="px-3 py-2">Okul No</th>
                      <th className="px-3 py-2">Ad Soyad</th>
                      <th className="px-3 py-2">Sınıf</th>
                      <th className="px-3 py-2">Cinsiyet</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.slice(0, 20).map((r, i) => (
                      <tr key={i}>
                        <td className="px-3 py-1.5 font-bold">{r.schoolNumber}</td>
                        <td className="px-3 py-1.5">
                          {r.firstName} {r.lastName}
                        </td>
                        <td className="px-3 py-1.5">{r.className}</td>
                        <td className="px-3 py-1.5">{r.gender}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                onClick={handleBulkImport}
                disabled={busy}
                className="w-full py-3 rounded-2xl bg-[#202020] hover:bg-slate-800 disabled:opacity-50 text-white font-extrabold text-sm transition cursor-pointer"
              >
                {busy
                  ? "Aktarılıyor..."
                  : `${previewRows.length} Öğrenciyi Sınıfa Kaydet`}
              </button>
            </div>
          )}
        </div>

        {/* Single Student Add */}
        <div className="bg-white rounded-3xl p-6 border border-slate-200 shadow-sm space-y-4">
          <div className="flex items-center gap-2">
            <UserPlus className="w-5 h-5 text-emerald-600" />
            <h2 className="font-extrabold text-slate-900">
              Tek Öğrenci Ekle ({selectedInfo.className} · {selectedInfo.gender})
            </h2>
          </div>

          <form onSubmit={handleSingleAdd} className="space-y-3">
            <div className="grid sm:grid-cols-3 gap-3">
              <input
                type="text"
                required
                placeholder="Okul No"
                value={schoolNumber}
                onChange={(e) => setSchoolNumber(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#202020] focus:outline-none text-sm font-semibold"
              />
              <input
                type="text"
                required
                placeholder="Ad"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#202020] focus:outline-none text-sm font-semibold"
              />
              <input
                type="text"
                required
                placeholder="Soyad"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#202020] focus:outline-none text-sm font-semibold"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white font-bold text-sm transition cursor-pointer"
            >
              Öğrenciyi Ekle
            </button>
          </form>
        </div>
      </div>

      {/* Student List */}
      <div className="bg-white rounded-3xl border border-slate-200 shadow-sm overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-extrabold text-slate-900">
            Sınıf Listesi ({visibleStudents.length} Öğrenci)
          </h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm text-left">
            <thead className="bg-slate-50 text-slate-600 font-bold text-xs uppercase">
              <tr>
                <th className="px-6 py-3">Okul No</th>
                <th className="px-6 py-3">Ad Soyad</th>
                <th className="px-6 py-3">Sınıf</th>
                <th className="px-6 py-3">Cinsiyet</th>
                <th className="px-6 py-3">Puan</th>
                <th className="px-6 py-3">Yıldız</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleStudents.length === 0 ? (
                <tr>
                  <td
                    colSpan={6}
                    className="px-6 py-8 text-center text-slate-400 font-medium"
                  >
                    Bu sınıfta henüz öğrenci yok.
                  </td>
                </tr>
              ) : (
                visibleStudents.map((s) => {
                  const info = inferClassAndGender(
                    s.class_name ?? selectedClass?.name,
                    s.gender
                  );
                  return (
                    <tr key={s.id} className="hover:bg-slate-50/70">
                      <td className="px-6 py-3 font-extrabold text-[#202020]">
                        {s.school_number}
                      </td>
                      <td className="px-6 py-3 font-bold text-slate-800">
                        {s.first_name} {s.last_name}
                      </td>
                      <td className="px-6 py-3 font-extrabold text-slate-700">
                        {info.className}
                      </td>
                      <td className="px-6 py-3 font-bold text-slate-600">
                        {info.gender}
                      </td>
                      <td className="px-6 py-3 font-semibold text-slate-600">
                        {s.total_points}
                      </td>
                      <td className="px-6 py-3 font-semibold text-amber-600">
                        {s.stars}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
