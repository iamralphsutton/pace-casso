import { cookies } from "next/headers";
import type { Kv } from "./kv";
import { COOKIE } from "./profileRequest";
import { sessionUser } from "./profiles";
import { followsOf, likedBy } from "./social";

/** who is looking at a page, for the like and follow buttons on it */
export type Viewer = { userId: string; slug?: string; liked: Set<string>; follows: Set<string> } | null;

export async function getViewer(kv: Kv | null): Promise<Viewer> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!kv || !token) return null;
  try {
    const user = await sessionUser(kv, token);
    if (!user) return null;
    const [liked, follows] = await Promise.all([likedBy(kv, user.id), followsOf(kv, user.id)]);
    return { userId: user.id, slug: user.slug, liked, follows };
  } catch (e) {
    console.error("viewer not read", e);
    return null;
  }
}
