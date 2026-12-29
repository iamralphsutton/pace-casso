import MarketingNav from "../../components/MarketingNav";
import SiteFooter from "../../components/SiteFooter";
import { mailOn } from "../../lib/mail";

export default function PrivacyPage() {
  return (
    <>
      <MarketingNav />
      <main className="min-h-[70dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-10 font-dm text-pace-ink">
        <div className="mx-auto max-w-2xl">
          <h1 className="font-pace-heading text-2xl uppercase tracking-wide text-pace-blue sm:text-3xl">
            Privacy
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-pace-muted">
            We&apos;re small and still testing. Here&apos;s what we keep, in plain words. A full policy will follow.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-pace-muted">
            <strong className="text-pace-ink">Pictures you upload.</strong>{" "}Your picture goes to our computer, which draws the route. We keep a copy to get better at it, with no end date for now, and never publish it. Anyone with the link can open your results page, for 60 days. Want a picture gone? Email <a href="mailto:hello@pacecasso.com" className="text-pace-blue underline underline-offset-2">hello@pacecasso.com</a>.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-pace-muted">
            <strong className="text-pace-ink">Sketching on the map.</strong>{" "}Your sketch stays in your browser. Its shape goes to our server and to Mapbox, for street directions. Photos and placement ideas may also go to an AI service.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-pace-muted">
            <strong className="text-pace-ink">Rewards.</strong>{" "}We check your run, then forget it. We keep scrambled fingerprints of the run (its start, finish and some points on the route) and of your email, so nobody claims twice. Not the recording, not the address.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-pace-muted">
            <strong className="text-pace-ink">Strava.</strong>{" "}Still testing. If you connect it, we list your latest runs so you can pick one, and check that one. Only you see them, and we don&apos;t keep them, put them on a profile or give them to anyone. We forget the connection within an hour, or as soon as you get your code. What stays is the scrambled fingerprints above. Changed your mind? Remove PaceCasso in your Strava settings under My Apps. Want the rest gone? Email <a href="mailto:hello@pacecasso.com" className="text-pace-blue underline underline-offset-2">hello@pacecasso.com</a> and we&apos;ll tell you when it&apos;s done. Strava may also note that you used it here.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-pace-muted">
            <strong className="text-pace-ink">Profiles.</strong>{" "}We keep your name and, if you add them, your picture, email, city and zip code. For each run: the route, date, distance, time and any reward code, but not the recording. Also the drawings you save. One cookie keeps you signed in. Your face, fingerprint and PIN never leave your device. We only get a key that proves it&apos;s you.
          </p>
          {mailOn() ? (
            <p className="mt-4 text-sm leading-relaxed text-pace-muted">
              <strong className="text-pace-ink">Email.</strong>{" "}Ask us to email you when a drawing is ready and we send that one message, then remove your address from the drawing. Your profile address is only for sending you a link back in when you ask. No ads. Our email, both ways, goes through a company called Resend, which keeps its own record for a while.
            </p>
          ) : null}
          <p className="mt-4 text-sm leading-relaxed text-pace-muted">
            <strong className="text-pace-ink">Sponsor requests.</strong>{" "}Send us your logo and we keep what you typed and the logo itself, so we can get back to you. Only we see it. Changed your mind? Email us and it&apos;s gone.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-pace-muted">
            <strong className="text-pace-ink">What others can see.</strong>{" "}Nothing, unless you go public. Then: your name, picture, city, the routes you ran with dates and distances, and the routes you made. Never your email, zip code, codes or times. Hide a run or a route, or go private again, any time. A route you submit to the Gallery shows there with your name once we say yes, even if your page is private. Take it out whenever you like.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-pace-muted">
            <strong className="text-pace-ink">Likes and follows.</strong>{" "}Everyone sees how many likes and followers there are. Only the runner sees your name when you like their run. Nobody sees who you follow. It all goes when you delete your profile.
          </p>
          <p className="mt-4 text-sm leading-relaxed text-pace-muted">
            Hit Delete my profile and your profile, runs, routes and codes are gone. Only the scrambled fingerprints stay, so a run can&apos;t be used twice. Pictures you uploaded to draw are separate: email us and we&apos;ll remove them.
          </p>

          <p className="mt-4 text-sm leading-relaxed text-pace-muted">
            <strong className="text-pace-ink">Closest to me.</strong>{" "}With a zip code on your profile, we sort the Gallery from there. Without one, your browser asks before it shares where you are. That&apos;s used right there on your device, and we never get it.
          </p>

          <h2 id="disclaimer" className="mt-12 scroll-mt-28 border-t border-pace-line pt-8 font-pace-heading text-2xl uppercase tracking-wide text-pace-blue">
            Disclaimer
          </h2>
          <p className="mt-4 text-sm font-semibold leading-relaxed">You run at your own risk.</p>
          <p className="mt-3 text-sm leading-relaxed text-pace-muted">
            Our routes are drawings on a map, made by a computer. Nobody has checked them for traffic, construction, closed streets, lighting or safety. Look at the whole route before you go.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-pace-muted">
            Watch the road, not your screen. Obey traffic lights, signs and the law. If a street looks wrong, skip it. No drawing is worth getting hurt for.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-pace-muted">
            Only run as far as you&apos;re fit for. Not sure? Ask a doctor first.
          </p>
          <p className="mt-3 text-sm leading-relaxed text-pace-muted">
            By using a PaceCasso route you accept these risks. As far as the law allows, PaceCasso, the people behind it and its sponsors aren&apos;t liable for any injury, loss or damage that comes from using the site or running a route.
          </p>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
