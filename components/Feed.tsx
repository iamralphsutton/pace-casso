import Link from "next/link";
import { runLink } from "../lib/allRuns";
import type { FeedItem } from "../lib/feed";
import { kmAndMiles } from "../lib/runMessages";
import type { Viewer } from "../lib/viewer";
import MoreList from "./MoreList";
import { Avatar, day, RoutePicture } from "./PcrCard";
import { LikeButton } from "./SocialButtons";

/** who ran what, one line each */
export default function Feed({ items, viewer }: { items: FeedItem[]; viewer: Viewer }) {
  return (
    <MoreList as="ul" first={4} what="runs" className="mt-3 divide-y divide-pace-line rounded-xl border border-pace-line bg-pace-white">
      {items.map(({ slug, name, photo, run }) => {
        const href = runLink(run.routeId);
        return (
          <li key={`${slug}-${run.id}`} className="flex items-center gap-3 p-3">
            <span className="relative block h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-pace-line">
              <RoutePicture run={run} />
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="break-words leading-snug">
                <Link href={`/pcr/${slug}`} className="font-semibold hover:text-pace-blue">
                  <Avatar photo={photo} name={name} className="mr-1.5 inline-flex h-6 w-6 align-middle text-xs" />
                  {name}
                </Link>{" "}
                ran <strong>{run.title}</strong>
              </p>
              <p className="mt-0.5 text-xs text-pace-muted">
                {kmAndMiles(run.runM)} · {day(run.at)}
              </p>
              {href ? (
                <a href={href} className="pace-tap text-xs font-semibold text-pace-blue">
                  Run this one →
                </a>
              ) : null}
            </div>
            <LikeButton owner={slug} item={run.id} what={`${name}'s run of ${run.title}`} count={run.likes ?? 0} on={viewer?.liked.has(`${slug}:${run.id}`) ?? false} signedIn={Boolean(viewer)} own={viewer?.slug === slug} />
          </li>
        );
      })}
    </MoreList>
  );
}
