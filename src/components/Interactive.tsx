"use client";
import { useState, useTransition } from "react";
import { toggleLike, toggleRecommend, addComment, claimDeal } from "@/app/actions";

const SHARE = (url: string, text: string) => {
  const u = encodeURIComponent(url), t = encodeURIComponent(text);
  return [
    ["Facebook", `https://www.facebook.com/sharer/sharer.php?u=${u}`],
    ["X", `https://x.com/intent/post?text=${t}&url=${u}`],
    ["LinkedIn", `https://www.linkedin.com/sharing/share-offsite/?url=${u}`],
    ["WhatsApp", `https://wa.me/?text=${t}%20${u}`],
    ["Pinterest", `https://pinterest.com/pin/create/button/?url=${u}&description=${t}`],
    ["Reddit", `https://www.reddit.com/submit?url=${u}&title=${t}`],
    ["Threads", `https://www.threads.net/intent/post?text=${t}%20${u}`],
  ];
};

/** Share only opens the network's own share page. Nothing is ever posted automatically. */
export function ShareMenu({ url, text }: { url: string; text: string }) {
  const [open, setOpen] = useState(false);
  return (
    <div className="contents">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="btn bg-sand">Share</button>
      {open && (
        <div className="flex w-full flex-wrap gap-1.5">
          {SHARE(url, text).map(([n, href]) => (
            <a key={n} href={href} target="_blank" rel="noopener" className="rounded-full border border-[#D6D3C8] px-3 py-1.5 text-xs font-semibold">{n}</a>
          ))}
        </div>
      )}
    </div>
  );
}

export function LikeButton({ postId, businessId, liked, count, signedIn }: { postId: string; businessId: string; liked: boolean; count: number; signedIn: boolean }) {
  const [on, setOn] = useState(liked); const [n, setN] = useState(count); const [, start] = useTransition();
  return (
    <button type="button" aria-pressed={on} onClick={() => {
      if (!signedIn) return (window.location.href = "/login?next=/feed");
      setOn(!on); setN(n + (on ? -1 : 1)); start(() => toggleLike(postId, businessId, on));
    }} className={`btn ${on ? "bg-[#FCE0CF]" : "bg-sand"}`}>♥ {n}</button>
  );
}

export function RecommendButton({ businessId, recommended, count, signedIn, next }: { businessId: string; recommended: boolean; count: number; signedIn: boolean; next: string }) {
  const [on, setOn] = useState(recommended); const [n, setN] = useState(count); const [, start] = useTransition();
  return (
    <button type="button" aria-pressed={on} onClick={() => {
      if (!signedIn) return (window.location.href = `/login?next=${encodeURIComponent(next)}`);
      setOn(!on); setN(n + (on ? -1 : 1)); start(() => toggleRecommend(businessId, on));
    }} className={`btn ${on ? "bg-[#DDEFD9]" : "bg-sand"}`}>{on ? "Recommended" : "Recommend"} ({n})</button>
  );
}

export function Comments({ postId, businessId, comments, signedIn }: { postId: string; businessId: string; comments: { who: string; body: string }[]; signedIn: boolean }) {
  const [open, setOpen] = useState(false); const [text, setText] = useState(""); const [list, setList] = useState(comments); const [, start] = useTransition();
  return (
    <div className="contents">
      <button type="button" onClick={() => setOpen(!open)} aria-expanded={open} className="btn bg-sand">Comments ({list.length})</button>
      {open && (
        <div className="w-full space-y-2 rounded-xl bg-sand p-3">
          {list.map((c, i) => <p key={i} className="text-sm"><strong>{c.who}</strong> {c.body}</p>)}
          {signedIn ? (
            <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (!text.trim()) return; setList([...list, { who: "You", body: text }]); const t = text; setText(""); start(() => addComment(postId, businessId, t)); }}>
              <label htmlFor={`c-${postId}`} className="sr-only">Write a comment</label>
              <input id={`c-${postId}`} value={text} onChange={(e) => setText(e.target.value)} placeholder="Write a comment" className="input py-2" />
              <button className="btn-dark">Post</button>
            </form>
          ) : <a href="/login?next=/feed" className="text-sm font-semibold underline">Sign in to comment</a>}
        </div>
      )}
    </div>
  );
}

export function ClaimDeal({ dealId, code, bizName, claimed, signedIn }: { dealId: string; code: string; bizName: string; claimed: boolean; signedIn: boolean }) {
  const [got, setGot] = useState(claimed); const [, start] = useTransition();
  return (
    <div className="contents">
      {got && (
        <div className="w-full rounded-xl border-2 border-dashed border-rust bg-[#FFF7F2] p-3 text-center">
          <div className="text-xs text-muted">Your code</div>
          <div className="font-display text-2xl font-bold tracking-widest">{code}</div>
          <div className="text-xs font-semibold text-leaf">Show this code at {bizName}.</div>
        </div>
      )}
      <button type="button" className="btn-dark" onClick={() => {
        if (!signedIn) return (window.location.href = "/login?next=/deals");
        setGot(true); start(() => claimDeal(dealId));
      }}>{got ? "Code saved" : "Get code"}</button>
    </div>
  );
}

export function CopyLink({ url, label }: { url: string; label: string }) {
  const [done, setDone] = useState(false);
  return <button type="button" className="btn-light" onClick={async () => { await navigator.clipboard.writeText(url); setDone(true); }}>{done ? "Link copied" : label}</button>;
}
