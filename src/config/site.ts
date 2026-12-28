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

const websiteUrl = required('VITE_WEBSITE_URL', env.VITE_WEBSITE_URL).replace(/\/+$/, '');
if (new URL(websiteUrl).protocol !== 'https:') throw new Error('VITE_WEBSITE_URL must start with https://');

const ownerName = required('VITE_OWNER_NAME', env.VITE_OWNER_NAME);
const projectCallUrl = required('VITE_PROJECT_CALL_URL', env.VITE_PROJECT_CALL_URL).replace(/\/+$/, '');
if (new URL(projectCallUrl).protocol !== 'https:') throw new Error('VITE_PROJECT_CALL_URL must start with https://');

// The public 30-minute get-to-know (discovery) call on Cal.com, sent from a contact's page.
const discoveryCallUrl = required('VITE_DISCOVERY_CALL_URL', env.VITE_DISCOVERY_CALL_URL).replace(/\/+$/, '');
if (new URL(discoveryCallUrl).protocol !== 'https:') throw new Error('VITE_DISCOVERY_CALL_URL must start with https://');

const brandName = required('VITE_BRAND_NAME', env.VITE_BRAND_NAME);
// The short form shown beside the owner's name in conversations ("Robin, ABC"). Optional:
// without VITE_BRAND_SHORT_NAME it is the initials of the brand name.
const brandShortName =
  (env.VITE_BRAND_SHORT_NAME ?? '').trim() ||
  brandName.split(/\s+/).filter(Boolean).map((w) => w[0]!.toUpperCase()).join('');

// The address of the bookkeeping app (Books). Optional: without it the Books tab says it is not set.
const ledgerlineRaw = (env.VITE_LEDGERLINE_URL ?? '').trim().replace(/\/+$/, '');
if (ledgerlineRaw && new URL(ledgerlineRaw).protocol !== 'https:') throw new Error('VITE_LEDGERLINE_URL must start with https://');

/** An optional https:// address from .env, or the fallback. */
function optionalHttps(name: string, value: string | undefined, fallback: string): string {
  const v = (value ?? '').trim().replace(/\/+$/, '') || fallback;
  if (new URL(v).protocol !== 'https:') throw new Error(`${name} must start with https://`);
  return v;
}
// The kickoff call the Add client wizard puts in the "Kickoff booking link" field. Without
// VITE_KICKOFF_CALL_URL it is the project details call.
const kickoffCallUrl = optionalHttps('VITE_KICKOFF_CALL_URL', env.VITE_KICKOFF_CALL_URL, projectCallUrl);
// Where the wizard's "Open PandaDoc", "Open Documenso" and "Open Mercury" links go, to make the
// agreement and the deposit invoice before pasting their links in.
const pandadocUrl = optionalHttps('VITE_PANDADOC_URL', env.VITE_PANDADOC_URL, 'https://app.pandadoc.com');
const documensoUrl = optionalHttps('VITE_DOCUMENSO_URL', env.VITE_DOCUMENSO_URL, 'https://app.documenso.com');
const mercuryUrl = optionalHttps('VITE_MERCURY_URL', env.VITE_MERCURY_URL, 'https://app.mercury.com');

const supportEmail = required('VITE_SUPPORT_EMAIL', env.VITE_SUPPORT_EMAIL);
if (!/^\S+@\S+\.\S+$/.test(supportEmail)) throw new Error('VITE_SUPPORT_EMAIL must be an email address');

export const site = {
  supportEmail,
  brandName,
  ledgerlineUrl: ledgerlineRaw || null,
  brandShortName,
  ownerName,
  ownerFirstName: ownerName.split(/\s+/)[0] ?? ownerName,
  replyBusinessDays: days,
  /** For example "Robin replies within 2 business days." */
  replyPromise: `${ownerName.split(/\s+/)[0]} replies within ${days} business ${days === 1 ? 'day' : 'days'}.`,
  timeZone,
  websiteUrl,
  projectCallUrl,
  discoveryCallUrl,
  kickoffCallUrl,
  pandadocUrl,
  documensoUrl,
  mercuryUrl,
} as const;
