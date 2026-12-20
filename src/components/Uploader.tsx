"use client";
import { useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { addPhotoUrls, setLogo } from "@/app/actions";

/** Uploads straight to Supabase Storage under the user's own folder, then saves the public URLs. */
export function PhotoUploader({ businessId, userId, kind }: { businessId: string; userId: string; kind: "photos" | "logo" }) {
  const [msg, setMsg] = useState("");
  return (
    <div>
      <label htmlFor={`up-${kind}`} className="label">{kind === "logo" ? "Official logo" : "Add photos (JPG or PNG, up to 5 MB each)"}</label>
      <input id={`up-${kind}`} type="file" accept="image/jpeg,image/png,image/webp" multiple={kind === "photos"} className="text-sm"
        onChange={async (e) => {
          const files = Array.from(e.target.files || []).filter((f) => f.size <= 5 * 1024 * 1024).slice(0, 10);
          if (!files.length) return setMsg("Pick images under 5 MB.");
          setMsg("Uploading…");
          const sb = supabaseBrowser(); const urls: string[] = [];
          for (const f of files) {
            const path = `${userId}/${businessId}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9.]/g, "_")}`;
            const { error } = await sb.storage.from("media").upload(path, f, { upsert: false, contentType: f.type });
            if (error) return setMsg(error.message);
            urls.push(sb.storage.from("media").getPublicUrl(path).data.publicUrl);
          }
          if (kind === "logo") { const r = await setLogo(businessId, urls[0]); if (!r.ok) { setMsg(r.message); return; } } else await addPhotoUrls(businessId, urls);
          setMsg(kind === "logo" ? "Logo saved." : `${urls.length} photo${urls.length === 1 ? "" : "s"} added.`);
        }} />
      {msg && <p role="status" className="mt-1 text-sm font-semibold text-leaf">{msg}</p>}
    </div>
  );
}

export function LicenseFile({ userId, onPath }: { userId: string; onPath?: (p: string) => void }) {
  const [path, setPath] = useState("");
  return (
    <div>
      <label htmlFor="lic-file" className="label">License document (PDF or photo)</label>
      <input id="lic-file" type="file" accept="application/pdf,image/*" className="text-sm" onChange={async (e) => {
        const f = e.target.files?.[0]; if (!f) return;
        const p = `${userId}/${Date.now()}-${f.name.replace(/[^a-zA-Z0-9.]/g, "_")}`;
        const { error } = await supabaseBrowser().storage.from("licenses").upload(p, f);
        if (!error) { setPath(p); onPath?.(p); }
      }} />
      <input type="hidden" name="document_path" value={path} />
      {path && <p className="mt-1 text-sm font-semibold text-leaf">Document attached.</p>}
    </div>
  );
}
