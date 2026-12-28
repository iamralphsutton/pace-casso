"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDistance } from "../lib/distance";
import type { LogoRequest } from "../lib/logoRequests";
import RouteMap from "./RouteMap";

type Item = { id: string; title: string; km: number; status: "waiting" | "yes"; sent: number; by: string; points: [number, number][] };

async function call<T>(body: unknown): Promise<T> {
  const res = await fetch("/api/gallery", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const out = (await res?.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res?.ok || !out) throw new Error(out?.error ?? "No connection. Try again.");
  return out;
}
const H3 = "mt-6 font-bebas text-lg tracking-[0.08em]";
const ghost = "pace-btn-ghost pace-btn-ghost--sm disabled:opacity-60";

function Logo({ id, company }: { id: string; company: string }) {
  const [src, setSrc] = useState<string | null>(null);
  useEffect(() => {
    call<{ logo: string | null }>({ do: "logo", id }).then((r) => setSrc(r.logo), () => undefined);
  }, [id]);
  if (!src) return null;
  return (
    <a href={src} download={`${company.replace(/[^\w-]+/g, "-")}-logo.${src.startsWith("data:image/png") ? "png" : "jpg"}`} title="Save the logo" className="shrink-0">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt={`${company} logo, press to save it`} className="h-20 w-20 rounded border border-pace-line object-contain p-1" />
    </a>
  );
}

/** on Ralph's own profile page only: runners' routes for the Gallery, and logos companies sent in */
export default function ApprovePanel() {
  const [items, setItems] = useState<Item[] | null>(null);
  const [requests, setRequests] = useState<LogoRequest[]>([]);
  const [say, setSay] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  /** the request whose Remove was pressed once */
  const [sure, setSure] = useState<string | null>(null);

  const load = useCallback(async () => {
    const all = await call<{ routes: Item[]; requests: LogoRequest[] }>({ do: "list" });
    setItems(all.routes);
    setRequests(all.requests);
  }, []);
  useEffect(() => {
    load().catch((e: Error) => setSay(e.message));
  }, [load]);

  const act = async (body: unknown, done: string) => {
    setBusy(true);
    setSay(null);
    try {
      await call(body);
      setSay(done);
    } catch (e) {
      setSay((e as Error).message);
    }
    await load().catch(() => undefined);
    setBusy(false);
  };
  const answer = (it: Item, yes: boolean) =>
    act({ do: yes ? "yes" : "no", id: it.id, sent: it.sent }, yes ? `${it.title} is in the Gallery.` : it.status === "yes" ? `${it.title} is out of the Gallery.` : `${it.title} stays out.`);

  const list = (status: Item["status"]) => (items ?? []).filter((i) => i.status === status);
  const cards = (some: Item[]) => (
    <ul className="mt-3 grid gap-4 sm:grid-cols-2">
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
              <button type="button" disabled={busy} aria-label={`${it.status === "waiting" ? "Say no to" : "Take out"} ${it.title}`} className={ghost} onClick={() => void answer(it, false)}>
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
      <p className="mt-1 text-xs text-pace-muted">Only you see this part.</p>
      <p role="status" className={say ? "mt-3 rounded border-l-2 border-pace-yellow bg-pace-warm px-3 py-2 text-sm" : ""}>
        {say}
      </p>
      {items ? (
        <>
          <h3 className={H3}>Routes waiting for you ({waiting.length})</h3>
          {waiting.length ? cards(waiting) : <p className="text-sm text-pace-muted">Nothing right now.</p>}
          {live.length ? (
            <details className="mt-4">
              <summary className="cursor-pointer text-sm text-pace-blue">Runners&apos; routes in the Gallery ({live.length})</summary>
              {cards(live)}
            </details>
          ) : null}
          <h3 className={H3}>Logos companies sent in ({requests.length})</h3>
          {requests.length ? (
            <ul className="mt-3 grid gap-4">
              {requests.map((r) => (
                <li key={r.id} className="rounded-xl border border-pace-line p-4 text-sm">
                  <div className="flex items-start gap-4">
                    {r.hasLogo ? <Logo id={r.id} company={r.company} /> : null}
                    <div className="min-w-0 break-words">
                      <strong className="block text-base">{r.company}</strong>
                      <a href={r.website} target="_blank" rel="noopener noreferrer nofollow" className="break-all text-pace-blue underline underline-offset-2">
                        {r.website}
                      </a>
                      <p>
                        {r.name},{" "}
                        <a href={`mailto:${encodeURIComponent(r.email)}?subject=${encodeURIComponent("Your logo on PaceCasso")}`} className="break-all text-pace-blue underline underline-offset-2">
                          {r.email}
                        </a>
                      </p>
                      <p className="text-pace-muted">{new Date(r.sent).toLocaleDateString()}</p>
                    </div>
                  </div>
                  <p className="mt-3 break-words">
                    <strong>Offers:</strong> {r.offer}
                  </p>
                  {r.note ? (
                    <p className="mt-1 break-words">
                      <strong>Note:</strong> {r.note}
                    </p>
                  ) : null}
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`${sure === r.id ? "Yes, remove" : "Remove"} ${r.company}`}
                    className={`${ghost} mt-3`}
                    onClick={() => {
                      if (sure !== r.id) return setSure(r.id);
                      setSure(null);
                      void act({ do: "remove-request", id: r.id }, `${r.company} is removed.`);
                    }}
                  >
                    {sure === r.id ? "Yes, remove it for good" : "Remove"}
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-pace-muted">None yet.</p>
          )}
        </>
      ) : say ? null : (
        <p className="mt-3 text-sm text-pace-muted">Loading...</p>
      )}
    </>
  );
}
