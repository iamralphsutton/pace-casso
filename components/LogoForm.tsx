"use client";

import Link from "next/link";
import { useEffect, useRef, useState, type FormEvent } from "react";

/** matches MAX_LOGO in lib/logoRequests.ts */
const MAX_LOGO = 900_000;
const input = "mt-1 block w-full rounded border border-pace-line bg-pace-white px-3 py-2 text-base font-normal";
const label = "block text-sm font-semibold";

/** the logo at most 1000 px across, small enough to send; SVGs become a PNG */
async function smallLogo(file: File): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    // an SVG without a size of its own says 0
    const [w, h] = [img.naturalWidth || 1000, img.naturalHeight || 1000];
    for (const max of [1000, 600]) {
      const k = file.type === "image/svg+xml" ? max / Math.max(w, h) : Math.min(1, max / Math.max(w, h));
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(w * k));
      canvas.height = Math.max(1, Math.round(h * k));
      const ctx = canvas.getContext("2d");
      if (!ctx) return null;
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      const png = canvas.toDataURL("image/png");
      if (png.length <= MAX_LOGO) return png;
      ctx.globalCompositeOperation = "destination-over";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      const jpg = canvas.toDataURL("image/jpeg", 0.85);
      if (jpg.length <= MAX_LOGO) return jpg;
    }
    return null;
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** "Send us your logo" (Ralph, Dec 28: a real form instead of an email window) */
export default function LogoForm() {
  const [logo, setLogo] = useState<{ name: string; data: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [sentFor, setSentFor] = useState<string | null>(null);
  const done = useRef<HTMLDivElement>(null);
  useEffect(() => done.current?.focus(), [sentFor]);

  const choose = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    const data = await smallLogo(file);
    setLogo(data ? { name: file.name, data } : null);
    if (!data) setError("We couldn't open that logo. Try a PNG or JPG.");
  };

  const submit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const typed = Object.fromEntries(["company", "website", "name", "email", "offer", "note"].map((k) => [k, String(new FormData(e.currentTarget).get(k) ?? "")]));
    setBusy(true);
    setError(null);
    const res = await fetch("/api/sponsors", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...typed, logo: logo?.data }) }).catch(() => null);
    const reply = (await res?.json().catch(() => null)) as { error?: string } | null;
    setBusy(false);
    if (res?.ok) setSentFor(typed.company.trim());
    else setError(reply?.error ?? "Couldn't connect. Try again?");
  };

  if (sentFor)
    return (
      <div ref={done} tabIndex={-1} role="status" className="rounded-xl border-2 border-green-600 bg-pace-white p-6 outline-none">
        <h3 className="font-pace-heading text-xl uppercase tracking-wide">Got it. Thanks, {sentFor}!</h3>
        <p className="mt-2 text-sm">We&apos;ll map your logo and get back to you by email.</p>
      </div>
    );

  return (
    <form onSubmit={(e) => void submit(e)} className="rounded-xl border border-pace-line border-t-[3px] border-t-pace-yellow bg-pace-white p-5 shadow-sm sm:p-8">
      <div className="grid gap-5 sm:grid-cols-2">
        <label className={label}>
          Company name
          <input name="company" required maxLength={80} autoComplete="organization" className={input} />
        </label>
        <label className={label}>
          Website
          <input name="website" required maxLength={200} inputMode="url" autoComplete="url" autoCapitalize="none" placeholder="yourcompany.com" className={input} />
        </label>
        <label className={label}>
          Your name
          <input name="name" required maxLength={80} autoComplete="name" className={input} />
        </label>
        <label className={label}>
          Work email
          <input name="email" type="email" required maxLength={254} autoComplete="email" className={input} />
        </label>
        <label className={`${label} sm:col-span-2`}>
          What do runners get for running your logo?
          <textarea name="offer" required maxLength={500} rows={3} placeholder="20% off, a free month, a free coffee..." className={input} />
        </label>
        <div className="sm:col-span-2">
          <span className={label}>
            Your logo <span className="font-normal text-pace-muted">(optional, we can grab it from your website)</span>
          </span>
          <div className="mt-2 flex flex-wrap items-center gap-3">
            {/* focus-within: the real file input is hidden, so its button shows the outline */}
            <label className="pace-btn-ghost pace-btn-ghost--sm cursor-pointer focus-within:ring-2 focus-within:ring-pace-yellow">
              {logo ? "Change logo" : "Choose logo"}
              <input type="file" accept="image/png,image/jpeg,image/webp,image/svg+xml" className="sr-only" onChange={(e) => void choose(e.target.files?.[0])} />
            </label>
            {logo ? (
              <>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={logo.data} alt="" className="h-12 max-w-32 object-contain" />
                <span className="min-w-0 truncate text-sm text-pace-muted">{logo.name}</span>
              </>
            ) : null}
          </div>
        </div>
        <label className={`${label} sm:col-span-2`}>
          <span>
            Anything else? <span className="font-normal text-pace-muted">(optional)</span>
          </span>
          <textarea name="note" maxLength={1000} rows={2} className={input} />
        </label>
      </div>
      {error ? (
        <p role="alert" className="mt-4 text-sm text-red-700">
          {error}
        </p>
      ) : null}
      <button type="submit" disabled={busy} className="pace-btn-primary mt-6 px-8 disabled:opacity-60">
        {busy ? "Sending..." : "Send it"}
      </button>
      <p className="mt-3 text-xs text-pace-muted">
        Only we see this.{" "}
        <Link href="/privacy" className="text-pace-blue underline underline-offset-2">
          Privacy
        </Link>
      </p>
    </form>
  );
}
