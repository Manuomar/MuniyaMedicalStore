import { db } from "../../../../lib/db";
import { userEmail, sameOrigin, limited, fail, ok } from "../../../../lib/auth";
import { cleanStr } from "../../../../lib/validate";

export async function GET(req) {
  const email = await userEmail(req.cookies.get("user")?.value);
  if (!email) return fail("Please sign in first.", 401);

  try {
    const user = await (await db()).findPublicUserByEmail(email);
    return ok({
      email,
      name: user?.name || "",
      phone: user?.phone || "",
      address: user?.address || "",
    });
  } catch {
    return fail("Unable to load profile.", 500);
  }
}

export async function POST(req) {
  if (!sameOrigin(req)) return fail("Forbidden", 403);
  const email = await userEmail(req.cookies.get("user")?.value);
  if (!email) return fail("Please sign in first.", 401);

  if (limited(req, "profile-upd", 15, 15 * 60e3, email)) {
    return fail("Too many profile updates. Please try again later.", 429);
  }

  const body = await req.json().catch(() => null);
  if (!body) return fail("Invalid request body.");

  // Only name and address are editable — email and phone are locked server-side
  const name = cleanStr(body.name, 80);
  const address = cleanStr(body.address, 320);
  if (name.length < 2) return fail("Full name must be at least 2 characters.");

  try {
    const updated = await (await db()).updateUserProfile(email, { name, address });
    return ok({
      ok: true,
      profile: {
        email: updated.email,
        name: updated.name,
        phone: updated.phone || "",
        address: updated.address || "",
      },
    });
  } catch {
    return fail("Could not save profile. Please try again.", 500);
  }
}
