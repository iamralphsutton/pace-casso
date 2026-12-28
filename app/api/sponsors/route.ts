import { kv } from "../../../lib/kv";
import { readForm, saveRequest } from "../../../lib/logoRequests";
import { htmlEscape, sendMail } from "../../../lib/mail";
import { siteOf } from "../../../lib/passkeys";
import { tooMany } from "../../../lib/profileRequest";

const no = (error: string, status: number) => Response.json({ error }, { status });

/** the "Send us your logo" form on /sponsors */
export async function POST(req: Request) {
  const store = kv();
  if (!store) return no("The form is switched off right now. Email hello@pacecasso.com instead.", 503);
  if (!siteOf(req.headers.get("origin"))) return no("Open www.pacecasso.com/sponsors to send us your logo.", 403);
  try {
    if (await tooMany(store, req, "logo-form", 10)) return no("That's a lot of tries. Please wait an hour, or email hello@pacecasso.com.", 429);
    const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
    if (!body) return no("That didn't reach us in one piece. Try again.", 400);
    const form = readForm(body);
    if ("error" in form) return no(form.error, 400);
    const made = await saveRequest(store, form);
    if (!made) return no("We're swamped right now. Email hello@pacecasso.com instead.", 503);
    // once email is switched on, Ralph hears about it right away; it is on his profile page either way
    const to = process.env.MAIL_FORWARD_TO?.trim();
    if (to) {
      const lines = [`Company: ${made.company}`, `Website: ${made.website}`, `From: ${made.name}, ${made.email}`, `Offer: ${made.offer}`, ...(made.note ? [`Note: ${made.note}`] : [])];
      await sendMail({ to, subject: `Logo request: ${made.company}`, replyTo: [made.email], html: `<p>${lines.map(htmlEscape).join("<br>")}</p>`, text: lines.join("\n") });
    }
    return Response.json({ ok: true });
  } catch (e) {
    console.error("logo form failed", e);
    return no("Something went wrong on our side. Please try again in a minute.", 500);
  }
}
