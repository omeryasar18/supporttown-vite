// Anti-fraud rules: detect scam patterns in posts and messages.
import { HttpError } from "./lib/http.js";
import { DAY } from "./constants.js";

export const NEW_ACCOUNT_DAYS = 7;

const RULES = [
  {
    flag: "payment_request",
    regex:
      /\b(send|transfer|wire)\s+(me\s+)?(the\s+|some\s+)?(money|cash|funds|payment)\b|\b(deposit|advance payment|upfront (fee|payment)|processing fee|western union|moneygram|gift ?cards?|bitcoin|btc|crypto|usdt|revolut|paypal)\b/i,
  },
  {
    flag: "financial_details",
    regex: /\b[A-Z]{2}\d{2}(?: ?[A-Z0-9]{4}){3,7}\b|\b(?:\d[ -]?){13,19}\b|\b(iban|swift|bank account|card number|cvv)\b/i,
  },
  {
    flag: "credentials",
    regex: /\b(password|pin code|verification code|sms code|one[- ]time code|otp|login code)\b/i,
  },
  {
    flag: "external_link",
    regex: /(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|net|org|ru|xyz|top|ly|io|me|link)\b/i,
  },
  {
    flag: "off_platform",
    regex: /\b(whats ?app|telegram|signal|viber|wechat)\b/i,
  },
];

export function scanText(text) {
  return RULES.filter((rule) => rule.regex.test(text)).map((rule) => rule.flag);
}

export const isNewAccount = (user) => Date.now() - user.created_at < NEW_ACCOUNT_DAYS * DAY;

// Public content (posts, events, bio): block scam patterns completely
export function assertSafePublicText(text, user) {
  const flags = scanText(text);
  if (flags.includes("payment_request") || flags.includes("financial_details")) {
    throw new HttpError(422, "Help on supportTown is free. Posts can't ask for deposits, payments or bank/card details.");
  }
  if (flags.includes("credentials")) {
    throw new HttpError(422, "Posts can't ask for passwords or verification codes.");
  }
  if (flags.includes("external_link") && isNewAccount(user)) {
    throw new HttpError(422, `New members can't post links during their first ${NEW_ACCOUNT_DAYS} days.`);
  }
  return flags;
}

// Private messages: block credential phishing, flag the rest so the recipient is warned
export function checkMessage(text) {
  const flags = scanText(text);
  if (flags.includes("credentials")) {
    throw new HttpError(422, "For everyone's safety, messages can't ask for passwords, PINs or verification codes.");
  }
  return flags;
}

// Location privacy: store an approximate position (about ±150 m), never the exact one
export function jitter({ lat, lng }) {
  const r = 0.0013;
  return { lat: lat + (Math.random() * 2 - 1) * r, lng: lng + (Math.random() * 2 - 1) * r };
}
