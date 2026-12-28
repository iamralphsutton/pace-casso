import { OSM_TILE_URL } from "../lib/mapAttribution";
import { mapView } from "../lib/shareImage";

/** a route on its street map as a plain picture, for routes that have no picture made ahead of time */
export default function RouteMap({ line, label }: { line: [number, number][]; label?: string }) {
  const view = mapView(line, { x: 0, y: 0, w: 400, h: 400 }, 36);
  const d = view.line.map(([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`).join(" ");
  return (
    <svg viewBox="0 0 400 400" className="block h-full w-full bg-pace-warm" {...(label ? { role: "img", "aria-label": label } : { "aria-hidden": true })}>
      <g opacity="0.55" style={{ filter: "grayscale(1)" }}>
        {view.tiles.map((t) => (
          // a hair larger, so no seams show between the tiles
          <image key={`${t.x}-${t.y}`} href={OSM_TILE_URL.replace("{z}", String(t.z)).replace("{y}", String(t.y)).replace("{x}", String(t.x))} x={t.left} y={t.top} width={t.size + 0.5} height={t.size + 0.5} />
        ))}
      </g>
      <polyline points={d} fill="none" stroke="#d6202b" strokeWidth="4" strokeLinejoin="round" strokeLinecap="round" />
    </svg>
  );
}
