"use client";

import { useEffect } from "react";
import {
  applyPreferencesToDocument,
  readStoredPreferences,
} from "@/lib/preferences";

export default function PreferencesHydrator() {
  useEffect(() => {
    const prefs = readStoredPreferences();
    applyPreferencesToDocument(prefs);
  }, []);

  return null;
}
