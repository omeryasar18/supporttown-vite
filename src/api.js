// fetch wrapper for the supportTown API
import { translate, translateError } from "./i18n/index.js";

export class ApiError extends Error {
  constructor(status, serverMessage) {
    super(serverMessage ? translateError(serverMessage) : translate("common.serverDown"));
    this.status = status;
    this.serverMessage = serverMessage ?? ""; // English text from the server, for comparisons
  }
}

async function request(method, url, body) {
  const res = await fetch(url, {
    method,
    credentials: "same-origin",
    headers: {
      "X-Requested-With": "supportTown", // required by the server (CSRF protection)
      ...(body !== undefined ? { "Content-Type": "application/json" } : {}),
    },
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  let data = null;
  try {
    data = await res.json();
  } catch {
    /* empty body */
  }
  if (!res.ok) throw new ApiError(res.status, data?.error);
  return data;
}

export const api = {
  get: (url) => request("GET", url),
  post: (url, body = {}) => request("POST", url, body),
  patch: (url, body = {}) => request("PATCH", url, body),
  del: (url) => request("DELETE", url),
};
