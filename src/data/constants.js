// Fallback center when location access is unavailable: Ilidža, Sarajevo
export const DEFAULT_LOC = { lat: 43.8297, lng: 18.3107 };
export const DEFAULT_LABEL = "Ilidža, Sarajevo (default location)";

// Must match CATEGORY_KEYS in server/constants.js
export const CATEGORIES = {
  groceries: { label: "Groceries", icon: "🛒" },
  tutoring: { label: "Tutoring", icon: "📚" },
  items: { label: "Items", icon: "📦" },
  environment: { label: "Environment", icon: "🌱" },
  community: { label: "Community", icon: "🏘️" },
  other: { label: "Other", icon: "🤝" },
};

export const POST_TYPES = {
  need: { label: "Need", plural: "Needs", icon: "🙋" },
  idea: { label: "Idea", plural: "Ideas", icon: "💡" },
};

// Explanations for the anti-fraud flags the server attaches to messages
export const FLAG_LABELS = {
  payment_request: "asks for money, a deposit or a payment app",
  financial_details: "contains bank or card details",
  external_link: "contains a link",
  off_platform: "asks to continue the chat on another app",
};

export const REPORT_REASONS = {
  scam: "Scam or fraud (asking for money, bank details…)",
  spam: "Spam or advertising",
  harassment: "Harassment or threats",
  inappropriate: "Inappropriate content",
  other: "Something else",
};
