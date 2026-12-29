import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import sharp from "sharp";
import { KM_PER_MI } from "../../../lib/distance";
import { kv } from "../../../lib/kv";
import { OSM_TILE_URL } from "../../../lib/mapAttribution";
import { mapView } from "../../../lib/shareImage";
import { friendRun } from "../../../lib/sharedRoutes";

/** The picture in the message when a run is sent to a friend: that route, on its streets. */
export const alt = "A running route drawn on the street map";
export const size = { width: 1200, height: 630 };
export const contentType = "image/jpeg";

const W = 700;
const H = size.height;

async function tile(url: string): Promise<string | null> {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(5000), cache: "force-cache" });
    return res.ok ? `data:${res.headers.get("content-type") ?? "image/jpeg"};base64,${Buffer.from(await res.arrayBuffer()).toString("base64")}` : null;
  } catch {
    return null;
  }
}

export default async function FriendRunImage({ params }: { params: Promise<{ id: string }> }) {
  const run = await friendRun(kv(), (await params).id);
  if (!run) return new Response("Not found", { status: 404 });
  const view = mapView(run.points, { x: 0, y: 0, w: W, h: H }, 50);
  const inPublic = (file: string) => readFile(path.join(process.cwd(), "public", file));
  const [logo, oswald, ...tiles] = await Promise.all([
    inPublic("pacelogo.png"),
    inPublic("fonts/Oswald-Bold.ttf"),
    ...view.tiles.map((t) => tile(OSM_TILE_URL.replace("{z}", String(t.z)).replace("{y}", String(t.y)).replace("{x}", String(t.x)))),
  ]);
  const d = view.line.map(([x, y], i) => `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`).join("");
  const title = run.title && run.title.length <= 26 ? run.title : null;
  const png = new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", backgroundColor: "#ffffff", fontFamily: "Oswald" }}>
        <div style={{ width: size.width - W, height: "100%", display: "flex", flexDirection: "column", justifyContent: "center", paddingLeft: 48, paddingRight: 24, borderRight: "10px solid #ffb800" }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={`data:image/png;base64,${logo.toString("base64")}`} alt="" width={180} height={180} style={{ marginLeft: -10 }} />
          <div style={{ marginTop: 12, fontSize: 76, lineHeight: 1.1, textTransform: "uppercase", color: "#1d6fd8", display: "flex", flexDirection: "column" }}>
            <span>Run it</span>
            <span>with me?</span>
          </div>
          {title ? <div style={{ marginTop: 18, fontSize: 38, lineHeight: 1.15, color: "#0d0d0d" }}>{title}</div> : null}
          <div style={{ marginTop: title ? 4 : 18, fontSize: 38, color: "#0d0d0d" }}>{`${(run.km / KM_PER_MI).toFixed(1)} miles`}</div>
        </div>
        <div style={{ position: "relative", width: W, height: "100%", display: "flex", overflow: "hidden", backgroundColor: "#f7f3ec" }}>
          {view.tiles.map((t, i) =>
            tiles[i] ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img key={i} src={tiles[i] as string} alt="" width={Math.ceil(t.size) + 1} height={Math.ceil(t.size) + 1} style={{ position: "absolute", left: t.left, top: t.top }} />
            ) : null,
          )}
          {/* a light wash, so the route stands out from the orange roads of the map */}
          <div style={{ position: "absolute", left: 0, top: 0, width: W, height: H, backgroundColor: "rgba(255,255,255,0.35)" }} />
          <svg width={W} height={H} viewBox={`0 0 ${W} ${H}`} style={{ position: "absolute", left: 0, top: 0 }}>
            <path d={d} fill="none" stroke="#ffffff" strokeWidth="14" strokeLinejoin="round" strokeLinecap="round" />
            <path d={d} fill="none" stroke="#dc2626" strokeWidth="8" strokeLinejoin="round" strokeLinecap="round" />
          </svg>
          <div style={{ position: "absolute", right: 0, bottom: 0, padding: "3px 10px", fontSize: 14, color: "#374151", backgroundColor: "rgba(255,255,255,0.85)" }}>
            Map: Esri, HERE, Garmin, © OpenStreetMap contributors
          </div>
        </div>
      </div>
    ),
    { ...size, fonts: [{ name: "Oswald", data: oswald, weight: 700, style: "normal" }] },
  );
  // a map makes a PNG of 800 KB, and WhatsApp leaves out a picture that heavy
  const jpeg = await sharp(Buffer.from(await png.arrayBuffer())).jpeg({ quality: 82 }).toBuffer();
  return new Response(new Uint8Array(jpeg), { headers: { "Content-Type": contentType, "Cache-Control": "public, max-age=3600, s-maxage=86400" } });
}
