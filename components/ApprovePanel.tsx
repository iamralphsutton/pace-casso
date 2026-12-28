"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDistance } from "../lib/distance";
import RouteMap from "./RouteMap";

type Item = { id: string; title: string; km: number; status: "waiting" | "yes"; sent: number; by: string; points: [number, number][] };
/** this browser remembers the key from the private link */
const KEY = "pacecasso:approve-key";

async function call<T>(key: string, body: unknown): Promise<T> {
  const res = await fetch("/api/gallery", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` }, body: JSON.stringify(body) }).catch(() => null);
  const out = (await res?.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res?.ok || !out) throw new Error(out?.error ?? "No connection. Try again.");
  return out;
}

export default function ApprovePanel() {
  const [key, setKey] = useState<string | null>(null);
  const [items, setItems] = useState<Item[] | null>(null);
  const [say, setSay] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);

  const load = useCallback(async (k: string) => {
    setItems((await call<{ routes: Item[] }>(k, { do: "list" })).routes);
  }, []);
  useEffect(() => {
    const linked = window.location.hash.match(/^#key=([0-9a-f]{64})$/)?.[1];
    // out of the address bar, so it is not in a screenshot or the history
    if (linked) window.history.replaceState(null, "", window.location.pathname);
    let kept: string | null = null;
    try {
      if (linked) localStorage.setItem(KEY, linked);
      kept = localStorage.getItem(KEY);
    } catch {
      /* storage is off: the link works each time */
    }
    const k = linked ?? kept ?? "";
    setKey(k);
    load(k).catch((e: Error) => setSay(e.message));
  }, [load]);

  const answer = async (it: Item, yes: boolean) => {
    if (!key) return;
    setBusy(true);
    setSay(null);
    try {
      await call(key, { do: yes ? "yes" : "no", id: it.id, sent: it.sent });
      setSay(yes ? `${it.title} is in the Gallery.` : it.status === "yes" ? `${it.title} is out of the Gallery.` : `${it.title} stays out.`);
    } catch (e) {
      setSay((e as Error).message);
    }
    await load(key).catch(() => undefined);
    setBusy(false);
  };

  const list = (status: Item["status"]) => (items ?? []).filter((i) => i.status === status);
  const cards = (some: Item[]) => (
    <ul className="mt-4 grid gap-4 sm:grid-cols-2">
      {some.map((it) => (
        <li key={it.id} className="overflow-hidden rounded-xl border border-pace-line bg-pace-white">
          <div className="aspect-square">
            <RouteMap line={it.points} label={`${it.title} on the map`} />
          </div>
          <div className="border-t border-pace-line p-4">
            <strong className="block break-words">{it.title}</strong>
            <span className="text-sm text-pace-muted">
              By {it.by} · {formatDistance(it.km, "km")}
            </span>
            <div className="mt-3 flex flex-wrap gap-3">
              {it.status === "waiting" ? (
                <button type="button" disabled={busy} aria-label={`Approve ${it.title}`} className="pace-btn-primary px-6 py-3 text-sm disabled:opacity-60" onClick={() => void answer(it, true)}>
                  Approve
                </button>
              ) : null}
              <button type="button" disabled={busy} aria-label={`${it.status === "waiting" ? "Say no to" : "Take out"} ${it.title}`} className="pace-btn-ghost px-6 py-3 text-sm" onClick={() => void answer(it, false)}>
                {it.status === "waiting" ? "No" : "Take it out"}
              </button>
            </div>
          </div>
        </li>
      ))}
    </ul>
  );
  const [waiting, live] = [list("waiting"), list("yes")];
  return (
    <>
      <h1 className="font-pace-heading text-3xl uppercase tracking-wide text-pace-blue sm:text-4xl">Approve routes</h1>
      <p role="status" className={say ? "mt-4 rounded-xl border border-pace-line bg-pace-white p-4 text-sm" : ""}>
        {say}
      </p>
      {items ? (
        <>
          <h2 className="mt-8 font-pace-heading text-xl uppercase tracking-wide">Waiting for you ({waiting.length})</h2>
          {waiting.length ? cards(waiting) : <p className="mt-2 text-sm">Nothing right now.</p>}
          <h2 className="mt-10 font-pace-heading text-xl uppercase tracking-wide">In the Gallery ({live.length})</h2>
          {live.length ? cards(live) : <p className="mt-2 text-sm">None from runners yet.</p>}
          <p className="mt-10 border-t border-pace-line pt-4 text-xs text-pace-muted">
            Want this on your phone too?{" "}
            <button
              type="button"
              className="text-pace-blue underline underline-offset-2"
              onClick={() => void navigator.clipboard?.writeText(`${window.location.origin}/approve#key=${key}`).then(() => setCopied(true))}
            >
              {copied ? "Copied" : "Copy your private link"}
            </button>{" "}
            and send it to yourself. Anyone who has it can approve routes. Map © Esri, OpenStreetMap contributors.
          </p>
        </>
      ) : say ? null : (
        <p className="mt-4 text-sm text-pace-muted">Loading...</p>
      )}
    </>
  );
}
