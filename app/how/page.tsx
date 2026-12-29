import Link from "next/link";
import MarketingNav from "../../components/MarketingNav";
import SiteFooter from "../../components/SiteFooter";

const H2 = "mt-7 font-pace-heading text-xl uppercase tracking-wide text-pace-blue sm:text-2xl";

export default function HowPage() {
  return (
    <>
      <MarketingNav />
      <main className="min-h-[70dvh] bg-pace-white px-[clamp(1rem,4vw,2.5rem)] py-6 font-dm sm:py-10 text-pace-ink">
        <div className="mx-auto max-w-3xl">
          <h1 className="font-pace-heading mt-2 text-3xl uppercase leading-[1.05] tracking-tight text-pace-ink sm:text-4xl md:text-5xl">
            Design. <span className="text-pace-yellow">Run.</span>{" "}
            <span
              className="text-transparent"
              style={{ WebkitTextStroke: "2px var(--pace-ink)" }}
            >
              Repeat.
            </span>
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-pace-muted">
            Pick a route. Run it. Get credit.
          </p>

          <h2 className={H2}>1. Pick your route</h2>
          <ul className="mt-3 grid gap-3 sm:grid-cols-3">
            <Choice href="/rewards" title="Run for a reward" link="See the logos">
              Run the logo, get the reward.
            </Choice>
            <Choice href="/gallery" title="Run a picture" link="Open the gallery">
              Rabbit, anchor, smiley. Ready to go.
            </Choice>
            <Choice href="/create" title="Run your own" link="Create">
              Upload a picture, draw it yourself, or type some words.
            </Choice>
          </ul>

          <h2 className={H2}>Uploading a picture?</h2>
          <ol className="mt-3 flex flex-col gap-3">
            <StepCard
              num="A"
              title="Upload your picture"
              body="Bold and simple works best."
            />
            <StepCard
              num="B"
              title="Check the line drawing"
              body="Every line becomes streets. Erase or add whatever you like."
            />
            <StepCard
              num="C"
              title="Choose a version"
              body="You get up to five. The star is the closest match. Save the one you like to your profile."
            />
          </ol>

          <h2 className={H2}>2. Run it</h2>
          <ol className="mt-3 flex flex-col gap-3">
            <StepCard
              num="1"
              title="Load the route"
              body="Hit Send to my watch or app and open the file with your running app: Garmin, Strava, COROS, Suunto or another. Some call out the turns, some don't, so try a short one first."
            />
            <StepCard
              num="2"
              title="Record your run"
              body="Use your usual app and follow every street. Getting there and back doesn't count against you."
            />
          </ol>

          <h2 className={H2}>3. Get credit</h2>
          <ol className="mt-3 flex flex-col gap-3">
            <StepCard
              num="1"
              title="Send in your run"
              body={
                <>
                  Export it as GPX or TCX. Ran a logo? Drop it on{" "}
                  <Link href="/rewards#submit" className="text-pace-blue underline underline-offset-2">Rewards</Link>. Anything else goes on{" "}
                  <Link href="/profile" className="text-pace-blue underline underline-offset-2">your profile</Link>.
                </>
              }
            />
            <StepCard
              num="2"
              title="Earn the reward"
              body="Ran a logo? You get a code on the spot. Still testing: Gas Digital gives practice codes, the rest are made up."
            />
            <StepCard
              num="3"
              title="Collect your PCRs"
              body="Every PaceCasso route you run is a PCR. Keep them private or show them off."
            />
          </ol>

          <div className="mt-8 flex flex-col items-center gap-3 border-t border-pace-line pt-6 sm:flex-row sm:justify-center">
            <Link href="/gallery" className="pace-btn-primary px-8">
              Pick a route
            </Link>
            <Link
              href="/create"
              className="font-bebas text-sm tracking-[0.14em] text-pace-blue underline-offset-4 hover:underline"
            >
              Or draw it yourself
            </Link>
            <Link
              href="/help"
              className="font-bebas text-sm tracking-[0.14em] text-pace-blue underline-offset-4 hover:underline"
            >
              Stuck? Help is here
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}

function Choice({ href, title, link, children }: { href: string; title: string; link: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="flex h-full flex-col border border-pace-line border-t-[3px] border-t-pace-yellow bg-pace-warm p-3 hover:border-pace-blue">
        <strong className="font-bebas text-lg tracking-[0.1em]">{title}</strong>
        <span className="mt-1 flex-1 text-sm leading-relaxed text-pace-muted">{children}</span>
        <span className="mt-1 text-sm font-semibold text-pace-blue">{link} →</span>
      </Link>
    </li>
  );
}

function StepCard({ num, title, body }: { num: string; title: string; body: React.ReactNode }) {
  return (
    <li className="flex items-start gap-3">
      <span aria-hidden className="flex h-7 w-7 shrink-0 items-center justify-center border-2 border-pace-yellow bg-pace-yellow/15 font-bebas text-sm">
        {num}
      </span>
      <p className="text-sm leading-relaxed text-pace-muted">
        <strong className="text-pace-ink">{title}.</strong> {body}
      </p>
    </li>
  );
}
