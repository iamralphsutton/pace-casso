"use client";

import { forgetDrawn, keptDrawn } from "../lib/keepRoute";
import type { LatLng } from "../lib/tapRoute";
import Link from "next/link";
import { useCallback, useEffect, useState, type FormEvent, type ReactNode } from "react";
import type { AddRunResult, OwnRoute, SavedRun } from "../lib/profiles";
import { packRun, readRunFile } from "../lib/runFile";
import { kmAndMiles, runClock, runProblemText } from "../lib/runMessages";
import { formatDistance } from "../lib/runnerProfile";
import { editedPoints } from "../lib/editedRoutes";
import { routeFile } from "../lib/routeFile";
import { APPROVE_KEY } from "./ApproveLink";
import ApprovePanel from "./ApprovePanel";
import { MyBadges } from "./Badges";
import { FIRST_MONTH } from "../lib/monthName";
import RouteMap from "./RouteMap";
import PcrCard, { Avatar } from "./PcrCard";
import SendRoute from "./SendRoute";
import ShareRun from "./ShareRun";
import SharePcr from "./SharePcr";
import ProfileForm, { type Details } from "./ProfileForm";

type Me = {
  mail?: boolean;
  /** the PCR of the month being run for */
  month?: string;
  user: { name: string; email?: string; city?: string; zip?: string; photo: string | null; slug?: string; shown: boolean; first50?: boolean; /** this is Ralph: he approves routes here */ owner?: boolean; passkeys: number; likes?: number; followers?: number; follows?: number; notify?: boolean; /** the months they had the PCR of the month */ months?: string[] } | null;
  runs: (SavedRun & { brand?: string; likes?: number; likedBy?: string[] })[];
  /** where each own route stands with the Gallery */
  sent?: Record<string, "waiting" | "yes" | "no">;
  /** other runners' routes from the Gallery, to add a run of */
  runners?: { id: string; title: string; km: number }[];
  /** routes from their own drawings */
  routes: OwnRoute[];
  /** friends they set up who have not opened their link yet */
  friends: { id: string; name: string }[];
};
type Say = { ok: boolean; text: string } | null;

const LOST = "Couldn't connect. Try again?";

async function ask<T>(body: Record<string, unknown>): Promise<T> {
  const res = await fetch("/api/profile", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) }).catch(() => null);
  const reply = (await res?.json().catch(() => null)) as (T & { error?: string }) | null;
  if (!res?.ok || !reply) throw new Error(reply?.error ?? LOST);
  return reply;
}

/** what a passkey prompt that was closed or failed means to the person */
function passkeyError(e: unknown): string {
  const name = e instanceof Error ? e.name : "";
  if (name === "NotAllowedError" || name === "AbortError") return "That got closed or timed out. Try again?";
  if (name === "InvalidStateError") return "This device is already set up.";
  return e instanceof Error ? e.message : LOST;
}

const input = "mt-1 w-full max-w-sm rounded border border-pace-line bg-pace-white px-3 py-2 text-base";
const ghost = "pace-btn-ghost pace-btn-ghost--sm disabled:opacity-60";

/** `fold`: only the title until it is tapped; "open" starts open */
function Box({ title, fold, children }: { title: string; fold?: "open" | "closed"; children: ReactNode }) {
  if (fold)
    return (
      <details open={fold === "open"} className="group mt-4 rounded-xl border border-pace-line bg-pace-white px-4 shadow-sm sm:px-6">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <h2 className="font-pace-heading text-xl uppercase tracking-wide">{title}</h2>
          <span aria-hidden className="text-2xl leading-none text-pace-muted transition group-open:rotate-45">
            +
          </span>
        </summary>
        <div className="pb-5">{children}</div>
      </details>
    );
  return (
    <section className="mt-6 rounded-xl border border-pace-line bg-pace-white p-4 shadow-sm sm:p-6">
      <h2 className="font-pace-heading text-xl uppercase tracking-wide">{title}</h2>
      {children}
    </section>
  );
}

function PrivateLink({ link, forWhom }: { link: string; forWhom: string }) {
  const [copied, setCopied] = useState(false);
  return (
    <div className="mt-3 rounded border-l-2 border-pace-yellow bg-pace-warm px-3 py-3 text-sm">
      <p>
        <strong>{forWhom}</strong>{" "}Good for 7 days. Anyone with it can get in, so only send it to one person.
      </p>
      <p className="mt-2 select-all break-all font-mono text-xs">{link}</p>
      <button
        type="button"
        className={`${ghost} mt-3`}
        onClick={() => void navigator.clipboard?.writeText(link).then(() => setCopied(true), () => setCopied(false))}
      >
        {copied ? "Copied" : "Copy the link"}
      </button>
    </div>
  );
}

