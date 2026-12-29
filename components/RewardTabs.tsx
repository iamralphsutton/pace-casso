"use client";

import { useEffect, useState, type ReactNode } from "react";

/** the two halves of the Rewards page, one at a time. A link to #submit opens the second; any other # is a route in the first */
export default function RewardTabs({ routes, submit }: { routes: ReactNode; submit: ReactNode }) {
  const [on, setOn] = useState<"routes" | "submit">("routes");
  useEffect(() => {
    const look = () => {
      const hash = window.location.hash.slice(1);
      if (hash) setOn(hash === "submit" ? "submit" : "routes");
    };
    look();
    window.addEventListener("hashchange", look);
    return () => window.removeEventListener("hashchange", look);
  }, []);
  const pick = (next: "routes" | "submit") => {
    setOn(next);
    window.history.replaceState(window.history.state, "", next === "submit" ? "#submit" : window.location.pathname);
  };
  const tab = (id: "routes" | "submit", words: string) => (
    <button type="button" aria-pressed={on === id} onClick={() => pick(id)} className={`${on === id ? "pace-btn-primary" : "pace-btn-ghost"} px-2 text-center`}>
      {words}
    </button>
  );
  return (
    <>
      <div className="mt-4 grid max-w-md grid-cols-2 gap-3">
        {tab("routes", "Routes for rewards")}
        {tab("submit", "Submit for reward")}
      </div>
      <div hidden={on !== "routes"}>{routes}</div>
      <div hidden={on !== "submit"}>{submit}</div>
    </>
  );
}
