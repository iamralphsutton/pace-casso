import { BADGES, earnedBadges, nextBadges, type Badge } from "../lib/badges";

/** the paint colours of the logo's palette; higher badges go further round it */
const COLOR: Record<string, string> = {
  run1: "#1d6fd8",
  run10: "#1f9d55",
  run25: "#e8590c",
  run50: "#d6202b",
  run100: "#7b2fbf",
  art1: "#0b8f9c",
  art5: "#0b8f9c",
  art10: "#0b8f9c",
};

/** the scalloped edge of a seal */
const EDGE = Array.from({ length: 48 }, (_, i) => {
  const r = i % 2 ? 43 : 48;
  const a = (i / 48) * 2 * Math.PI;
  return `${(50 + r * Math.sin(a)).toFixed(1)},${(50 - r * Math.cos(a)).toFixed(1)}`;
}).join(" ");

/** a seal with ribbons: a big number in the middle, a small word above or under it */
function Seal({ top, big, under, color, ink = "#fff", off, label, className }: { top?: string; big: string; under?: string; color: string; ink?: string; off?: boolean; label: string; className: string }) {
  const paint = off ? "#cfcbc2" : color;
  const size = big.length > 2 ? 30 : 40;
  return (
    <svg viewBox="0 0 100 122" role="img" aria-label={label} className={`shrink-0 ${className}`}>
      <title>{label}</title>
      <path d="M28 82 L20 120 L35 111 L46 120 L50 86 Z M72 82 L80 120 L65 111 L54 120 L50 86 Z" fill={off ? "#dedad2" : "#0d0d0d"} />
      <polygon points={EDGE} fill={paint} stroke="#fff" strokeWidth="2" strokeLinejoin="round" />
      <circle cx="50" cy="50" r="36" fill="none" stroke={off ? "#f6f3ec" : ink} strokeWidth="2.5" />
      <g fill={off ? "#f6f3ec" : ink} textAnchor="middle" className="font-pace-heading">
        {top ? (
          <text x="50" y="35" fontSize="17">
            {top}
          </text>
        ) : null}
        <text x="50" y={top ? 72 : under ? 60 : 65} fontSize={size}>
          {big}
        </text>
        {under ? (
          <text x="50" y="75" fontSize={under.length > 4 ? 11 : 13}>
            {under}
          </text>
        ) : null}
      </g>
    </svg>
  );
}

/** one of the first 50 public pages (Ralph, Dec 28: more like a logo, "1st 50") */
export function First50Seal({ className = "h-12" }: { className?: string }) {
  return <Seal top="1ST" big="50" color="#ffb800" ink="#0d0d0d" label="One of the first 50 runners" className={className} />;
}

export function BadgeSeal({ badge, off, className = "h-12" }: { badge: Badge; off?: boolean; className?: string }) {
  const { kind, at, name, how } = badge;
  return (
    <Seal
      big={at === 1 ? "1ST" : String(at)}
      under={kind === "run" ? (at === 1 ? "PCR" : "PCRS") : "GALLERY"}
      color={COLOR[`${kind}${at}`]}
      off={off}
      label={off ? `Not yet: ${how}` : `Badge: ${name}`}
      className={className}
    />
  );
}

type Ran = { routeId: string }[];

/** the badges on a public page: only what they have */
export function BadgeRow({ runs, art, first50 }: { runs: Ran; art?: number; first50?: boolean }) {
  const got = earnedBadges(runs, art);
  if (!got.length && !first50) return null;
  return (
    <ul aria-label="Badges" className="mt-5 flex flex-wrap gap-x-4 gap-y-3">
      {first50 ? <Item name="1st 50" seal={<First50Seal className="h-20" />} /> : null}
      {got.map((b) => (
        <Item key={b.name} name={b.name} seal={<BadgeSeal badge={b} className="h-20" />} />
      ))}
    </ul>
  );
}
function Item({ name, seal, off }: { name: string; seal: React.ReactNode; off?: boolean }) {
  return (
    <li className="flex w-[4.75rem] flex-col items-center gap-1 text-center">
      {seal}
      <span className={`text-xs leading-tight ${off ? "text-pace-muted" : "font-semibold"}`}>{name}</span>
    </li>
  );
}

/** all of them on your own profile, the ones to go for in grey */
export function MyBadges({ runs, art, first50 }: { runs: Ran; art?: number; first50?: boolean }) {
  const got = new Set(earnedBadges(runs, art).map((b) => b.name));
  const next = nextBadges(runs, art);
  return (
    <>
      <p className="mt-1 text-sm">
        {next
          .map(({ badge, more }) =>
            badge.kind === "run"
              ? badge.at === 1
                ? "Run your first route to start."
                : `${more} more to ${badge.name}.`
              : badge.at === 1
                ? "Get a route in the Gallery for your first Gallery PCR."
                : `${more} more to ${badge.name}.`,
          )
          .join(" ") || "You have them all. Wow."}
      </p>
      <ul aria-label="Badges" className="mt-4 flex flex-wrap gap-x-4 gap-y-4">
        {first50 ? <Item name="1st 50" seal={<First50Seal className="h-20" />} /> : null}
        {BADGES.map((b) => (
          <Item key={b.name} name={b.name} off={!got.has(b.name)} seal={<BadgeSeal badge={b} off={!got.has(b.name)} className="h-20" />} />
        ))}
      </ul>
    </>
  );
}
