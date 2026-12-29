"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { CITIES, type CityId } from "../lib/cities";

/**
 * The city at the top of Create and the Gallery. Once we know it, one line with
 * "Change city"; the big menu only until then (Ralph, Dec 29: "seems
 * unnecessary to have to always pick it").
 */
export default function CityPicker({ id, city, cities, known, all, hint, className = "", onPick }: { id: string; city: CityId | null; cities: CityId[]; /** set before this page opened */ known: boolean; /** offer "All cities" */ all?: boolean; /** signed in, with no city on their profile */ hint?: boolean; className?: string; onPick: (city: CityId | null) => void }) {
  const [changing, setChanging] = useState(false);
  const menu = useRef<HTMLSelectElement>(null);
  useEffect(() => {
    if (changing) menu.current?.focus();
  }, [changing]);

  if (known && city && !changing)
    return (
      <p className={`flex flex-wrap items-center gap-x-3 text-lg ${className}`}>
        <span>
          Running in <strong className="font-semibold">{CITIES[city].name}</strong>
        </span>
        <button type="button" onClick={() => setChanging(true)} className="pace-tap text-sm font-semibold text-pace-blue underline underline-offset-2">
          Change city
        </button>
      </p>
    );
  return (
    <div className={`flex flex-col gap-2 ${className}`}>
      <label htmlFor={id} className="text-base font-semibold">
        Where are you running?
      </label>
      <select
        ref={menu}
        id={id}
        value={city ?? ""}
        onChange={(e) => onPick((e.target.value || null) as CityId | null)}
        className="min-h-12 w-full max-w-xs rounded-lg border-2 border-pace-yellow bg-pace-white px-3 py-2 text-lg font-semibold text-pace-ink"
      >
        {all ? <option value="">All cities</option> : null}
        {cities.map((c) => (
          <option key={c} value={c}>
            {CITIES[c].name}
          </option>
        ))}
      </select>
      {hint ? (
        <Link href="/profile" className="pace-tap text-sm text-pace-blue underline underline-offset-2">
          Set your city once, in your profile
        </Link>
      ) : null}
    </div>
  );
}
