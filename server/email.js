import { HttpError } from "./lib/http.js";

export function isEmailConfigured() {
  if (!process.env.RESEND_API_KEY || !process.env.EMAIL_FROM || !process.env.APP_URL) return false;
  try {
    const appUrl = new URL(process.env.APP_URL);
    return appUrl.protocol === "https:" || appUrl.hostname === "localhost";
  } catch {
    return false;
  }
}

export function assertEmailConfigured() {
  if (!isEmailConfigured()) {
    throw new HttpError(503, "Email verification is not configured. Please contact support.");
  }
}

// `npm run dev` without Resend settings: new accounts are verified right away
// so sign-up can be tried locally. Never active in production (npm start).
export const skipEmailVerification = () => process.env.SUPPORTTOWN_DEV === "1" && !isEmailConfigured();

export async function sendVerificationEmail({ email, name, token }) {
  assertEmailConfigured();
  const appUrl = new URL(process.env.APP_URL);
  const verificationUrl = new URL(`/#/verify/${encodeURIComponent(token)}`, appUrl);
  let response;
  try {
    response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${process.env.RESEND_API_KEY}`,
        "Content-Type": "application/json",
      },
      signal: AbortSignal.timeout(10000),
      body: JSON.stringify({
        from: process.env.EMAIL_FROM,
        to: [email],
        subject: "Verify your supportTown email",
        text: `Hi ${name},\n\nVerify your email address to activate your supportTown account:\n${verificationUrl}\n\nThis link expires in 24 hours. If you did not create an account, you can ignore this email.`,
        html: `<p>Hi ${escapeHtml(name)},</p><p>Verify your email address to activate your supportTown account.</p><p><a href="${escapeHtml(verificationUrl.href)}">Verify my email</a></p><p>This link expires in 24 hours. If you did not create an account, you can ignore this email.</p>`,
      }),
    });
  } catch {
    throw new HttpError(502, "We couldn't send the verification email. Please try again.");
  }

  if (!response.ok) {
    throw new HttpError(502, "We couldn't send the verification email. Please try again.");
  }
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[char]);
}
