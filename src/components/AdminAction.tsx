"use client";
import { useFormState, useFormStatus } from "react-dom";

type Result = { ok: boolean; message: string } | null;

function Btn({ label, confirmText, className }: { label: string; confirmText?: string; className: string }) {
  const { pending } = useFormStatus();
  return <button disabled={pending} className={className} onClick={(e) => { if (confirmText && !window.confirm(confirmText)) e.preventDefault(); }}>{pending ? "Working…" : label}</button>;
}

/** One-button admin form: hidden values, optional extra fields, optional "are you sure?", and the result message. */
export function AdminAction({ action, values, label, confirmText, className = "btn-light", children }: {
  action: (prev: Result, fd: FormData) => Promise<Result>; values: Record<string, string>; label: string;
  confirmText?: string; className?: string; children?: React.ReactNode;
}) {
  const [state, formAction] = useFormState<Result, FormData>(action, null);
  return (
    <form action={formAction} className="flex flex-wrap items-center gap-2">
      {Object.entries(values).map(([k, v]) => <input key={k} type="hidden" name={k} value={v} />)}
      {children}
      <Btn label={label} confirmText={confirmText} className={className} />
      {state && <span role="status" className={`text-sm font-semibold ${state.ok ? "text-leaf" : "text-[#A3311E]"}`}>{state.message}</span>}
    </form>
  );
}
