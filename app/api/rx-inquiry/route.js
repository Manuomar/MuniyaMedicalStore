import { db } from "../../../lib/db";
import { sameOrigin, limited, fail, ok, userEmail } from "../../../lib/auth";
import { uploadRx, removeRx, hasCloudinary } from "../../../lib/files";
import { cleanStr, normalizePhone, PHONE_RE, validateUploadedFile } from "../../../lib/validate";
import { POLICY_VERSION } from "../../../lib/constants";

export async function POST(req) {
  if (!sameOrigin(req)) return fail("Forbidden", 403);
  const email = await userEmail(req.cookies.get("user")?.value);
  if (!email) return fail("Please sign in to upload a prescription.", 401);

  if (limited(req, "rx-inq", 6, 30 * 60e3, email)) {
    return fail("Too many requests. Please try again later.", 429);
  }
  if (!hasCloudinary()) {
    return fail("Prescription upload storage is not configured.", 503);
  }

  let f;
  try {
    f = await req.formData();
  } catch {
    return fail("Invalid form data");
  }

  const name = cleanStr(f.get("name"), 80);
  const phone = normalizePhone(f.get("phone"));
  const notes = cleanStr(f.get("notes"), 500);
  const consent = f.get("consent") === "true" || f.get("consent") === "on";

  if (name.length < 2) return fail("Please enter your name.");
  if (!PHONE_RE.test(phone)) return fail("Please enter a valid 10-digit mobile number.");
  if (!consent) return fail("Please accept the DPDP Privacy Notice consent checkbox.");

  const check = await validateUploadedFile(f.get("rxFile"), "rx", 2 * 1024 * 1024);
  if (check.error) return fail(check.error);

  let fileId;
  try {
    fileId = await uploadRx(check.data, check.ext);
    const out = await (await db()).createRxInquiry({
      email,
      name,
      phone,
      notes,
      rxFile: { id: fileId, type: check.type },
      consentAt: new Date(),
      consentVersion: POLICY_VERSION,
    });
    return ok({ ok: true, ticketNo: out.ticketNo }, 201);
  } catch (err) {
    console.error("Rx inquiry error:", err?.message || err);
    if (fileId) await removeRx(fileId).catch(() => {});
    return fail("Could not save request. Please try again.", 500);
  }
}
