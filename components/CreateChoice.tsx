"use client";

import { ImageIcon, PencilLine, Type } from "lucide-react";
import Link from "next/link";
import { useEffect, useState, type ReactNode } from "react";
import { CITIES, CITY_IDS, type CityId } from "../lib/cities";
import { isPickedShape, loadCreateDraft, unfinishedIn, type CreateDraftV1 } from "../lib/createDraftStorage";
import { loadPickedCity, savePickedCity } from "../lib/pickedCity";

const CARD =
  "pace-card-editorial group flex flex-row items-center gap-4 p-5 text-left shadow-sm transition sm:flex-col sm:p-8 sm:text-center";
const LINK_CARD = `${CARD} hover:border-pace-yellow hover:shadow-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-pace-yellow focus-visible:ring-offset-2 active:scale-[0.99]`;
const ICON =
  "flex h-14 w-14 shrink-0 items-center justify-center rounded-full border-2 border-pace-yellow bg-pace-yellow/20 text-pace-ink transition group-hover:bg-pace-yellow/40";

/** href null: not in this city yet */
function Choice({ href, icon, title, body }: { href: string | null; icon: ReactNode; title: string; body: string }) {
  const inside = (
    <>
      <span className={ICON}>{icon}</span>
      <span>
        <span className="block font-pace-heading text-2xl uppercase tracking-wide">{title}</span>
        <span className="mt-1 block text-sm text-pace-muted">{body}</span>
      </span>
    </>
  );
  return href ? (
    <Link href={href} className={LINK_CARD}>
      {inside}
    </Link>
  ) : (
    <div className={`${CARD} opacity-60`}>{inside}</div>
  );
}

/** The city first, then the three ways to make a run in it (Ralph, Dec 29). `uploads`: the cities the drawing helper has now. */
export default function CreateChoice({ uploads }: { uploads: CityId[] }) {
  const [city, setCity] = useState<CityId>("nyc");
  // DRAW reopens whatever was left there; only "Start over" clears it
  const [draft, setDraft] = useState<CreateDraftV1 | null>(null);
  useEffect(() => {
    setCity(loadPickedCity() ?? "nyc");
    setDraft(loadCreateDraft());
  }, []);

  const can = uploads.includes(city);
  const notYet = `Not in ${CITIES[city].short} yet.`;

  return (
    <div className="mx-auto max-w-4xl">
      <h1 className="text-center font-pace-heading text-3xl uppercase tracking-wide text-pace-blue sm:text-4xl">
        Create your run
      </h1>
      <div className="mt-6 flex flex-col items-center gap-2">
        <label htmlFor="create-city" className="text-base font-semibold">
          Where are you running?
        </label>
        <select
          id="create-city"
          value={city}
          onChange={(e) => {
            const next = e.target.value as CityId;
            setCity(next);
            savePickedCity(next);
          }}
          className="min-h-12 w-full max-w-xs rounded-lg border-2 border-pace-yellow bg-pace-white px-3 py-2 text-lg font-semibold text-pace-ink"
        >
          {CITY_IDS.map((c) => (
            <option key={c} value={c}>
              {CITIES[c].name}
            </option>
          ))}
        </select>
      </div>
      <p className="mt-8 text-center text-base font-semibold">What do you want to run?</p>
      <div className="mt-3 grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Choice
          href={can ? `/draw?city=${city}` : null}
          icon={<ImageIcon className="h-6 w-6" aria-hidden />}
          title="Upload"
          body={can ? "A logo or any picture. We put it on real streets." : notYet}
        />
        <Choice
          href={`/create/draw?draw=1&city=${city}`}
          icon={<PencilLine className="h-6 w-6" aria-hidden />}
          title="Draw"
          body={unfinishedIn(draft, city) ? "Your last drawing is right where you left it." : "Draw your own route on the map."}
        />
        <Choice
          href={can ? `/draw?words=1&city=${city}` : null}
          icon={<Type className="h-6 w-6" aria-hidden />}
          title="Text"
          body={can ? "A name or a few words, up to 12 letters." : notYet}
        />
      </div>
      <p className="mt-6 text-center text-sm">
        {isPickedShape(draft) ? (
          <Link href="/create/draw" className="pace-tap font-semibold text-pace-blue underline underline-offset-2">
            Back to the shape you picked →
          </Link>
        ) : (
          <Link href={`/create/draw?shapes=1&city=${city}`} className="pace-tap font-semibold text-pace-blue underline underline-offset-2">
            Or start from a ready-made shape
          </Link>
        )}
      </p>
    </div>
  );
}
