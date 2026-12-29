import CreateChoice from "../../components/CreateChoice";
import MarketingNav from "../../components/MarketingNav";
import SiteFooter from "../../components/SiteFooter";
import { helperCities } from "../../lib/helperSeen";
import { kv } from "../../lib/kv";
import { getViewer } from "../../lib/viewer";

/** which cities take uploads and text is up to the drawing helper */
export const dynamic = "force-dynamic";

/** CREATE leads here: pick a city, then UPLOAD a picture (/draw), DRAW on the map (/create/draw) or TEXT (/draw?words=1) */
export default async function CreatePage() {
  const [uploads, viewer] = await Promise.all([helperCities(), getViewer(kv())]);
  return (
    <>
      <MarketingNav />
      <main className="min-h-[70dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-6 font-dm sm:py-10 text-pace-ink">
        <CreateChoice uploads={uploads} home={viewer?.city ?? null} signedIn={Boolean(viewer)} />
      </main>
      <SiteFooter />
    </>
  );
}
