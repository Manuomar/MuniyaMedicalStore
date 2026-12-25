import { db } from "../../../../lib/db";
import { userEmail, fail, NO_STORE } from "../../../../lib/auth";

// DPDP Act 2023 — Data Principal right to access/export their own data
export async function GET(req) {
  const email = await userEmail(req.cookies.get("user")?.value);
  if (!email) return fail("Login required", 401);

  try {
    const orders = await (await db()).ordersFor(email);
    const exportData = {
      exportedAt: new Date().toISOString(),
      email,
      note: "Statutory records (GST invoices & Schedule H1 register entries) are retained as required by Indian law.",
      orders: orders.map((o) => ({
        invoiceNo: o.invoiceNo,
        date: o.createdAt,
        name: o.name,
        phone: o.phone,
        address: o.address,
        status: o.status,
        rxStatus: o.rxStatus,
        subtotal: o.subtotal,
        gstAmount: o.gstAmount,
        deliveryFee: o.deliveryFee,
        total: o.total,
        items: o.items,
        consentAt: o.consentAt,
        consentVersion: o.consentVersion,
      })),
    };
    return new Response(JSON.stringify(exportData, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": 'attachment; filename="my-muniya-data.json"',
        "X-Content-Type-Options": "nosniff",
        ...NO_STORE,
      },
    });
  } catch {
    return fail("Data export fail hua", 500);
  }
}
