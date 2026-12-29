import type { ReactNode } from "react";

/** one line that opens when tapped: a question on Help, a part of Privacy */
export default function Fold({ title, children }: { title: string; children: ReactNode }) {
  return (
    <details className="group border-b border-pace-line">
      <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between gap-3 py-2 text-base font-semibold text-pace-ink hover:text-pace-blue [&::-webkit-details-marker]:hidden">
        {title}
        <span aria-hidden className="text-xl font-normal leading-none text-pace-muted transition group-open:rotate-45">
          +
        </span>
      </summary>
      <div className="pb-4 text-sm leading-relaxed text-pace-muted">{children}</div>
    </details>
  );
}
