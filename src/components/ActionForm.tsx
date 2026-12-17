"use client";
import { useFormState, useFormStatus } from "react-dom";
import { useEffect, useRef } from "react";

type Result = { ok: boolean; message: string } | null;
type Action = (prev: Result, fd: FormData) => Promise<Result>;

function Submit({ label, className }: { label: string; className?: string }) {
  const { pending } = useFormStatus();
  return <button disabled={pending} className={className || "btn-dark"}>{pending ? "Working…" : label}</button>;
}

export function ActionForm({ action, submitLabel, children, className, buttonClass, resetOnSuccess = false }:
  { action: Action; submitLabel: string; children: React.ReactNode; className?: string; buttonClass?: string; resetOnSuccess?: boolean }) {
  const [state, formAction] = useFormState<Result, FormData>(action, null);
  const ref = useRef<HTMLFormElement>(null);
  useEffect(() => { if (state?.ok && resetOnSuccess) ref.current?.reset(); }, [state, resetOnSuccess]);
  return (
    <form ref={ref} action={formAction} className={className}>
      {children}
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <Submit label={submitLabel} className={buttonClass} />
        {state && <p role="status" className={`text-sm font-semibold ${state.ok ? "text-leaf" : "text-[#A3311E]"}`}>{state.message}</p>}
      </div>
    </form>
  );
}
