import { Suspense } from "react";
import MarketingNav from "../../components/MarketingNav";
import SiteFooter from "../../components/SiteFooter";
import DrawFlow from "../../components/DrawFlow";
import { helperCities } from "../../lib/helperSeen";
import { mailOn } from "../../lib/mail";

/** the cities on offer are the ones the drawing helper has right now */
export const dynamic = "force-dynamic";

export default async function DrawPage() {
  const cities = await helperCities();
  return (
    <>
      <MarketingNav cta={{ href: "/create", label: "Create" }} />
      <main className="min-h-[70dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-10 font-dm text-pace-ink">
        <div className="mx-auto max-w-5xl">
          <Suspense fallback={null}>
            <DrawFlow mail={mailOn()} cities={cities} />
          </Suspense>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
