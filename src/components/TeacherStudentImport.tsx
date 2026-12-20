"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import * as XLSX from "xlsx";
import { Upload, UserPlus, CheckCircle2, AlertCircle } from "lucide-react";

interface ClassItem {
  id: string;
  name: string;
  label: string | null;
}

interface StudentItem {
  id: string;
  class_id: string;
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
  pin: string;
}

function normalizeHeader(key: string): string {
  return key
    .toLowerCase()
    .replace(/ı/g, "i")
    .replace(/ğ/g, "g")
    .replace(/ü/g, "u")
    .replace(/ş/g, "s")
    .replace(/ö/g, "o")
    .replace(/ç/g, "c")
    .replace(/[^a-z0-9]/g, "");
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
  const [students, setStudents] = useState<StudentItem[]>(initialStudents);

  // Single add state
  const [schoolNumber, setSchoolNumber] = useState("");
  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const [pin, setPin] = useState("");

  // Bulk import state
  const [previewRows, setPreviewRows] = useState<ParsedStudent[]>([]);
  const [statusMsg, setStatusMsg] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);
  const [busy, setBusy] = useState(false);

  const visibleStudents = students.filter(
    (s) => s.class_id === selectedClassId
  );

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
          schoolNumber,
          firstName,
          lastName,
          pin,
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
      setPin("");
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
          let pin = "";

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
            } else if (
              nk === "pin" ||
              nk === "parola" ||
              nk.includes("dogrulama")
            ) {
              pin = val.replace(/\D/g, "");
            }
          }

          if (num && fname && lname && /^\d{4,6}$/.test(pin)) {
            parsed.push({ schoolNumber: num, firstName: fname, lastName: lname, pin });
          }
        }

        if (parsed.length === 0) {
          setStatusMsg({
            type: "err",
            text: "Geçerli satır bulunamadı. Sütunlar: Okul No, Ad, Soyad, PIN olmalıdır.",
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
      {/* Class Tabs */}
      <div className="flex flex-wrap gap-3">
        {classes.map((cls) => (
          <button
            key={cls.id}
            onClick={() => setSelectedClassId(cls.id)}
            className={`px-5 py-2.5 rounded-2xl font-extrabold text-sm transition cursor-pointer ${
              selectedClassId === cls.id
                ? "bg-[#FFFDF7] text-white shadow-md"
                : "bg-white text-slate-700 border border-slate-200 hover:border-[#DDD7C8]"
            }`}
          >
            {cls.name} {cls.label ? `(${cls.label})` : ""}
          </button>
        ))}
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
            Dosyanızda <strong>Okul No</strong>, <strong>Ad</strong>,{" "}
            <strong>Soyad</strong> ve <strong>PIN</strong> sütunları bulunmalıdır.
            PIN yalnızca sunucuda scrypt ile korunur; düz metin olarak saklanmaz.
          </p>
          <a
            href={'data:text/csv;charset=utf-8,%EF%BB%BFOkul%20No,Ad,Soyad,PIN%0A1045,Aylin,Kaya,1234'}
            download="yaman-genclik-ogrenci-sablonu.csv"
            className="inline-flex text-xs font-extrabold text-[#202020] underline underline-offset-4"
          >
            Örnek CSV şablonunu indir
          </a>

          <input
            type="file"
            accept=".xlsx,.xls,.csv"
            onChange={handleFileChange}
            className="block w-full text-sm text-slate-600 file:mr-4 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:text-sm file:font-bold file:bg-[#FFFDF7] file:text-[#202020] hover:file:bg-[#FFFDF7] cursor-pointer"
          />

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
                      <th className="px-3 py-2">Ad</th>
                      <th className="px-3 py-2">Soyad</th>
                      <th className="px-3 py-2">PIN</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {previewRows.slice(0, 20).map((r, i) => (
                      <tr key={i}>
                        <td className="px-3 py-1.5 font-bold">{r.schoolNumber}</td>
                        <td className="px-3 py-1.5">{r.firstName}</td>
                        <td className="px-3 py-1.5">{r.lastName}</td>
                        <td className="px-3 py-1.5">••••</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <button
                onClick={handleBulkImport}
                disabled={busy}
                className="w-full py-3 rounded-2xl bg-[#202020] hover:bg-[#202020] disabled:opacity-50 text-white font-extrabold text-sm transition cursor-pointer"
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
              Tek Öğrenci Ekle
            </h2>
          </div>

          <form onSubmit={handleSingleAdd} className="space-y-3">
            <div className="grid sm:grid-cols-4 gap-3">
              <input
                type="text"
                required
                placeholder="Okul No"
                value={schoolNumber}
                onChange={(e) => setSchoolNumber(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#DDD7C8] focus:outline-none text-sm font-semibold"
              />
              <input
                type="text"
                required
                placeholder="Ad"
                value={firstName}
                onChange={(e) => setFirstName(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#DDD7C8] focus:outline-none text-sm font-semibold"
              />
              <input
                type="text"
                required
                placeholder="Soyad"
                value={lastName}
                onChange={(e) => setLastName(e.target.value)}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#DDD7C8] focus:outline-none text-sm font-semibold"
              />
              <input
                type="password"
                required
                inputMode="numeric"
                minLength={4}
                maxLength={6}
                pattern="[0-9]{4,6}"
                placeholder="PIN"
                value={pin}
                onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))}
                className="px-3.5 py-2.5 rounded-xl border border-slate-200 focus:border-[#DDD7C8] focus:outline-none text-sm font-semibold"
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
                <th className="px-6 py-3">Puan</th>
                <th className="px-6 py-3">Yıldız</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {visibleStudents.length === 0 ? (
                <tr>
                  <td
                    colSpan={4}
                    className="px-6 py-8 text-center text-slate-400 font-medium"
                  >
                    Bu sınıfta henüz öğrenci yok.
                  </td>
                </tr>
              ) : (
                visibleStudents.map((s) => (
                  <tr key={s.id} className="hover:bg-slate-50/70">
                    <td className="px-6 py-3 font-extrabold text-[#202020]">
                      {s.school_number}
                    </td>
                    <td className="px-6 py-3 font-bold text-slate-800">
                      {s.first_name} {s.last_name}
                    </td>
                    <td className="px-6 py-3 font-semibold text-slate-600">
                      {s.total_points}
                    </td>
                    <td className="px-6 py-3 font-semibold text-amber-600">
                      {s.stars}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
