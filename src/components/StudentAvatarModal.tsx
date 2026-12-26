"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, Check, Loader2, Upload, X } from "lucide-react";
import {
  BOY_AVATARS,
  GIRL_AVATARS,
  isValidAvatarValue,
  resizeImageFileToDataUrl,
  resolveAvatarSrc,
} from "@/lib/avatars";

type AvatarTab = "girl" | "boy" | "upload";

interface StudentAvatarModalProps {
  studentName: string;
  gender: string;
  initialAvatarUrl?: string | null;
  required?: boolean;
  onSaved: (avatarUrl: string) => void;
  onClose?: () => void;
}

export default function StudentAvatarModal({
  studentName,
  gender,
  initialAvatarUrl = null,
  required = false,
  onSaved,
  onClose,
}: StudentAvatarModalProps) {
  const isGirl = gender.trim().toLowerCase().startsWith("k");
  const defaultTab: AvatarTab = isGirl ? "girl" : "boy";
  const defaultPreset = isGirl ? GIRL_AVATARS[0].id : BOY_AVATARS[0].id;

  const [tab, setTab] = useState<AvatarTab>(defaultTab);
  const [selectedValue, setSelectedValue] = useState<string>(
    initialAvatarUrl && isValidAvatarValue(initialAvatarUrl)
      ? initialAvatarUrl
      : ""
  );
  const [uploadedPreview, setUploadedPreview] = useState<string | null>(
    initialAvatarUrl && initialAvatarUrl.startsWith("data:image/")
      ? initialAvatarUrl
      : null
  );
  const [processingFile, setProcessingFile] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Prevent closing with Escape when mandatory
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && !required && onClose) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [required, onClose]);

  const handleFileChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];
    if (!file) return;
    setError(null);
    setProcessingFile(true);
    try {
      const dataUrl = await resizeImageFileToDataUrl(file, 256, 0.8);
      setUploadedPreview(dataUrl);
      setSelectedValue(dataUrl);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Fotoğraf işlenirken hata oluştu."
      );
    } finally {
      setProcessingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  };

  const handleSave = async () => {
    if (!selectedValue || !isValidAvatarValue(selectedValue)) {
      setError("Devam etmek için bir avatar seç veya kendi fotoğrafını yükle.");
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const res = await fetch("/api/student/avatar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ avatarUrl: selectedValue }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        ok?: boolean;
        avatarUrl?: string;
        error?: string;
      };
      if (!res.ok || !data.avatarUrl) {
        setError(data.error ?? "Profil resmi kaydedilemedi. Tekrar dene.");
        setSaving(false);
        return;
      }
      onSaved(data.avatarUrl);
    } catch {
      setError("Bağlantı hatası. İnternetini kontrol edip tekrar dene.");
      setSaving(false);
    }
  };

  const previewSrc = selectedValue
    ? resolveAvatarSrc(selectedValue, gender)
    : resolveAvatarSrc(defaultPreset, gender);

  const visiblePresets = tab === "girl" ? GIRL_AVATARS : BOY_AVATARS;

  return (
    <div
      className="yg-avatar-backdrop"
      role="presentation"
      onClick={() => {
        if (!required && onClose) onClose();
      }}
    >
      <div
        className="yg-avatar-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="yg-avatar-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="yg-avatar-header">
          <div>
            <h2 id="yg-avatar-modal-title" className="yg-avatar-title">
              {required ? "Profil Resmini Seç" : "Avatarını Değiştir"}
            </h2>
            <p className="yg-avatar-subtitle">
              {required
                ? `Hoş geldin ${studentName}! Panele geçmeden önce kendine uygun bir avatar seç veya fotoğraf yükle.`
                : "Hazır kız/erkek avatarlarından birini seçebilir ya da kendi fotoğrafını yükleyebilirsin."}
            </p>
          </div>
          {!required && onClose && (
            <button
              type="button"
              className="yg-avatar-close"
              aria-label="Kapat"
              onClick={onClose}
            >
              <X size={18} />
            </button>
          )}
        </div>

        <div className="yg-avatar-body">
          {/* Preview strip */}
          <div className="yg-avatar-preview-bar">
            <div className="yg-avatar-preview-circle">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={previewSrc} alt="Seçili profil resmi önizlemesi" />
            </div>
            <div style={{ minWidth: 0 }}>
              <div
                style={{
                  fontWeight: 800,
                  fontSize: "0.95rem",
                  color: "#232120",
                  wordBreak: "break-word",
                }}
              >
                {studentName}
              </div>
              <div
                style={{
                  fontSize: "0.78rem",
                  fontWeight: 700,
                  color: selectedValue ? "#15803d" : "#c2410c",
                  marginTop: 2,
                }}
              >
                {selectedValue
                  ? "Harika görünüyor! Kaydetmeye hazır."
                  : "Henüz bir seçim yapılmadı (zorunlu)"}
              </div>
            </div>
          </div>

          {/* Category Tabs */}
          <div className="yg-avatar-tabs" role="tablist" aria-label="Avatar türleri">
            <button
              type="button"
              role="tab"
              aria-selected={tab === "girl"}
              onClick={() => setTab("girl")}
              className={`yg-avatar-tab${tab === "girl" ? " yg-avatar-tab--active" : ""}`}
            >
              Kız Avatarları
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "boy"}
              onClick={() => setTab("boy")}
              className={`yg-avatar-tab${tab === "boy" ? " yg-avatar-tab--active" : ""}`}
            >
              Erkek Avatarları
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tab === "upload"}
              onClick={() => setTab("upload")}
              className={`yg-avatar-tab${tab === "upload" ? " yg-avatar-tab--active" : ""}`}
            >
              Fotoğraf Yükle
            </button>
          </div>

          {/* Tab Content */}
          {tab === "upload" ? (
            <div className="yg-avatar-upload-box">
              {uploadedPreview ? (
                <div className="yg-avatar-preview-circle" style={{ width: 92, height: 92 }}>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={uploadedPreview} alt="Yüklenen fotoğraf" />
                </div>
              ) : (
                <Camera size={36} color="#5c554c" />
              )}
              <div style={{ fontSize: "0.84rem", fontWeight: 700, color: "#3d3832" }}>
                Cihazından bir fotoğraf seç. Otomatik olarak kırpılıp küçültülür.
              </div>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={handleFileChange}
                style={{ display: "none" }}
              />
              <button
                type="button"
                disabled={processingFile}
                className="yg-avatar-upload-btn"
                onClick={() => fileInputRef.current?.click()}
              >
                {processingFile ? (
                  <>
                    <Loader2 size={17} className="animate-spin" />
                    Hazırlanıyor...
                  </>
                ) : (
                  <>
                    <Upload size={17} />
                    {uploadedPreview ? "Başka Fotoğraf Seç" : "Fotoğraf Seç"}
                  </>
                )}
              </button>
              <span style={{ fontSize: "0.74rem", fontWeight: 600, color: "#6e6759" }}>
                JPG, PNG veya WebP · En fazla 10 MB
              </span>
            </div>
          ) : (
            <div className="yg-avatar-grid" role="group" aria-label="Hazır avatarlar">
              {visiblePresets.map((preset) => {
                const selected = selectedValue === preset.id;
                return (
                  <button
                    key={preset.id}
                    type="button"
                    aria-pressed={selected}
                    onClick={() => {
                      setError(null);
                      setSelectedValue(preset.id);
                    }}
                    className={`yg-avatar-choice${
                      selected ? " yg-avatar-choice--selected" : ""
                    }`}
                  >
                    {selected && (
                      <span className="yg-avatar-check" aria-hidden="true">
                        <Check size={13} strokeWidth={3} />
                      </span>
                    )}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={preset.dataUri} alt={preset.label} />
                    <span className="yg-avatar-choice-label">{preset.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {error && (
            <p className="yg-avatar-error" role="alert">
              {error}
            </p>
          )}
        </div>

        <div className="yg-avatar-footer">
          <button
            type="button"
            disabled={saving || processingFile || !selectedValue}
            onClick={handleSave}
            className="yg-avatar-save-btn"
          >
            {saving ? (
              <>
                <Loader2 size={18} className="animate-spin" />
                Kaydediliyor...
              </>
            ) : (
              <>
                <Check size={18} strokeWidth={2.8} />
                {required ? "Kaydet ve Panele Geç" : "Kaydet"}
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
