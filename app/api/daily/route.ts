import { handleSchedule } from "@vercel/schedules";
import { kv } from "../../../lib/kv";
import { sendNotices } from "../../../lib/noticeMail";
import { decideMonths } from "../../../lib/pcrMonth";

export const maxDuration = 300;

/**
 * Once a day (vercel.json, "daily"): the PCR of the month when one has just
 * ended, then the emails. Only Vercel's timer can call it. Both are safe to
 * run twice: a month is decided once, and nobody gets two mails in a day.
 */
export const POST = handleSchedule(async () => {
  const store = kv();
  if (!store) throw new Error("no storage");
  try {
    for (const w of await decideMonths(store)) console.log("pcr of the month", w.month, w.slug ? `${w.likes} likes` : "nobody");
  } catch (e) {
    // the emails still go
    console.error("pcr of the month not decided", e);
  }
  const { sent, failed } = await sendNotices(store);
  console.log("notices", { sent, failed });
});
