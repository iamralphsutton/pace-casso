"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";

async function send(body: unknown): Promise<string | null> {
  const res = await fetch("/api/social", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  if (res?.ok) return null;
  return ((await res?.json().catch(() => null)) as { error?: string } | null)?.error ?? "Couldn't connect. Try again?";
}
/** where someone without a profile goes; the page says why (components/ProfilePanel.tsx) */
const JOIN = "/profile#join";

const Heart = ({ full }: { full: boolean }) => (
  <svg viewBox="0 0 24 24" width="18" height="18" fill={full ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden>
    <path d="M12 20.5C5 15.5 2.5 12 2.5 8.4 2.5 5.6 4.7 3.5 7.3 3.5c1.9 0 3.6 1 4.7 2.7 1.1-1.7 2.8-2.7 4.7-2.7 2.6 0 4.8 2.1 4.8 4.9 0 3.6-2.5 7.1-9.5 12.1z" />
  </svg>
);

/** `own`: the person's own run, where the heart only counts */
export function LikeButton({ owner, item, what, count, on: was, signedIn, own, className = "" }: { owner: string; item: string; what: string; count: number; on: boolean; signedIn: boolean; own?: boolean; className?: string }) {
  const [on, setOn] = useState(was);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const n = count + (on ? 1 : 0) - (was ? 1 : 0);
  const look = `inline-flex min-h-11 min-w-11 items-center justify-center gap-1.5 px-2 text-sm font-semibold ${on ? "text-red-600" : "text-pace-ink"} ${className}`;
  const likes = `${n} ${n === 1 ? "like" : "likes"}`;
  const inside = (
    <>
      <Heart full={on || Boolean(own && n)} />
      {n || null}
    </>
  );
  if (own)
    return n ? (
      <span className={look} role="img" aria-label={`${likes} on ${what}`}>
        {inside}
      </span>
    ) : null;
  if (!signedIn)
    return (
      <a href={JOIN} className={`${look} hover:text-red-600`} aria-label={`Like ${what}. ${likes}. Needs a free profile.`} title="Like it (needs a free profile)">
        {inside}
      </a>
    );
  return (
    <>
      <button
        type="button"
        disabled={busy}
        aria-pressed={on}
        aria-label={`Like ${what}. ${likes}.`}
        title={problem ?? (on ? "Take your like back" : "Like it")}
        className={`${look} hover:text-red-600`}
        onClick={async () => {
          setBusy(true);
          setOn(!on);
          const wrong = await send({ do: "like", owner, item, on: !on });
          if (wrong) setOn(on);
          setProblem(wrong);
          setBusy(false);
        }}
      >
        {inside}
      </button>
      <span role="status" className="sr-only">
        {problem}
      </span>
    </>
  );
}

export function FollowButton({ slug, name, on, signedIn, className = "" }: { slug: string; name: string; on: boolean; signedIn: boolean; className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const look = `${on ? "pace-btn-ghost pace-btn-ghost--sm" : "pace-btn-primary px-4 py-2 text-xs"} disabled:opacity-60 ${className}`;
  if (!signedIn)
    return (
      <a href={JOIN} className={look} aria-label={`Follow ${name}. Needs a free profile.`}>
        Follow
      </a>
    );
  return (
    <>
      <button
        type="button"
        disabled={busy}
        aria-label={on ? `Unfollow ${name}` : `Follow ${name}`}
        className={look}
        onClick={async () => {
          setBusy(true);
          const wrong = await send({ do: "follow", slug, on: !on });
          setProblem(wrong);
          setBusy(false);
          // the page knows who you follow: the feed changes with it
          if (!wrong) router.refresh();
        }}
      >
        {on ? "Following" : "Follow"}
      </button>
      {problem ? (
        <span role="status" className="text-xs text-red-700">
          {problem}
        </span>
      ) : null}
    </>
  );
}
