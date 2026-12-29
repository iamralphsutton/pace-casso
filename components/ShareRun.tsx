"use client";

import { useState } from "react";
import { KM_PER_MI } from "../lib/distance";
import { onTouchScreen } from "../lib/handOver";
import type { LatLng } from "../lib/turnCues";

/**
 * "Send to a friend" (Ralph, Dec 29): a link that shows this very route, with
 * its picture in the message. On a phone it opens the share menu, anywhere
 * else the link is copied.
 */
export default function ShareRun({ id, title, km, points, className = "pace-btn-ghost pace-btn-ghost--sm" }: { /** a Gallery route; anything else gets its own page when pressed */ id?: string; title?: string; km: number; points: LatLng[]; className?: string }) {
  const [busy, setBusy] = useState(false);
  const [say, setSay] = useState<string | null>(null);

  const send = async () => {
    setBusy(true);
    setSay(null);
    try {
      let to = id;
      if (!to) {
        const res = await fetch("/api/share", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ points }) });
        const body = (await res.json().catch(() => null)) as { id?: string; error?: string } | null;
        if (!body?.id) throw new Error(body?.error ?? "Couldn't make the link. Try again.");
        to = body.id;
      }
      const url = `${window.location.origin}/run/${to}`;
      const seen = id ? "" : " Anyone with it can see this route.";
      if (onTouchScreen() && typeof navigator.share === "function") {
        const how = await navigator.share({ title: "Run it with me?", text: `Run it with me? ${title ? `${title}, ` : ""}${(km / KM_PER_MI).toFixed(1)} mi.`, url }).then(
          () => "shared",
          (e: Error) => (e.name === "AbortError" ? "closed" : "failed"),
        );
        if (how !== "failed") return;
      }
      const copied = await (navigator.clipboard?.writeText(url) ?? Promise.reject()).then(
        () => true,
        () => false,
      );
      setSay(copied ? `Link copied.${seen}` : `${url}${seen}`);
    } catch (e) {
      setSay((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button type="button" disabled={busy || points.length < 2} onClick={() => void send()} className={`${className} disabled:opacity-60`}>
        Send to a friend
      </button>
      {say ? (
        <p role="status" className="order-last col-span-2 w-full break-words text-xs text-pace-ink">
          {say}
        </p>
      ) : null}
    </>
  );
}
