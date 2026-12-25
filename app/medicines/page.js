import { cookies } from "next/headers";
import { getPublicStoreData } from "../../lib/db";
import { userEmail } from "../../lib/auth";
import Shop from "../Shop";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Medicines & Healthcare Catalog — Muniya Medical Store",
  description:
    "Browse OTC essentials, prescription medicines, healthcare devices, and upload prescriptions for registered pharmacist verification.",
};

export default async function MedicinesPage({ searchParams }) {
  const sp = await searchParams;
  const [{ products, settings, categories, dbError }, email] = await Promise.all([
    getPublicStoreData(),
    cookies().then((c) => userEmail(c.get("user")?.value)),
  ]);

  return (
    <Shop
      products={products}
      settings={settings}
      categories={categories}
      customerEmail={email}
      dbError={dbError}
      initialCategory={typeof sp?.category === "string" ? sp.category : "All"}
      initialQuery={typeof sp?.q === "string" ? sp.q : ""}
      openRxOnLoad={sp?.rx === "1"}
    />
  );
}
