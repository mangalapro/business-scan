"use client";
/** A submit button that asks "Are you sure?" first. */
export function ConfirmButton({ label, confirmText, className = "btn-light" }: { label: string; confirmText: string; className?: string }) {
  return <button type="submit" className={className} onClick={(e) => { if (!window.confirm(confirmText)) e.preventDefault(); }}>{label}</button>;
}
