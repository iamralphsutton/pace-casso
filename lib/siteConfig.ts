export const INSTAGRAM = "https://www.instagram.com/pacecasso/";
export const FACEBOOK = "https://www.facebook.com/pacecasso";
/** Our pages elsewhere. public/landing.html has its own copy: Instagram and Facebook in its header, TikTok in its footer. */
export const SOCIAL_LINKS: { label: string; href: string }[] = [
  { label: "Instagram", href: INSTAGRAM },
  { label: "Facebook", href: FACEBOOK },
  { label: "TikTok", href: "https://www.tiktok.com/@pacecasso" },
];

/** Handle for share copy (no @ required in env). */
export function getShareTwitterHandle(): string {
  return process.env.NEXT_PUBLIC_SOCIAL_X_HANDLE?.trim() || "pacecasso";
}
