import { db } from "../../../lib/db";
import { sameOrigin, limited, fail, ok, userEmail } from "../../../lib/auth";
import { uploadRx, removeRx, hasCloudinary } from "../../../lib/files";
import { cleanStr, isId, normalizePhone, PHONE_RE, validateUploadedFile } from "../../../lib/validate";
import { POLICY_VERSION, SCHEDULES } from "../../../lib/constants";

export async function POST(req) {
  if (!sameOrigin(req)) return fail("Forbidden", 403);

  const email = await userEmail(req.cookies.get("user")?.value);
  if (!email) return fail("Please sign in to place an order.", 401);

  if (limited(req, "order", 8, 15 * 60e3, email)) {
    return fail("Too many order requests. Please try again later.", 429);
  }

  let f, list;
  try {
    f = await req.formData();
    list = JSON.parse(String(f.get("items") || "[]"));
  } catch {
    return fail("Invalid order request");
  }

  const name = cleanStr(f.get("name"), 80);
  const phone = normalizePhone(f.get("phone"));
  const address = cleanStr(f.get("address"), 320);
  const prescriberName = cleanStr(f.get("prescriberName"), 100);
  const prescriberAddress = cleanStr(f.get("prescriberAddress"), 220);
  const consent = f.get("consent") === "true" || f.get("consent") === "on";

  if (name.length < 2) return fail("Please enter your full name.");
  if (!PHONE_RE.test(phone)) return fail("Please enter a valid 10-digit Indian mobile number.");
  if (address.length < 8) return fail("Please enter your complete delivery address.");
  if (!consent) return fail("Please accept the DPDP Privacy Notice consent checkbox.");

  if (
    !Array.isArray(list) ||
    !list.length ||
    list.length > 25 ||
    !list.every((i) => isId(i?.id) && Number.isInteger(i.qty) && i.qty > 0 && i.qty <= 10) ||
    new Set(list.map((i) => i.id)).size !== list.length
  ) {
    return fail("Invalid cart items");
  }

  const store = await db();
  const settings = await store.getSettings();
  if (settings && settings.acceptingOrders === false) {
    return fail("The store is temporarily not accepting online orders.", 503);
  }

  const found = await store.getProducts(list.map((i) => i.id));
  if (found.length !== list.length) return fail("One or more products were not found.");

  // Enforce Schedule X prohibition server-side
  const blocked = found.find((p) => !SCHEDULES[p.schedule || (p.rx ? "H" : "OTC")]?.onlineAllowed);
  if (blocked) {
    return fail(`${blocked.name} (Schedule X) cannot be sold online.`);
  }

  const needsRx = found.some((p) => (p.schedule || (p.rx ? "H" : "OTC")) !== "OTC");
  const needsH1 = found.some((p) => p.schedule === "H1");

  let rxFile;
  if (needsRx) {
    if (!hasCloudinary()) {
      return fail("Prescription upload storage is not configured (CLOUDINARY_URL missing).", 503);
    }
    if (needsH1 && prescriberName.length < 2) {
      return fail("Doctor / prescriber name is required for Schedule H1 medicines.");
    }
    const check = await validateUploadedFile(f.get("rxFile"), "rx", 2 * 1024 * 1024);
    if (check.error) return fail(check.error);
    rxFile = check;
  }

  let fileId;
  try {
    if (rxFile) fileId = await uploadRx(rxFile.data, rxFile.ext);
    const out = await store.createOrder(
      {
        email,
        name,
        phone,
        address,
        prescriberName,
        prescriberAddress,
        consentVersion: POLICY_VERSION,
        rxFile: fileId ? { id: fileId, type: rxFile.type } : undefined,
      },
      list,
      settings
    );
    if (out.error) {
      if (fileId) await removeRx(fileId).catch(() => {});
      return fail(out.error);
    }
    return ok(out, 201);
  } catch (err) {
    console.error("Order create error:", err?.message || err);
    if (fileId) await removeRx(fileId).catch(() => {});
    return fail("Could not save order. Please try again.", 500);
  }
}
