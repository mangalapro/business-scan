"use client";
import { useEffect } from "react";

/** Submits the parent form when a select marked data-autosubmit changes (filters work without a button). */
export function AutoSubmit() {
  useEffect(() => {
    const h = (e: Event) => {
      const t = e.target as HTMLSelectElement;
      if (t?.dataset?.autosubmit) t.form?.requestSubmit();
    };
    document.addEventListener("change", h);
    return () => document.removeEventListener("change", h);
  }, []);
  return null;
}