const GALLERY_WORDS = { waiting: "Waiting for our yes", yes: "In the Gallery", no: "Not picked for the Gallery. Still yours to run." };


export default function ProfilePanel({ routes }: { routes: { id: string; title: string; km: number }[] }) {
  const [me, setMe] = useState<Me | null>(null);
  const [say, setSay] = useState<Say>(null);
  const [busy, setBusy] = useState(false);
  const [lost, setLost] = useState(false);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState<{ job: string; index: number } | { drawn: LatLng[] } | null>(null);
  const [saveTitle, setSaveTitle] = useState("");
  const [sending, setSending] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [opening, setOpening] = useState<{ token: string; name: string; mine: boolean } | null>(null);
  const [myLink, setMyLink] = useState<string | null>(null);
  const [mailTo, setMailTo] = useState("");
  const [friend, setFriend] = useState("");
  const [friendLink, setFriendLink] = useState<{ name: string; link: string } | null>(null);
  const [routeId, setRouteId] = useState("");
  const [file, setFile] = useState<File | null>(null);
  /** sent here by a like or follow button */
  const [joining, setJoining] = useState(false);
  const [leaving, setLeaving] = useState<"sign-out" | "sign-out-everywhere" | "delete" | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/profile", { cache: "no-store" }).catch(() => null);
    const body = (await res?.json().catch(() => null)) as (Me & { error?: string }) | null;
    if (res?.ok && body) {
      setMe(body);
      setLost(false);
      return;
    }
    // never pretend nobody is signed in: making a profile then would shut them out of the one they have
    setLost(true);
    setSay({ ok: false, text: body?.error ?? LOST });
  }, []);

  useEffect(() => {
    void load();
    const read = () => {
      setJoining(window.location.hash === "#join");
      const drawn = window.location.hash.match(/^#save=([0-9a-f]{32})-(\d)$/);
      if (drawn) setSaving({ job: drawn[1], index: Number(drawn[2]) });
      if (window.location.hash === "#save=drawn") {
        const drawn = keptDrawn();
        setSaving(drawn && { drawn });
      }
      const token = window.location.hash.match(/^#open=([\w-]+)$/)?.[1];
      if (!token) return;
      // out of the address bar, so it is not in a screenshot or the history
      window.history.replaceState(null, "", window.location.pathname);
      ask<{ name: string; mine: boolean }>({ do: "link-look", link: token }).then(
        (r) => setOpening({ token, ...r }),
        (e: Error) => setSay({ ok: false, text: e.message }),
      );
    };
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, [load]);

  // coming from "Save for later" the browser kept the old page's scroll, past the line that says why they are here
  const who = !me ? "" : me.user ? "in" : "out";
  useEffect(() => {
    if (!saving || !who) return;
    const form = document.getElementById("save-title");
    if (form) form.scrollIntoView({ block: "center" });
    else window.scrollTo(0, 0);
  }, [saving, who]);

  // the page fills in after it opens, so the link from the Gallery finds its place then
  const signedIn = Boolean(me?.user);
  const owner = Boolean(me?.user?.owner);
  // Ralph's private link leaves its key in this browser; once he is signed in it ties his profile to it, for good and on every device
  useEffect(() => {
    if (!signedIn) return;
    let key: string | null = null;
    try {
      key = localStorage.getItem(APPROVE_KEY);
    } catch {
      return;
    }
    if (!key) return;
    void (async () => {
      const res = owner ? null : await fetch("/api/gallery", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` }, body: JSON.stringify({ do: "mine" }) }).catch(() => null);
      if (!owner && !res?.ok) return;
      localStorage.removeItem(APPROVE_KEY);
      if (!owner) await load();
    })();
  }, [signedIn, owner, load]);
  useEffect(() => {
    if (owner && window.location.hash === "#approve") document.getElementById("approve")?.scrollIntoView();
  }, [owner]);
  useEffect(() => {
    if (signedIn && window.location.hash === "#my-routes") document.getElementById("my-routes")?.scrollIntoView();
  }, [signedIn]);

  async function act(work: () => Promise<string | null>, words: (e: unknown) => string = (e) => (e instanceof Error ? e.message : LOST)) {
    setBusy(true);
    setSay(null);
    try {
      const text = await work();
      await load();
      if (text) setSay({ ok: true, text });
    } catch (e) {
      setSay({ ok: false, text: words(e) });
    } finally {
      setBusy(false);
    }
  }
  const submit = (work: () => Promise<string | null>) => (e: FormEvent) => {
    e.preventDefault();
    void act(work);
  };

  const addPasskey = () =>
    act(async () => {
      const { startRegistration } = await import("@simplewebauthn/browser");
      const optionsJSON = await ask<Parameters<typeof startRegistration>[0]["optionsJSON"]>({ do: "add-passkey-options" });
      await ask({ do: "add-passkey", reply: await startRegistration({ optionsJSON }) });
      return "Done. Next time, sign in with your face, finger or PIN.";
    }, passkeyError);

  const signIn = () =>
    act(async () => {
      const { startAuthentication } = await import("@simplewebauthn/browser");
      const optionsJSON = await ask<Parameters<typeof startAuthentication>[0]["optionsJSON"]>({ do: "sign-in-options" });
      await ask({ do: "sign-in", reply: await startAuthentication({ optionsJSON }) });
      return null;
    }, passkeyError);

  const leave = (how: "sign-out" | "sign-out-everywhere" | "delete") =>
    act(async () => {
      await ask({ do: how });
      setMyLink(null);
      setFriendLink(null);
      setLeaving(null);
      return how === "delete"
        ? "All gone."
        : how === "sign-out"
          ? "You're signed out."
          : "Everything else is signed out, and your old private link is dead.";
    });

  const addRun = async () => {
    if (!routeId) throw new Error("Which route did you run?");
    if (!file) throw new Error("Choose your run file first.");
    const r = await ask<AddRunResult>({ do: "add-run", routeId, points: packRun(await readRunFile(file)) });
    if (r.status === "failed") throw new Error(r.check.problems.map((p) => runProblemText(p, r.check)).join(" "));
    if (r.status === "run-used") throw new Error("Someone already used this run. Send in your own!");
    if (r.status === "full") throw new Error("Your profile is full.");
    setFile(null);
    return r.status === "already" ? "You already have this one." : "You ran it! New PCR.";
  };

  const status = (
    <div role="status" aria-live="polite">
      {say ? <p className={`mt-4 rounded-xl border-2 bg-pace-white p-4 text-sm ${say.ok ? "border-green-600" : "border-red-600"}`}>{say.text}</p> : null}
    </div>
  );
  const heading = "font-pace-heading text-3xl uppercase tracking-wide text-pace-blue sm:text-4xl break-words";

  if (!me)
    return lost ? (
      <>
        <h1 className={heading}>My profile</h1>
        {status}
        <button
          type="button"
          className={`${ghost} mt-4`}
          onClick={() => {
            setSay(null);
            setLost(false);
            void load();
          }}
        >
          Try again
        </button>
      </>
    ) : (
      <p className="text-sm text-pace-muted">Loading your profile...</p>
    );

  const risky = me.user && !me.user.passkeys && opening && !opening.mine;

  const openBox = opening ? (
    <Box title={`Open ${opening.name}'s profile?`}>
      <p className="mt-2 text-sm">
        {opening.mine
          ? "That's you. You're already in."
          : me.user
            ? `You're ${me.user.name} right now. Opening this signs you out.`
            : "This is your private link. It signs you in here."}
      </p>
      {risky ? (
        <p className="mt-3 rounded border-l-2 border-red-600 bg-pace-warm px-3 py-2 text-sm">
          <strong>You could lose your own profile.</strong>{" "}It has no Face ID, fingerprint or PIN yet. Press No thanks and add one first.
        </p>
      ) : null}
      <div className="mt-4 flex flex-wrap gap-3">
        <button
          type="button"
          disabled={busy}
          className={risky ? ghost : "pace-btn-primary px-6 py-3 text-sm disabled:opacity-60"}
          onClick={() =>
            void act(async () => {
              await ask({ do: "link-open", link: opening.token });
              setOpening(null);
              setMyLink(null);
              setFriendLink(null);
              return "You're in! Add Face ID, a fingerprint or a PIN below so you don't get locked out.";
            })
          }
        >
          {risky ? "Open it anyway" : "Open it"}
        </button>
        <button type="button" className={ghost} onClick={() => setOpening(null)}>
          No thanks
        </button>
      </div>
    </Box>
  ) : null;

  if (!me.user)
    return (
      <>
        <h1 className={heading}>My profile</h1>
        <p className="mt-3 text-sm leading-relaxed">All your PCRs (PaceCasso routes you ran) in one place. No password.</p>
        {status}
        {openBox}
        {joining ? <p className="mt-4 text-sm font-semibold">Make a free profile to like runs and follow runners. A name is all it takes.</p> : null}
        {saving ? <p className="mt-4 text-sm font-semibold">Make a profile or sign in to save your route. A name is all it takes.</p> : null}
        <Box title="Make a profile">
          <ProfileForm
            start={{ name: "", email: "", city: "", zip: "" }}
            startPhoto={null}
            busy={busy}
            button="Make my profile"
            nameOnly={Boolean(saving || joining)}
            mail={Boolean(me.mail)}
            onSave={(d: Details) =>
              void act(async () => {
                const { photo, ...rest } = d;
                await ask({ do: "create", ...rest });
                if (photo) await ask({ do: "update", ...d });
                return "You're in! Add Face ID, a fingerprint or a PIN below so you don't get locked out.";
              })
            }
          />
        </Box>
        <Box title="I already have one">
          <p className="mt-2 text-sm">Use your face, finger or PIN. Got a private link? Open that.</p>
          <button type="button" disabled={busy} className={`${ghost} mt-3`} onClick={() => void signIn()}>
            Sign in
          </button>
          {me.mail ? (
            <form
              className="mt-5 border-t border-pace-line pt-4"
              onSubmit={submit(async () => {
                await ask({ do: "mail-link", email: mailTo });
                setMailTo("");
                return "If we know that address, a link is on its way. It lasts an hour. Check spam too.";
              })}
            >
              <label htmlFor="mail-link" className="block text-sm">
                New phone? Get a link by email, if you gave us your address.
              </label>
              <div className="mt-2 flex flex-wrap items-center gap-3">
                <input
                  id="mail-link"
                  type="email"
                  required
                  maxLength={254}
                  autoComplete="email"
                  placeholder="you@example.com"
                  value={mailTo}
                  onChange={(e) => setMailTo(e.target.value)}
                  className="w-full max-w-xs rounded border border-pace-line bg-pace-white px-3 py-2 text-base"
                />
                <button type="submit" disabled={busy} className={ghost}>
                  Email me a link
                </button>
              </div>
            </form>
          ) : null}
        </Box>
      </>
    );

  const { user, runs, routes: mine, friends, sent = {}, runners = [] } = me;
  const rewards = runs.filter((r) => r.reward).length;
  const meters = runs.reduce((sum, r) => sum + r.runM, 0);
  const stats = [
    [String(runs.length), runs.length === 1 ? "PCR" : "PCRs"],
    [(meters / 1000).toFixed(1), "km"],
    [(meters / 1609.344).toFixed(1), "miles"],
    [String(rewards), rewards === 1 ? "reward" : "rewards"],
    [String(user.followers ?? 0), user.followers === 1 ? "follower" : "followers"],
  ];
  const page = user.slug ? `${window.location.origin}/pcr/${user.slug}` : "";
  const share = async () => {
    // a phone opens its share sheet; anything else gets the link copied
    if (navigator.share) {
      await navigator.share({ title: `${user.name}'s PCRs on PaceCasso`, url: page }).catch(() => undefined);
      return;
    }
    await navigator.clipboard?.writeText(page).then(() => setCopied(true), () => setCopied(false));
  };
  return (
    <>
      <div className="flex items-center gap-4">
        <Avatar photo={user.photo} name={user.name} className="h-20 w-20 text-4xl sm:h-24 sm:w-24" />
        <div className="min-w-0">
          <h1 className={heading}>{user.name}</h1>
          {user.city ? <p className="text-sm text-pace-muted">{user.city}</p> : null}
          {user.zip ? <p className="text-sm text-pace-muted">Zip code {user.zip} (only you see this)</p> : null}
          {editing || user.zip ? null : (
            <button
              type="button"
              className="mr-4 mt-1 text-sm font-semibold text-pace-blue underline underline-offset-2"
              onClick={() => {
                setEditing(true);
                window.setTimeout(() => document.getElementById("profile-zip")?.focus(), 50);
              }}
            >
              Add your zip code
            </button>
          )}
          {editing ? null : (
            <button type="button" className="mt-1 text-sm text-pace-blue underline underline-offset-2" onClick={() => setEditing(true)}>
              Edit my profile
            </button>
          )}
        </div>
      </div>
      {/* right under the name: below the rest of the page nobody saw it open (Ralph, Dec 29) */}
      {editing ? (
        <Box title="Edit my profile">
          <ProfileForm
            start={{ name: user.name, email: user.email ?? "", city: user.city ?? "", zip: user.zip ?? "", notify: user.email ? Boolean(user.notify) : undefined }}
            startPhoto={user.photo}
            mail={Boolean(me.mail)}
            busy={busy}
            button="Save"
            onCancel={() => setEditing(false)}
            onSave={(d) =>
              void act(async () => {
                await ask({ do: "update", ...d });
                setEditing(false);
                return "Saved.";
              })
            }
          />
        </Box>
      ) : null}
      <dl className="mt-5 flex flex-wrap gap-x-8 gap-y-3">
        {stats.map(([n, label]) => (
          <div key={label} className="flex flex-col-reverse">
            <dt className="text-xs text-pace-muted">{label}</dt>
            <dd className="font-bebas text-3xl leading-none">{n}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-4 text-sm">
        <Link href="/community?feed=following" className="font-semibold text-pace-blue underline underline-offset-2">
          {user.follows ? `See what the ${user.follows === 1 ? "runner" : `${user.follows} runners`} you follow ran` : "Find runners to follow"}
        </Link>
      </p>
      {me.mail && !user.notify && !editing ? (
        <p className="mt-2 text-sm">
          <button
            type="button"
            disabled={busy}
            className="font-semibold text-pace-blue underline underline-offset-2"
            onClick={() => {
              if (user.email)
                return void act(async () => {
                  await ask({ do: "notify", on: true });
                  return "Done. We'll email you when someone likes your run or runs your route, once a day at most.";
                });
              setEditing(true);
              window.setTimeout(() => document.getElementById("profile-email")?.focus(), 50);
            }}
          >
            Email me when someone likes my run
          </button>
        </p>
      ) : null}
      {status}
      {openBox}

      {user.owner ? (
        <div id="approve" className="scroll-mt-6 lg:scroll-mt-40">
          <Box title="To approve">
            <ApprovePanel />
          </Box>
        </div>
      ) : null}

      {saving ? (
        <Box title="Save this route">
          <p className="mt-2 text-sm">Save it now, run it later.</p>
          <form
            className="mt-3"
            onSubmit={submit(async () => {
              // their own version of it, when they changed it on the drawing page
              if ("drawn" in saving) {
                await ask({ do: "save-drawn", title: saveTitle, points: saving.drawn });
                forgetDrawn();
              } else await ask({ do: "save-route", ...saving, title: saveTitle, points: editedPoints(`${saving.job}-${saving.index}`) ?? undefined });
              setSaving(null);
              setSaveTitle("");
              window.history.replaceState(null, "", window.location.pathname);
              return "Saved. It's under My routes, ready when you are.";
            })}
          >
            <label htmlFor="save-title" className="block text-xs font-semibold">
              What&apos;s it called?
            </label>
            <input id="save-title" required maxLength={40} autoComplete="off" placeholder="My first masterpiece" value={saveTitle} onChange={(e) => setSaveTitle(e.target.value)} className={input} />
            <div className="mt-3 flex gap-3">
              <button type="submit" disabled={busy} className="pace-btn-primary px-6 py-3 text-sm disabled:opacity-60">
                Save it
              </button>
              <button type="button" className={ghost} onClick={() => (setSaving(null), window.history.replaceState(null, "", window.location.pathname))}>
                Cancel
              </button>
            </div>
          </form>
        </Box>
      ) : null}

      <Box title="My badges">
        <MyBadges runs={runs} art={Object.values(sent).filter((s) => s === "yes").length} likes={user.likes} first50={user.first50} months={user.months} month={me.month ?? FIRST_MONTH} />
      </Box>

      <Box title="My PCRs">
        <p className="mt-1 text-xs text-pace-muted">PCR = a PaceCasso route you ran.</p>
        {runs.length ? (
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
            {runs.map((r) => (
              <PcrCard key={r.key} run={{ ...r, sponsor: r.reward?.sponsor }} extra={r.seconds ? runClock(r.seconds) : undefined} dim={user.shown && r.hidden}>
                {r.reward ? (
                  <span className="mt-1 text-xs">
                    {r.reward.practice ? "Practice code" : "Code"}: <span className="block select-all whitespace-nowrap font-mono font-bold">{r.reward.code}</span>
                  </span>
                ) : null}
                {r.likes ? (
                  <span className="mt-1 break-words text-xs">
                    <span aria-hidden className="text-red-600">♥</span> {r.likes} {r.likes === 1 ? "like" : "likes"}
                    {r.likedBy?.length ? `: ${r.likedBy.slice(0, 3).join(", ")}${r.likes > Math.min(3, r.likedBy.length) ? ` and ${r.likes - Math.min(3, r.likedBy.length)} more` : ""}` : ""}
                  </span>
                ) : null}
                <SharePcr run={r} />
                {user.shown ? (
                  <button
                    type="button"
                    disabled={busy}
                    className="mt-2 self-start text-left text-xs text-pace-blue underline underline-offset-2"
                    onClick={() =>
                      void act(async () => {
                        await ask({ do: "hide-run", key: r.key, hidden: !r.hidden });
                        return null;
                      })
                    }
                  >
                    {r.hidden ? "Hidden. Show it" : "Hide from my public page"}
                  </button>
                ) : null}
              </PcrCard>
            ))}
          </ul>
        ) : (
          <p className="mt-2 text-sm">
            Nothing here yet. Pick a{" "}
            <Link href="/rewards" className="text-pace-blue underline underline-offset-2">
              brand&apos;s logo
            </Link>
            , a route from the{" "}
            <Link href="/gallery" className="text-pace-blue underline underline-offset-2">
              gallery
            </Link>
            , or{" "}
            <Link href="/create" className="text-pace-blue underline underline-offset-2">
              create your own
            </Link>
            .
          </p>
        )}
      </Box>

      <Box title="Share my PCRs" fold="closed">
        {user.shown ? (
          <>
            <p className="mt-2 text-sm">
              <strong>You&apos;re public.</strong>{" "}Anyone can see your picture, name, city, PCRs (dates and distances) and the routes you made
              {runs.length ? ", here and on Community" : ". You show up on Community after your first PCR"}. Your email and codes stay private.
            </p>
            <p className="mt-2 break-all text-sm">
              <Link href={`/pcr/${user.slug}`} className="text-pace-blue underline underline-offset-2">
                {page.replace(/^https?:\/\//, "")}
              </Link>
            </p>
          </>
        ) : (
          <p className="mt-2 text-sm">
            <strong>Only you can see these.</strong>{" "}Go public to get a page to share, also listed on Community. It shows your picture, name,
            city, PCRs (dates and distances) and the routes you made. Never your email or codes.
          </p>
        )}
        <div className="mt-3 flex flex-wrap gap-3">
          {user.shown ? (
            <button type="button" className="pace-btn-primary px-6 py-3 text-sm" onClick={() => void share()}>
              {copied ? "Link copied" : "Share my page"}
            </button>
          ) : null}
          <button
            type="button"
            disabled={busy}
            className={user.shown ? ghost : "pace-btn-primary px-6 py-3 text-sm disabled:opacity-60"}
            onClick={() =>
              void act(async () => {
                setCopied(false);
                await ask({ do: "show", shown: !user.shown });
                return null;
              })
            }
          >
            {user.shown ? "Make it private" : "Make my PCRs public"}
          </button>
        </div>
      </Box>

      <div id="my-routes" className="scroll-mt-6" />
      {mine.length ? (
        <Box title="My routes">
          <p className="mt-2 text-sm">
            Routes you made. Run one, or submit it to the Gallery for everyone to run. We check each one first, and your name goes with it.
          </p>
          <ul className="mt-3 divide-y divide-pace-line">
            {mine.map((r) => (
              <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 py-4 text-sm">
                <span className="flex min-w-0 items-center gap-3">
                  <span className={`block h-24 w-24 shrink-0 overflow-hidden rounded-lg border border-pace-line ${user.shown && r.hidden ? "opacity-40" : ""}`}>
                    <RouteMap line={r.points} />
                  </span>
                  <span className="min-w-0">
                    <strong className="block break-words">{r.title}</strong>
                    <span className="block text-pace-muted">{formatDistance(r.km, "mi")}</span>
                    {sent[r.id] ? <span className="mt-1 block text-xs font-semibold text-pace-blue">{GALLERY_WORDS[sent[r.id]]}</span> : null}
                  </span>
                </span>
                <span className="flex flex-wrap items-center gap-x-4 gap-y-2">
                  {sent[r.id] ? null : (
                    <button
                      type="button"
                      disabled={busy}
                      className={ghost}
                      onClick={() =>
                        void act(async () => {
                          await ask({ do: "send-route", id: r.id });
                          return "Submitted! We look at every route before it goes in.";
                        })
                      }
                    >
                      Submit to the Gallery
                    </button>
                  )}
                  <button type="button" className={ghost} aria-expanded={sending === r.id} onClick={() => setSending(sending === r.id ? null : r.id)}>
                    Send to my watch or app
                  </button>
                  <ShareRun title={r.title} km={r.km} points={r.points} className="underline underline-offset-2" />
                  {sent[r.id] === "waiting" || sent[r.id] === "yes" ? (
                    <button
                      type="button"
                      disabled={busy}
                      className="underline underline-offset-2"
                      onClick={() =>
                        void act(async () => {
                          await ask({ do: "unsend-route", id: r.id });
                          return sent[r.id] === "yes" ? "It's out of the Gallery." : "Taken back.";
                        })
                      }
                    >
                      {sent[r.id] === "yes" ? "Take out of the Gallery" : "Take it back"}
                    </button>
                  ) : null}
                  {user.shown ? (
                    <button
                      type="button"
                      disabled={busy}
                      className="underline underline-offset-2"
                      onClick={() =>
                        void act(async () => {
                          await ask({ do: "hide-route", id: r.id, hidden: !r.hidden });
                          return null;
                        })
                      }
                    >
                      {r.hidden ? "Hidden. Show it" : "Hide from my public page"}
                    </button>
                  ) : null}
                  <button
                    type="button"
                    disabled={busy}
                    aria-label={`Remove ${r.title}`}
                    className="underline underline-offset-2"
                    onClick={() =>
                      void act(async () => {
                        await ask({ do: "remove-route", id: r.id });
                        return "Removed. Your PCRs are still here.";
                      })
                    }
                  >
                    Remove
                  </button>
                </span>
                {sending === r.id ? (
                  <div className="w-full">
                    <SendRoute line={r.points} file={(kind, streets) => routeFile(r.points, r.title, r.km, kind, undefined, undefined, streets)} link="/profile" />
                  </div>
                ) : null}
              </li>
            ))}
          </ul>
        </Box>
      ) : (
        <Box title="My routes">
          <p className="mt-2 text-sm">
            None yet.{" "}
            <Link href="/create" className="text-pace-blue underline underline-offset-2">
              Make one
            </Link>{" "}
            and save it here. Then you can run it or submit it to the Gallery.
          </p>
        </Box>
      )}

      <Box title="Add a PCR" fold="closed">
        <p className="mt-2 text-sm">Ran one? Add it here. Want the reward too? Use the Rewards page instead.</p>
        <form className="mt-3 space-y-3" onSubmit={submit(addRun)}>
          <div>
            <label htmlFor="profile-route" className="block text-xs font-semibold">
              Which route?
            </label>
            <select id="profile-route" value={routeId} onChange={(e) => setRouteId(e.target.value)} className={input}>
              <option value="">Pick one</option>
              {[
                { label: "My own drawings", list: mine },
                { label: "Logos and gallery", list: routes },
                { label: "From runners", list: runners },
              ].map(({ label, list }) =>
                list.length ? (
                  <optgroup key={label} label={label}>
                    {list.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.title}, {formatDistance(r.km, "mi")}
                      </option>
                    ))}
                  </optgroup>
                ) : null,
              )}
            </select>
          </div>
          <div>
            <label htmlFor="profile-file" className={`${ghost} inline-block cursor-pointer`}>
              {file ? "Choose another file" : "Choose your run"}
            </label>
            {/* no accept list: phones grey out .gpx files they do not know */}
            <input
              id="profile-file"
              type="file"
              className="sr-only"
              onChange={(e) => {
                setFile(e.target.files?.[0] ?? null);
                e.target.value = "";
              }}
            />
            {file ? <span className="ml-3 break-all text-xs text-pace-muted">{file.name}</span> : null}
          </div>
          <button type="submit" disabled={busy} className="pace-btn-primary px-6 py-3 text-sm disabled:opacity-60">
            {busy ? "One moment..." : "Check my run"}
          </button>
        </form>
      </Box>

      <Box title="Getting back in" fold={user.passkeys ? "closed" : "open"}>
        <p className="mt-2 text-sm">
          {user.passkeys
            ? "You're set. Sign in with your face, finger or PIN."
            : "Only this browser knows you. Add your face, finger or PIN so you don't lose your profile."}
        </p>
        <div className="mt-3 flex flex-wrap gap-3">
          <button type="button" disabled={busy} className={ghost} onClick={() => void addPasskey()}>
            {user.passkeys ? "Add this device too" : "Add Face ID, fingerprint or PIN"}
          </button>
          <button
            type="button"
            disabled={busy}
            className={ghost}
            onClick={() =>
              void act(async () => {
                setMyLink((await ask<{ link: string }>({ do: "make-link" })).link);
                return null;
              })
            }
          >
            Open it on another device
          </button>
        </div>
        {myLink ? <PrivateLink link={myLink} forWhom="Open this on your other phone or computer." /> : null}
      </Box>

      <Box title="Set up a friend" fold="closed">
        <p className="mt-2 text-sm">Make them a profile and send the link.</p>
        <form
          className="mt-3"
          onSubmit={submit(async () => {
            setFriendLink(await ask<{ name: string; link: string }>({ do: "create-friend", name: friend }));
            setFriend("");
            return null;
          })}
        >
          <label htmlFor="friend-name" className="block text-xs font-semibold">
            Their name
          </label>
          <input id="friend-name" required maxLength={40} autoComplete="off" value={friend} onChange={(e) => setFriend(e.target.value)} className={input} />
          <div className="mt-3">
            <button type="submit" disabled={busy} className={ghost}>
              Make their profile
            </button>
          </div>
        </form>
        {friendLink ? (
          <PrivateLink key={friendLink.link} link={friendLink.link} forWhom={`${friendLink.name} is in! Here's their private link. We only show it once.`} />
        ) : null}
        {friends.length ? (
          <div className="mt-4 border-t border-pace-line pt-3 text-sm">
            <p>Still waiting on:</p>
            <ul className="mt-2 space-y-2">
              {friends.map((f) => (
                <li key={f.id} className="flex flex-wrap items-center gap-3">
                  <strong className="break-words">{f.name}</strong>
                  <button
                    type="button"
                    disabled={busy}
                    className="text-pace-blue underline underline-offset-2"
                    onClick={() =>
                      void act(async () => {
                        setFriendLink(await ask<{ name: string; link: string }>({ do: "friend-link", id: f.id }));
                        return null;
                      })
                    }
                  >
                    New link
                  </button>
                </li>
              ))}
            </ul>
          </div>
        ) : null}
      </Box>

      <div className="mt-8 text-sm">
        {leaving ? (
          <div className="rounded-xl border-2 border-red-600 bg-pace-white p-4">
            <p>
              {leaving === "delete"
                ? "Delete everything, for good? Profile, PCRs, codes, the lot."
                : leaving === "sign-out-everywhere"
                  ? "Sign out everywhere but here?"
                  : user.passkeys
                  ? "Sign out on this device?"
                  : "Careful: with no Face ID, fingerprint, PIN or private link, you can't get this profile back. Sign out anyway?"}
            </p>
            <div className="mt-3 flex gap-3">
              <button type="button" disabled={busy} className={ghost} onClick={() => void leave(leaving)}>
                {leaving === "delete" ? "Yes, delete it" : "Yes, sign out"}
              </button>
              <button type="button" autoFocus className={ghost} onClick={() => setLeaving(null)}>
                Cancel
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-wrap gap-x-6 gap-y-3">
            <button type="button" className="underline underline-offset-2" onClick={() => setLeaving("sign-out")}>
              Sign out
            </button>
            <button type="button" className="underline underline-offset-2" onClick={() => setLeaving("sign-out-everywhere")}>
              Sign out my other devices
            </button>
            <button type="button" className="text-red-700 underline underline-offset-2" onClick={() => setLeaving("delete")}>
              Delete my profile
            </button>
          </div>
        )}
      </div>
    </>
  );
}
