export const INSTAGRAM = "https://www.instagram.com/pacecasso/";
export const FACEBOOK = "https://www.facebook.com/pacecasso";
export const TIKTOK = "https://www.tiktok.com/@pacecasso";
/** Our pages elsewhere, icons in the header. public/landing.html has its own copy. */
export const SOCIAL_LINKS: { label: string; href: string }[] = [
  { label: "Instagram", href: INSTAGRAM },
  { label: "Facebook", href: FACEBOOK },
  { label: "TikTok", href: TIKTOK },
];

/** Handle for share copy (no @ required in env). */
export function getShareTwitterHandle(): string {
  return process.env.NEXT_PUBLIC_SOCIAL_X_HANDLE?.trim() || "pacecasso";
}
