"use client";

import { Children, useEffect, useState, type ReactNode } from "react";

/** a list that starts short, with "Show more" under it (Ralph, Dec 29: "you shouldn't have to scroll everywhere") */
export default function MoreList({ first, step = first, as: Tag = "div", className, what, children }: { first: number; step?: number; as?: "div" | "ul"; className: string; /** "pictures" */ what: string; children: ReactNode }) {
  const [shown, setShown] = useState(first);
  const all = Children.toArray(children);
  // a link to one of them must find it, wherever it is in the list
  useEffect(() => {
    const look = () => {
      if (window.location.hash.length > 1) setShown(Infinity);
    };
    look();
    window.addEventListener("hashchange", look);
    return () => window.removeEventListener("hashchange", look);
  }, []);
  return (
    <>
      <Tag className={className}>{all.slice(0, shown)}</Tag>
      {all.length > shown ? (
        <div className="mt-5 text-center">
          <button type="button" onClick={() => setShown(shown + step)} className="pace-btn-ghost px-8">
            Show more {what}
          </button>
        </div>
      ) : null}
    </>
  );
}
