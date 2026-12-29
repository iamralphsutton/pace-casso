import Link from "next/link";
import { runLink } from "../lib/allRuns";
import type { FeedItem } from "../lib/feed";
import { kmAndMiles } from "../lib/runMessages";
import type { Viewer } from "../lib/viewer";
import MoreList from "./MoreList";
import { Avatar, day, RoutePicture } from "./PcrCard";
import { GALLERY } from "../lib/galleryBrowse";
import { LikeButton } from "./SocialButtons";

/** who ran what, one line each */
export default function Feed({ items, viewer }: { items: FeedItem[]; viewer: Viewer }) {
  return (
    <MoreList as="ul" first={4} what="runs" className="mt-3 divide-y divide-pace-line rounded-xl border border-pace-line bg-pace-white">
      {items.map(({ slug, name, photo, run, made }) => {
        const href = runLink(run.routeId);
        const who = (
          <>
            <Avatar photo={photo} name={name} className="mr-1.5 inline-flex h-6 w-6 align-middle text-xs" />
            {name}
          </>
        );
        const owner = made ? GALLERY : slug!;
        return (
          <li key={`${owner}-${run.id}`} className="flex items-center gap-3 p-3">
            <span className="relative block h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-pace-line">
              <RoutePicture run={run} />
            </span>
            <div className="min-w-0 flex-1 text-sm">
              <p className="break-words leading-snug">
                {slug ? (
                  <Link href={`/pcr/${slug}`} className="font-semibold hover:text-pace-blue">
                    {who}
                  </Link>
                ) : (
                  <span className="font-semibold">{who}</span>
                )}{" "}
                {made ? "made" : "ran"} <strong>{run.title}</strong>
                {made ? ", new in the Gallery" : ""}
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
            <LikeButton owner={owner} item={run.id} what={made ? run.title : `${name}'s run of ${run.title}`} count={run.likes ?? 0} on={viewer?.liked.has(`${owner}:${run.id}`) ?? false} signedIn={Boolean(viewer)} own={Boolean(slug) && viewer?.slug === slug} />
          </li>
        );
      })}
    </MoreList>
  );
}
