import { db } from "../../../../lib/db";
import { userEmail, ok } from "../../../../lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req) {
  const email = await userEmail(req.cookies.get("user")?.value);
  if (!email) {
    return ok({ user: null });
  }

  try {
    const u = await (await db()).findPublicUserByEmail(email);
    const fullName = String(u?.name || "").trim();
    const fallback = email.split("@")[0] || "Account";
    const firstName = (fullName || fallback).split(/\s+/)[0].slice(0, 20);
    return ok({
      user: {
        email,
        name: fullName || fallback,
        firstName,
      },
    });
  } catch {
    const fallback = email.split("@")[0] || "Account";
    return ok({
      user: {
        email,
        name: fallback,
        firstName: fallback.slice(0, 20),
      },
    });
  }
}
