import { cookies } from "next/headers";
import { cityAt, cityNamed, type CityId } from "./cities";
import type { Kv } from "./kv";
import { COOKIE } from "./profileRequest";
import { sessionUser } from "./profiles";
import { followsOf, likedBy } from "./social";
import type { LatLng } from "./turnCues";
import { zipPlace } from "./zip";

/** who is looking at a page, for the like and follow buttons on it */
export type Viewer = { userId: string; slug?: string; liked: Set<string>; follows: Set<string>; /** where their zip code is, when it is one near our routes */ home: LatLng | null; /** their city on the profile, else the one around their zip code; null when it is not one of ours */ city: CityId | null } | null;

export async function getViewer(kv: Kv | null): Promise<Viewer> {
  const token = (await cookies()).get(COOKIE)?.value;
  if (!kv || !token) return null;
  try {
    const user = await sessionUser(kv, token);
    if (!user) return null;
    const [liked, follows] = await Promise.all([likedBy(kv, user.id), followsOf(kv, user.id)]);
    const home = zipPlace(user.zip);
    return { userId: user.id, slug: user.slug, liked, follows, home, city: cityNamed(user.city) ?? (home && !user.city ? cityAt(home) : null) };
  } catch (e) {
    console.error("viewer not read", e);
    return null;
  }
}
