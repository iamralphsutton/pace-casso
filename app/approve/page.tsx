import type { Metadata } from "next";
import ApproveLink from "../../components/ApproveLink";

export const metadata: Metadata = { title: "Approve routes", robots: { index: false, follow: false } };

/** Ralph's old private link: it hands over to his profile page, where approving lives since Dec 28 */
export default function ApprovePage() {
  return <ApproveLink />;
}
