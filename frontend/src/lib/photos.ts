/**
 * Photos used on the website. They live in /public/images.
 * To use your own salon photos, replace those files (keep the names) or edit the paths here.
 */
const PREFIX = process.env.NEXT_PUBLIC_ASSET_PREFIX ?? "/";
const img = (file: string) => `${PREFIX}images/${file}`;

export const PHOTOS = {
  hero: img("hero.jpg"),
  salon: img("salon.jpg"),
  styling: img("styling.jpg"),
};

/** Stylist portraits, matched on first name. Anyone without a photo gets their initials instead. */
const STYLISTS: Record<string, string> = {
  nadeesha: img("stylist-nadeesha.jpg"),
  kasun: img("stylist-kasun.jpg"),
  hiruni: img("stylist-hiruni.jpg"),
};

export function stylistPhoto(name: string): string | null {
  return STYLISTS[name.trim().split(/\s+/)[0].toLowerCase()] ?? null;
}
