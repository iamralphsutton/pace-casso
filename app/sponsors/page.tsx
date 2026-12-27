import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import MarketingNav from "../../components/MarketingNav";
import SiteFooter from "../../components/SiteFooter";
import { getRun } from "../../lib/allRuns";
import { formatDistance } from "../../lib/distance";
import { REWARD_CAMPAIGNS } from "../../lib/rewardCampaigns";

export const metadata: Metadata = {
  title: "Sponsors",
  description: "Get people running your logo through the streets of New York.",
};

const MAIL = `mailto:hello@pacecasso.com?subject=${encodeURIComponent("Run our logo")}`;
const H2 = "font-pace-heading text-xl uppercase tracking-wide sm:text-2xl";

const STEPS = [
  ["We map it", "Your logo becomes a real route on New York streets."],
  ["They run it", "Runners load it on a phone or watch and go."],
  ["You reward it", "They send in the run, we check it, they get your code."],
] as const;

const PERKS = [
  ["Miles, not clicks", "Someone spends an hour with your logo. Sweating."],
  ["A run worth posting", "Finishers can share a picture of your logo on the map."],
  ["Runs get checked", "Right streets, right order, running pace. One code per email."],
  ["You pick the reward", "A discount, a free month, free fries. Your call."],
] as const;

function Shot({ src, alt, label, note }: { src: string; alt: string; label: string; note?: string }) {
  return (
    <figure className="overflow-hidden rounded-xl border border-pace-line bg-pace-white shadow-sm">
      <div className="relative aspect-square w-full bg-white">
        <Image src={src} alt={alt} fill sizes="(min-width: 640px) 33vw, 100vw" className="object-contain" />
      </div>
      <figcaption className="border-t border-pace-line p-3">
        <span className="block font-bebas text-lg tracking-[0.08em]">{label}</span>
        {note ? <span className="text-xs text-pace-muted">{note}</span> : null}
      </figcaption>
    </figure>
  );
}

/** For brands (Ralph, Dec 27). Gas Digital is the example; add his real run here once he has one. */
export default function SponsorsPage() {
  const gas = REWARD_CAMPAIGNS.find((c) => c.id === "gas-digital")!;
  const full = getRun("draw-gas-digital")!;
  const short = getRun("draw-gas-manhattan")!;
  return (
    <>
      <MarketingNav />
      <main className="min-h-[70dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-10 font-dm text-pace-ink">
        <div className="mx-auto max-w-4xl">
          <h1 className="font-pace-heading text-3xl uppercase tracking-wide text-pace-blue sm:text-5xl">Get your logo run</h1>
          <p className="mt-3 max-w-xl text-base leading-relaxed">
            We turn your logo into a running route. People run it. You reward them.
          </p>
          <a href={MAIL} className="pace-btn-primary mt-6 inline-block px-8">
            Send us your logo
          </a>

          <h2 className={`${H2} mt-12`}>Here&apos;s one: {gas.sponsor}</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            <Shot src="/sponsors/gas-digital.png" alt={`The ${gas.sponsor} logo: a gas pump and a person in headphones`} label="The logo" />
            <Shot
              src={`/curated/${full.id}.png`}
              alt={`The ${gas.sponsor} logo as a route on the Manhattan street map`}
              label="The big run"
              note={`${full.area} · ${formatDistance(full.distanceKm, "km")}`}
            />
            <Shot
              src={`/curated/${short.id}.png`}
              alt="The letters GAS as a route on the Manhattan street map"
              label="The quick one"
              note={`${short.area} · ${formatDistance(short.distanceKm, "km")}`}
            />
          </div>
          <p className="mt-4 rounded border-l-2 border-pace-yellow bg-pace-white px-3 py-2 text-sm">
            <strong>The reward:</strong> {gas.reward}.{gas.live ? "" : " Still testing, so it's practice codes for now."}{" "}
            <Link href="/rewards" className="text-pace-blue underline underline-offset-2">
              See how it works for runners
            </Link>
          </p>

          <h2 className={`${H2} mt-12`}>How it works</h2>
          <ol className="mt-4 grid gap-4 sm:grid-cols-3">
            {STEPS.map(([title, body], i) => (
              <li key={title} className="rounded-xl border border-pace-line bg-pace-white p-4">
                <span className="font-pace-heading text-2xl text-pace-yellow">{i + 1}</span>
                <h3 className="font-bebas text-lg tracking-[0.08em]">{title}</h3>
                <p className="mt-1 text-sm text-pace-muted">{body}</p>
              </li>
            ))}
          </ol>

          <h2 className={`${H2} mt-12`}>What you get</h2>
          <ul className="mt-4 grid gap-x-8 gap-y-4 sm:grid-cols-2">
            {PERKS.map(([title, body]) => (
              <li key={title} className="border-l-2 border-pace-yellow pl-4">
                <h3 className="font-semibold">{title}</h3>
                <p className="text-sm text-pace-muted">{body}</p>
              </li>
            ))}
          </ul>

          <div className="mt-12 border-t border-pace-line pt-10 text-center">
            <h2 className={H2}>Want to see yours?</h2>
            <p className="mt-2 text-sm text-pace-muted">Send your logo. We&apos;ll show you the run. New York City for now.</p>
            <a href={MAIL} className="pace-btn-primary mt-5 inline-block px-8">
              Send us your logo
            </a>
            <p className="mt-3 text-sm text-pace-muted">hello@pacecasso.com</p>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
