import { randomInt } from "node:crypto";
import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import nodemailer from "nodemailer";
import { db } from "../../../../lib/db";
import { signUser, hasJwtSecret, sameOrigin, limited, fail, NO_STORE } from "../../../../lib/auth";
import { cleanStr, isEmail, normalizePhone, PHONE_RE } from "../../../../lib/validate";
import { POLICY_VERSION } from "../../../../lib/constants";

async function setUserCookie(res, email) {
  res.cookies.set("user", await signUser(email), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: 7 * 86400,
  });
  return res;
}

export async function POST(req, { params }) {
  if (!sameOrigin(req)) return fail("Forbidden", 403);
  const { step } = await params;

  if (step === "logout") {
    const r = NextResponse.json({ ok: true }, { headers: NO_STORE });
    r.cookies.delete("user");
    return r;
  }

  const b = (await req.json().catch(() => null)) || {};
  const email = String(b.email || "").trim().toLowerCase();
  if (!isEmail(email)) return fail("Please enter a valid email address.");

  if (!hasJwtSecret()) {
    return fail("Server authentication is not configured (JWT_SECRET missing in .env.local).", 503);
  }

  const store = await db();

  // --- 1. Email + Password Registration ---
  if (step === "register") {
    if (limited(req, "user-reg", 6, 15 * 60e3, email)) {
      return fail("Too many signup attempts. Please try again in 15 minutes.", 429);
    }
    const name = cleanStr(b.name, 80);
    const phone = normalizePhone(b.phone);
    const password = String(b.password || "");
    const consent = b.consent === true || b.consent === "true";

    if (name.length < 2) return fail("Please enter your full name.");
    if (phone && !PHONE_RE.test(phone)) return fail("Please enter a valid 10-digit mobile number.");
    if (password.length < 8 || password.length > 128) {
      return fail("Password must be at least 8 characters.");
    }
    if (!consent) return fail("Please accept the DPDP Privacy Notice consent checkbox.");

    const existing = await store.findUserByEmail(email);
    if (existing) {
      return fail("This email is already registered. Please sign in.", 409);
    }

    const passwordHash = await bcrypt.hash(password, 12);
    await store.createUser({
      name,
      email,
      phone,
      passwordHash,
      consentAt: new Date(),
      consentVersion: POLICY_VERSION,
    });

    const r = NextResponse.json({ ok: true, email }, { status: 201, headers: NO_STORE });
    return setUserCookie(r, email);
  }

  // --- 2. Email + Password Login ---
  if (step === "password") {
    if (limited(req, "user-pw", 10, 15 * 60e3, email)) {
      return fail("Too many failed attempts. Please try again in 15 minutes.", 429);
    }
    const password = String(b.password || "");
    if (!password) return fail("Please enter your password.");

    const user = await store.findUserByEmail(email);
    const hash = user?.passwordHash || "";
    const okPass = hash.startsWith("$2") && (await bcrypt.compare(password, hash));
    if (!okPass) {
      return fail("Invalid email or password.", 401);
    }

    const r = NextResponse.json({ ok: true, email }, { headers: NO_STORE });
    return setUserCookie(r, email);
  }

  // --- 3. Gmail / Email OTP Send ---
  if (step === "send") {
    if (limited(req, "otp-send", 5, 15 * 60e3, email)) {
      return fail("Too many OTP requests. Please try again in 15 minutes.", 429);
    }
    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
      return fail(
        "Email OTP is not configured yet (set GMAIL_USER / GMAIL_APP_PASSWORD in .env.local). Please sign in using Email & Password.",
        503
      );
    }
    const old = await store.otpGet(email);
    const sentAt = old?.sentAt || old?.sent_at;
    if (sentAt && Date.now() - new Date(sentAt).getTime() < 60e3) {
      return fail("Please wait 1 minute before requesting another OTP.", 429);
    }

    const otp = String(randomInt(100000, 1000000));
    await store.otpSave(email, await bcrypt.hash(otp, 10));

    try {
      const settings = await store.getSettings();
      const brand = settings?.storeName || "Muniya Medical Store";
      await nodemailer
        .createTransport({
          service: "gmail",
          auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
        })
        .sendMail({
          from: `"${brand}" <${process.env.GMAIL_USER}>`,
          to: email,
          subject: `${brand} — Login OTP`,
          text: `Hello,\n\nYour ${brand} login OTP is: ${otp}\n\nThis code is valid for 5 minutes. Do not share it with anyone.`,
        });
    } catch {
      await store.otpDelete(email);
      return fail("Failed to send OTP email. Please try again.", 500);
    }
    return NextResponse.json({ ok: true }, { headers: NO_STORE });
  }

  // --- 4. Gmail / Email OTP Verify ---
  if (step === "verify") {
    if (limited(req, "otp-verify", 15, 15 * 60e3, email)) {
      return fail("Too many attempts. Please try again in 15 minutes.", 429);
    }
    const otp = String(b.otp || "").replace(/\D/g, "");
    if (otp.length !== 6) return fail("Please enter the 6-digit OTP.");
    const rec = await store.otpTry(email);
    if (!rec || !(await bcrypt.compare(otp, rec.hash))) {
      return fail("Invalid or expired OTP.", 401);
    }
    if (!(await store.otpUse(email, rec.hash))) {
      return fail("This OTP has already been used.", 401);
    }
    const r = NextResponse.json({ ok: true, email }, { headers: NO_STORE });
    return setUserCookie(r, email);
  }

  return fail("Not found", 404);
}
