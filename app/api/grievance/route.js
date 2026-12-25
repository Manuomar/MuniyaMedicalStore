import { db } from "../../../lib/db";
import { sameOrigin, limited, fail, ok } from "../../../lib/auth";
import { parseGrievance } from "../../../lib/validate";

export async function POST(req) {
  if (!sameOrigin(req)) return fail("Forbidden", 403);
  if (limited(req, "grievance", 5, 30 * 60e3)) {
    return fail("Too many submissions. Please try again later.", 429);
  }
  const body = await req.json().catch(() => null);
  const parsed = parseGrievance(body);
  if (parsed.error) return fail(parsed.error);

  try {
    const out = await (await db()).createGrievance(parsed.data);
    return ok(
      {
        ok: true,
        ticketNo: out.ticketNo,
        message: "Your grievance has been registered. It will be acknowledged within 48 hours and resolved within 30 days.",
      },
      201
    );
  } catch (err) {
    console.error("Grievance save error:", err?.message || err);
    return fail("Could not save grievance. Please try again.", 500);
  }
}
