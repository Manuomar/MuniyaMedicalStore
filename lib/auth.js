import { timingSafeEqual } from "node:crypto";
import { SignJWT, jwtVerify } from "jose";

export const hasJwtSecret = () =>
  typeof process.env.JWT_SECRET === "string" && process.env.JWT_SECRET.length >= 32;

const getKey = () => {
  const s = process.env.JWT_SECRET;
  if (!s || s.length < 32) {
    throw new Error("JWT_SECRET must be at least 32 characters long.");
  }
  return new TextEncoder().encode(s);
};

export function safeEqual(a, b) {
  const ba = Buffer.from(String(a ?? ""), "utf8");
  const bb = Buffer.from(String(b ?? ""), "utf8");
  if (ba.length !== bb.length) {
    timingSafeEqual(ba, ba); // keep work balanced
    return false;
  }
  return timingSafeEqual(ba, bb);
}

export const signAdmin = (email) =>
  new SignJWT({ role: "admin", email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("8h")
    .sign(getKey());

export async function adminPayload(reqOrToken) {
  if (!hasJwtSecret()) return null;
  try {
    const token =
      typeof reqOrToken === "string"
        ? reqOrToken
        : reqOrToken?.cookies?.get?.("session")?.value;
    if (!token) return null;
    const { payload } = await jwtVerify(token, getKey(), { algorithms: ["HS256"] });
    return payload.role === "admin" ? payload : null;
  } catch {
    return null;
  }
}

export async function isAdmin(reqOrToken) {
  return Boolean(await adminPayload(reqOrToken));
}

export const signUser = (email) =>
  new SignJWT({ role: "user", email })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("7d")
    .sign(getKey());

export async function userEmail(token) {
  if (!hasJwtSecret() || !token) return null;
  try {
    const { payload } = await jwtVerify(token, getKey(), { algorithms: ["HS256"] });
    return payload.role === "user" && typeof payload.email === "string"
      ? payload.email
      : null;
  } catch {
    return null;
  }
}

// CSRF defense: Origin/Referer host must match request Host
export function sameOrigin(req) {
  const host = req.headers.get("x-forwarded-host") || req.headers.get("host");
  if (!host) return false;
  const origin = req.headers.get("origin");
  if (origin) {
    try {
      return new URL(origin).host === host;
    } catch {
      return false;
    }
  }
  const referer = req.headers.get("referer");
  if (referer) {
    try {
      return new URL(referer).host === host;
    } catch {
      return false;
    }
  }
  return false;
}

export function clientIp(req) {
  const cf = req.headers.get("cf-connecting-ip");
  if (cf) return cf.trim().slice(0, 64);
  const fwd = req.headers.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim().slice(0, 64);
  const real = req.headers.get("x-real-ip");
  if (real) return real.trim().slice(0, 64);
  return "local";
}

// Memory rate limiter with pruning (swap to Upstash Redis for multi-instance prod)
const hits = (globalThis.__muniyaHits ??= new Map());
let lastPrune = 0;

export function limited(req, name, max, ms = 15 * 60e3, extraKey = "") {
  const now = Date.now();
  if (now - lastPrune > 5 * 60e3 || hits.size > 5000) {
    for (const [k, arr] of hits.entries()) {
      const alive = arr.filter((t) => now - t < 60 * 60e3);
      if (alive.length) hits.set(k, alive);
      else hits.delete(k);
    }
    lastPrune = now;
  }
  const key = `${name}:${clientIp(req)}:${String(extraKey).toLowerCase().slice(0, 80)}`;
  const list = (hits.get(key) || []).filter((t) => now - t < ms);
  if (list.length >= max) {
    hits.set(key, list);
    return true;
  }
  list.push(now);
  hits.set(key, list);
  return false;
}

export const NO_STORE = {
  "Cache-Control": "no-store, no-cache, must-revalidate, private",
  Pragma: "no-cache",
};

export const fail = (error, status = 400) =>
  Response.json({ error }, { status, headers: NO_STORE });

export const ok = (data, status = 200) =>
  Response.json(data, { status, headers: NO_STORE });
