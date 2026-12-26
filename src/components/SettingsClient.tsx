"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Camera,
  Check,
  Gauge,
  LogOut,
  Palette,
  Settings as SettingsIcon,
  Type,
  User,
  Volume2,
  VolumeX,
} from "lucide-react";
import {
  applyPreferencesToDocument,
  normalizePreferences,
  playUiChime,
  writeStoredPreferences,
  type StudentPreferences,
  type TtsSpeed,
  type UiFontSize,
  type UiTheme,
} from "@/lib/preferences";
import { playWordPronunciation } from "@/lib/audio/client";
import { resolveAvatarSrc } from "@/lib/avatars";
import StudentAvatarModal from "@/components/StudentAvatarModal";
import "./SettingsClient.css";

interface SettingsClientProps {
  studentName: string;
  gender: string;
  classNameLabel: string;
  schoolNumber: string;
  initialPreferences: StudentPreferences;
}

export default function SettingsClient({
  studentName,
  gender,
  classNameLabel,
  schoolNumber,
  initialPreferences,
}: SettingsClientProps) {
  const router = useRouter();
  const [prefs, setPrefs] = useState<StudentPreferences>(() =>
    normalizePreferences(initialPreferences)
  );
  const [savedNotice, setSavedNotice] = useState<string | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [avatarModalOpen, setAvatarModalOpen] = useState(false);

  useEffect(() => {
    const normalized = normalizePreferences(initialPreferences);
    applyPreferencesToDocument(normalized);
    writeStoredPreferences(normalized);
  }, [initialPreferences]);

  const updatePreference = async (next: StudentPreferences) => {
    setPrefs(next);
    writeStoredPreferences(next);
    setSavedNotice("Kaydediliyor...");

    try {
      const res = await fetch("/api/student/preferences", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ preferences: next }),
      });
      if (res.ok) {
        setSavedNotice("Ayarlar kaydedildi");
      } else {
        setSavedNotice("Bu cihazda kaydedildi");
      }
    } catch {
      setSavedNotice("Bu cihazda kaydedildi");
    }

    window.setTimeout(() => {
      setSavedNotice((cur) =>
        cur === "Ayarlar kaydedildi" || cur === "Bu cihazda kaydedildi"
          ? null
          : cur
      );
    }, 2200);
  };

  const handleToggleSound = () => {
    const next: StudentPreferences = {
      ...prefs,
      soundEffects: !prefs.soundEffects,
    };
    updatePreference(next);
    if (next.soundEffects) {
      window.setTimeout(() => playUiChime("equip"), 40);
    }
  };

  const handleSpeed = (ttsSpeed: TtsSpeed) => {
    const next = { ...prefs, ttsSpeed };
    updatePreference(next);
  };

  const handleTheme = (theme: UiTheme) => {
    const next = { ...prefs, theme };
    updatePreference(next);
    playUiChime("tap");
  };

  const handleFontSize = (fontSize: UiFontSize) => {
    const next = { ...prefs, fontSize };
    updatePreference(next);
    playUiChime("tap");
  };

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch("/api/auth/student-logout", { method: "POST" });
      if (typeof window !== "undefined") {
        window.localStorage.removeItem("yaman_student_profile");
      }
      router.push("/");
      router.refresh();
    } catch {
      setLoggingOut(false);
    }
  };

  return (
    <div className="st-root">
      <header className="st-header">
        <span className="st-eyebrow">
          <SettingsIcon size={12} />
          Öğrenci Tercihleri
        </span>
        <h1 className="st-title">Ayarlar</h1>
        <p className="st-subtitle">
          Ses efektleri, dinleme hızı, okuma rahatlığı ve hesap çıkışını
          buradan yönetebilirsin.
        </p>
        {savedNotice && (
          <span className="st-status">
            <Check size={13} />
            {savedNotice}
          </span>
        )}
      </header>

      {/* 0. Profil Resmi / Avatar */}
      <section className="st-card" aria-label="Profil resmi ve avatar">
        <div className="st-row">
          <div className="st-card-head">
            <div
              style={{
                width: 52,
                height: 52,
                borderRadius: "999px",
                border: "2.5px solid #f26e35",
                overflow: "hidden",
                flexShrink: 0,
                background: "#f3ede2",
              }}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={resolveAvatarSrc(prefs.avatarUrl, gender)}
                alt={studentName}
                style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
              />
            </div>
            <div>
              <h2 className="st-card-title">Profil Resmi / Avatar</h2>
              <p className="st-card-desc">
                Hazır kız/erkek avatarlarından seçebilir veya kendi fotoğrafını
                yükleyebilirsin.
              </p>
            </div>
          </div>

          <button
            type="button"
            className="st-test-btn"
            onClick={() => setAvatarModalOpen(true)}
          >
            <Camera size={15} />
            Avatarı Değiştir
          </button>
        </div>
      </section>

      {/* 1. Ses Efektleri */}
      <section className="st-card" aria-label="Ses efektleri">
        <div className="st-row">
          <div className="st-card-head">
            <div className="st-icon-box">
              {prefs.soundEffects ? (
                <Volume2 size={20} />
              ) : (
                <VolumeX size={20} />
              )}
            </div>
            <div>
              <h2 className="st-card-title">Ses Efektleri</h2>
              <p className="st-card-desc">
                Oyunlardaki doğru/yanlış tonlarını ve mağaza seslerini açıp
                kapatır.
              </p>
            </div>
          </div>

          <div className="st-toggle-group">
            <button
              type="button"
              role="switch"
              aria-checked={prefs.soundEffects}
              aria-label="Ses efektlerini aç veya kapat"
              onClick={handleToggleSound}
              className={`st-switch${
                prefs.soundEffects ? " st-switch--on" : ""
              }`}
            />
            <span className="st-switch-label">
              {prefs.soundEffects ? "Açık" : "Kapalı"}
            </span>
          </div>
        </div>

        {prefs.soundEffects && (
          <button
            type="button"
            className="st-test-btn"
            onClick={() => playUiChime("buy")}
          >
            <Volume2 size={14} />
            Ses Efektini Dene
          </button>
        )}
      </section>

      {/* 2. Telaffuz / Dinleme Hızı */}
      <section className="st-card" aria-label="Telaffuz hızı">
        <div className="st-card-head">
          <div className="st-icon-box st-icon-box--orange">
            <Gauge size={20} />
          </div>
          <div>
            <h2 className="st-card-title">Telaffuz (Dinleme) Hızı</h2>
            <p className="st-card-desc">
              Sözlükte, kelime defterinde ve dinleme oyunlarında İngilizce
              okunuş hızını seç.
            </p>
          </div>
        </div>

        <div className="st-options">
          <button
            type="button"
            onClick={() => handleSpeed("slow")}
            className={`st-option-btn${
              prefs.ttsSpeed === "slow" ? " st-option-btn--active" : ""
            }`}
          >
            <span className="st-option-title">Yavaş (0.72x)</span>
            <span className="st-option-sub">
              Yeni kelimeleri tane tane ve net duymak için ideal.
            </span>
          </button>

          <button
            type="button"
            onClick={() => handleSpeed("normal")}
            className={`st-option-btn${
              prefs.ttsSpeed === "normal" ? " st-option-btn--active" : ""
            }`}
          >
            <span className="st-option-title">Normal (0.95x)</span>
            <span className="st-option-sub">
              Doğal konuşma akışına alışmak için standart hız.
            </span>
          </button>
        </div>

        <button
          type="button"
          className="st-test-btn"
          onClick={() => playWordPronunciation("Wisdom owl welcomes you!")}
        >
          <Volume2 size={14} />
          Örnek Dinle (&ldquo;Wisdom owl welcomes you!&rdquo;)
        </button>
      </section>

      {/* 3. Tema Rahatlığı */}
      <section className="st-card" aria-label="Tema rahatlığı">
        <div className="st-card-head">
          <div className="st-icon-box">
            <Palette size={20} />
          </div>
          <div>
            <h2 className="st-card-title">Tema Rahatlığı</h2>
            <p className="st-card-desc">
              Gözünü yormayan ekran görünümünü seç.
            </p>
          </div>
        </div>

        <div className="st-options st-options--3">
          <button
            type="button"
            onClick={() => handleTheme("cream")}
            className={`st-option-btn${
              prefs.theme === "cream" ? " st-option-btn--active" : ""
            }`}
          >
            <div className="st-option-top">
              <span className="st-option-title">Krem</span>
              <span className="st-theme-swatch st-theme-swatch--cream" />
            </div>
            <span className="st-option-sub">Standart kulüp görünümü</span>
          </button>

          <button
            type="button"
            onClick={() => handleTheme("soft")}
            className={`st-option-btn${
              prefs.theme === "soft" ? " st-option-btn--active" : ""
            }`}
          >
            <div className="st-option-top">
              <span className="st-option-title">Yumuşak Kağıt</span>
              <span className="st-theme-swatch st-theme-swatch--soft" />
            </div>
            <span className="st-option-sub">Sıcak ve göz dostu ton</span>
          </button>

          <button
            type="button"
            onClick={() => handleTheme("contrast")}
            className={`st-option-btn${
              prefs.theme === "contrast" ? " st-option-btn--active" : ""
            }`}
          >
            <div className="st-option-top">
              <span className="st-option-title">Yüksek Kontrast</span>
              <span className="st-theme-swatch st-theme-swatch--contrast" />
            </div>
            <span className="st-option-sub">Keskin ve ekstra net</span>
          </button>
        </div>
      </section>

      {/* 4. Yazı Boyutu */}
      <section className="st-card" aria-label="Yazı boyutu">
        <div className="st-card-head">
          <div className="st-icon-box st-icon-box--orange">
            <Type size={20} />
          </div>
          <div>
            <h2 className="st-card-title">Yazı Boyutu Rahatlığı</h2>
            <p className="st-card-desc">
              Uygulama genelindeki metin boyutunu rahat okuyabileceğin şekilde
              ayarla.
            </p>
          </div>
        </div>

        <div className="st-options st-options--3">
          <button
            type="button"
            onClick={() => handleFontSize("normal")}
            className={`st-option-btn${
              prefs.fontSize === "normal" ? " st-option-btn--active" : ""
            }`}
          >
            <span className="st-option-title">Normal</span>
            <span className="st-option-sub">Standart boyut (16px)</span>
          </button>

          <button
            type="button"
            onClick={() => handleFontSize("large")}
            className={`st-option-btn${
              prefs.fontSize === "large" ? " st-option-btn--active" : ""
            }`}
          >
            <span className="st-option-title">Büyük</span>
            <span className="st-option-sub">Daha rahat okuma (17.5px)</span>
          </button>

          <button
            type="button"
            onClick={() => handleFontSize("xlarge")}
            className={`st-option-btn${
              prefs.fontSize === "xlarge" ? " st-option-btn--active" : ""
            }`}
          >
            <span className="st-option-title">Çok Büyük</span>
            <span className="st-option-sub">Geniş ve net yazı (19px)</span>
          </button>
        </div>

        <div className="st-preview-box">
          <span className="st-preview-label">Canlı Önizleme</span>
          <span>
            The wise owl reads English words every day. (Bilge baykuş her gün
            İngilizce kelimeler okur.)
          </span>
        </div>
      </section>

      {/* 5. Hesap ve Çıkış */}
      <section
        className="st-card st-card--logout"
        aria-label="Hesap ve çıkış yap"
      >
        <div className="st-row">
          <div className="st-card-head">
            <div className="st-icon-box st-icon-box--orange">
              <User size={20} />
            </div>
            <div>
              <h2 className="st-card-title">Hesap ve Oturum</h2>
              <p className="st-card-desc">
                Çıkış yaptığında oturum kapanış saatin güvenli şekilde
                kaydedilir.
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="st-logout-btn"
          >
            <LogOut size={17} />
            {loggingOut ? "Çıkış yapılıyor..." : "Çıkış Yap"}
          </button>
        </div>

        <div className="st-student-pill">
          <span>{studentName}</span>
          <span>·</span>
          <span>{classNameLabel}</span>
          <span>·</span>
          <span>No: {schoolNumber}</span>
        </div>
      </section>

      {avatarModalOpen && (
        <StudentAvatarModal
          studentName={studentName}
          gender={gender}
          initialAvatarUrl={prefs.avatarUrl ?? null}
          required={false}
          onClose={() => setAvatarModalOpen(false)}
          onSaved={(savedUrl) => {
            const nextPrefs = { ...prefs, avatarUrl: savedUrl };
            setPrefs(nextPrefs);
            writeStoredPreferences(nextPrefs);
            if (typeof window !== "undefined") {
              window.dispatchEvent(
                new CustomEvent("yg:avatar-updated", { detail: savedUrl })
              );
            }
            setAvatarModalOpen(false);
            setSavedNotice("Profil resmi güncellendi");
            router.refresh();
          }}
        />
      )}
    </div>
  );
}
