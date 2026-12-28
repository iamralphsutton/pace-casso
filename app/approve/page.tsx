import type { Metadata } from "next";
import ApprovePanel from "../../components/ApprovePanel";
import MarketingNav from "../../components/MarketingNav";

export const metadata: Metadata = { title: "Approve routes", robots: { index: false, follow: false } };

/** Ralph's page: which runners' routes go in the Gallery */
export default function ApprovePage() {
  return (
    <>
      <MarketingNav />
      <main className="min-h-[70dvh] bg-pace-warm px-[clamp(1rem,4vw,2.5rem)] py-10 font-dm text-pace-ink">
        <div className="mx-auto max-w-3xl">
          <ApprovePanel />
        </div>
      </main>
    </>
  );
}
