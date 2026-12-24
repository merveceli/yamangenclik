"use client";

import { useState } from "react";
import { BookmarkPlus, Check } from "lucide-react";
import "./AddToNotebookButton.css";

export interface AddToNotebookButtonProps {
  word: string;
  meaning?: string;
  unit?: string | null;
  example?: string | null;
  variant?: "light" | "dark";
  compact?: boolean;
  label?: string;
}

type ButtonStatus = "idle" | "saving" | "added" | "duplicate" | "error";

export default function AddToNotebookButton({
  word,
  meaning = "",
  unit = null,
  example = null,
  variant = "light",
  compact = false,
  label = "Bu kelimeyi bilmiyorum / Defterime Ekle",
}: AddToNotebookButtonProps) {
  const [state, setState] = useState<{
    word: string;
    status: ButtonStatus;
    errorMsg: string | null;
  }>({
    word,
    status: "idle",
    errorMsg: null,
  });

  // Derive effective status for the currently displayed word without calling setState in useEffect
  const status: ButtonStatus = state.word === word ? state.status : "idle";
  const errorMsg = state.word === word ? state.errorMsg : null;

  async function handleAdd() {
    if (status === "saving" || status === "added" || status === "duplicate") {
      return;
    }

    const cleanWord = word.trim();
    if (!cleanWord) return;

    setState({ word, status: "saving", errorMsg: null });

    try {
      const response = await fetch("/api/student/notebook", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          word: cleanWord,
          meaning: meaning.trim(),
          unit: unit ? unit.trim() : null,
          example: example ? example.trim() : null,
        }),
      });

      if (response.status === 409) {
        setState({ word, status: "duplicate", errorMsg: null });
        return;
      }

      if (!response.ok) {
        const data = (await response.json().catch(() => ({}))) as {
          error?: string;
        };
        setState({
          word,
          status: "error",
          errorMsg: data.error ?? "Eklenemedi. Tekrar dene.",
        });
        return;
      }

      setState({ word, status: "added", errorMsg: null });
    } catch {
      setState({
        word,
        status: "error",
        errorMsg: "Bağlantı hatası. Tekrar dene.",
      });
    }
  }

  const classes = [
    "atn-btn",
    variant === "dark" ? "atn-btn--dark" : "",
    compact ? "atn-btn--compact" : "",
    status === "added" ? "atn-btn--added" : "",
    status === "duplicate" ? "atn-btn--duplicate" : "",
    status === "error" ? "atn-btn--error" : "",
  ]
    .filter(Boolean)
    .join(" ");

  let buttonText = label;
  if (status === "saving") buttonText = "Ekleniyor...";
  else if (status === "added") buttonText = "Defterime Eklendi";
  else if (status === "duplicate") buttonText = "Zaten defterinde kayıtlı";

  return (
    <span className="atn-wrap">
      <button
        type="button"
        onClick={handleAdd}
        disabled={
          status === "saving" || status === "added" || status === "duplicate"
        }
        className={classes}
        title={label}
      >
        {status === "added" || status === "duplicate" ? (
          <Check size={14} strokeWidth={2.5} />
        ) : (
          <BookmarkPlus size={14} strokeWidth={2.2} />
        )}
        <span>{buttonText}</span>
      </button>
      {status === "error" && errorMsg && (
        <span
          className={`atn-msg ${variant === "dark" ? "atn-msg--dark" : ""}`}
          role="alert"
        >
          {errorMsg}
        </span>
      )}
    </span>
  );
}
