import { cookies } from "next/headers";
import { notFound } from "next/navigation";
import { db, getSafeSettings } from "../../../lib/db";
import { isAdmin, userEmail } from "../../../lib/auth";
import { isId } from "../../../lib/validate";
import ReceiptView from "./ReceiptView";

export const dynamic = "force-dynamic";

export default async function Receipt({ params, searchParams }) {
  const { id } = await params;
  if (!isId(id)) notFound();
  const sp = await searchParams;

  const cookieStore = await cookies();
  const [adminOk, email] = await Promise.all([
    isAdmin(cookieStore.get("session")?.value),
    userEmail(cookieStore.get("user")?.value),
  ]);

  if (!adminOk && !email) notFound();

  const [store, settings] = await Promise.all([db(), getSafeSettings()]);
  const o = await store.getOrder(id);
  if (!o || (!adminOk && o.email !== email)) notFound();

  return (
    <ReceiptView
      order={o}
      settings={settings}
      adminOk={adminOk}
      initialFormat={sp?.format === "thermal" || sp?.format === "a4" ? sp.format : ""}
      autoPrint={sp?.autoprint === "1"}
    />
  );
}
