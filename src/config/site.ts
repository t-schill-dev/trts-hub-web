// Business-specific values, read once from the VITE_* variables in .env.
// Change them there, not in components.

function required(name: string, value: string | undefined): string {
  if (!value || !value.trim()) throw new Error(`Missing ${name} in .env`);
  return value.trim();
}

const env = import.meta.env;
const days = Number(required('VITE_REPLY_BUSINESS_DAYS', env.VITE_REPLY_BUSINESS_DAYS));
if (!Number.isInteger(days) || days < 1) throw new Error('VITE_REPLY_BUSINESS_DAYS must be a whole number');
const timeZone = required('VITE_TIME_ZONE', env.VITE_TIME_ZONE);
// Throws a RangeError right away on an unknown zone name.
new Intl.DateTimeFormat('en-US', { timeZone });

const ownerName = required('VITE_OWNER_NAME', env.VITE_OWNER_NAME);

/** The two looks from DESIGN.md section 11. Both use the same screens. */
export const VARIANTS = ['soft-modern', 'playful'] as const;
export type Variant = (typeof VARIANTS)[number];
const variant = required('VITE_PORTAL_VARIANT', env.VITE_PORTAL_VARIANT) as Variant;
if (!VARIANTS.includes(variant)) throw new Error(`VITE_PORTAL_VARIANT must be one of ${VARIANTS.join(', ')}`);

export const site = {
  brandName: required('VITE_BRAND_NAME', env.VITE_BRAND_NAME),
  ownerName,
  ownerFirstName: ownerName.split(/\s+/)[0],
  replyBusinessDays: days,
  /** For example "Robin replies within 2 business days." */
  replyPromise: `${ownerName.split(/\s+/)[0]} replies within ${days} business ${days === 1 ? 'day' : 'days'}.`,
  timeZone,
  variant,
} as const;
