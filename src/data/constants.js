// Fallback center when location access is unavailable: Ilidža, Sarajevo
export const DEFAULT_LOC = { lat: 43.8297, lng: 18.3107 };

// Must match CATEGORY_KEYS in server/constants.js. Labels: "cat.<key>" in src/i18n
export const CATEGORIES = {
  groceries: { icon: "🛒" },
  tutoring: { icon: "📚" },
  items: { icon: "📦" },
  environment: { icon: "🌱" },
  community: { icon: "🏘️" },
  other: { icon: "🤝" },
};

// Labels: "type.need", "type.needs", ... in src/i18n
export const POST_TYPES = {
  need: { icon: "🙋" },
  idea: { icon: "💡" },
};

// Anti-fraud flags the server attaches to messages. Explanations: "flag.<key>" in src/i18n
export const FLAG_KEYS = ["payment_request", "financial_details", "external_link", "off_platform"];

// Must match REASONS in server/routes/reports.js. Labels: "report.reason.<key>" in src/i18n
export const REPORT_REASONS = ["scam", "spam", "harassment", "inappropriate", "other"];
