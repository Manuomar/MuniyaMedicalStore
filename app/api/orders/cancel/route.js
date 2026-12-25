import { db } from "../../../../lib/db";
import { userEmail, sameOrigin, limited, fail, ok } from "../../../../lib/auth";
import { cleanStr, isId } from "../../../../lib/validate";

export async function POST(req) {
  if (!sameOrigin(req)) return fail("Forbidden", 403);

  const email = await userEmail(req.cookies.get("user")?.value);
  if (!email) return fail("Please sign in first.", 401);

  if (limited(req, "order-cancel", 10, 15 * 60e3, email)) {
    return fail("Too many cancellation requests. Please try again later.", 429);
  }

  const body = await req.json().catch(() => null);
  const id = String(body?.id || "");
  if (!isId(id)) return fail("Invalid order ID.");

  const reason = cleanStr(body?.reason, 160);
  const store = await db();
  const order = await store.getOrder(id);
  if (!order || order.email !== email) {
    return fail("Order not found.", 404);
  }
  if (order.status === "Cancelled") {
    return fail("This order is already cancelled.");
  }
  if (!["Pending", "Awaiting Rx"].includes(order.status)) {
    return fail(
      `This order is already "${order.status}" and cannot be cancelled online. Please call the store.`
    );
  }

  const note = `Cancelled by customer${reason ? `: ${reason}` : ""}`;
  const changed = await store.setStatus(id, "Cancelled", { note, actor: `customer:${email}` });
  if (!changed) return fail("Could not cancel this order. Please contact the store.");

  await store.logAudit({
    actor: email,
    action: "CUSTOMER_ORDER_CANCEL",
    target: order.invoiceNo || id,
    details: reason || "Cancelled by customer before packing",
    ip: "customer",
  });

  return ok({ ok: true, status: "Cancelled" });
}
