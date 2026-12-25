import { NextResponse } from "next/server";
import bcrypt from "bcryptjs";
import { db } from "../../../../lib/db";
import {
  signAdmin,
  adminPayload,
  hasJwtSecret,
  safeEqual,
  sameOrigin,
  limited,
  clientIp,
  fail,
  ok,
  NO_STORE,
} from "../../../../lib/auth";
import { fetchRx, uploadMedia, hasCloudinary } from "../../../../lib/files";
import {
  buildExcelWorkbookXml,
  buildGstCsv,
  buildGstr1Json,
  buildGstr3bJson,
  computeGstReport,
} from "../../../../lib/gst";
import {
  cleanStr,
  csvCell,
  formatDateIN,
  isId,
  parseAgent,
  parseProduct,
  parsePurchaseBill,
  parseSettings,
  validateUploadedFile,
} from "../../../../lib/validate";
import {
  GRIEVANCE_STATUSES,
  INQUIRY_STATUSES,
  ORDER_STATUSES,
  RX_STATUSES,
  SAMPLE_OTC_PRODUCTS,
} from "../../../../lib/constants";

function csvResponse(filename, headers, rows) {
  const lines = [
    headers.map(csvCell).join(","),
    ...rows.map((r) => r.map(csvCell).join(",")),
  ].join("\r\n");
  return new Response("\uFEFF" + lines, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="${filename}"`,
      "X-Content-Type-Options": "nosniff",
      ...NO_STORE,
    },
  });
}

export async function GET(req, { params }) {
  const admin = await adminPayload(req);
  if (!admin) return fail("Unauthorized", 401);

  const { res } = await params;
  const store = await db();
  const sp = req.nextUrl.searchParams;

  try {
    if (res === "products") return ok(await store.listProducts({ includeInactive: true }));
    if (res === "product") {
      const id = sp.get("id");
      if (!isId(id)) return fail("Invalid product ID.");
      const p = await store.getProduct(id);
      return p ? ok(p) : fail("Product not found.", 404);
    }
    if (res === "agents") return ok(await store.listAgents());
    if (res === "categories") return ok(await store.listCategories());
    if (res === "category") {
      const id = sp.get("id");
      if (!isId(id)) return fail("Invalid category ID.");
      const c = await store.getCategory(id);
      return c ? ok(c) : fail("Category not found.", 404);
    }
    if (res === "agent") {
      const id = sp.get("id");
      if (!isId(id)) return fail("Invalid agent ID.");
      const a = await store.getAgent(id);
      return a ? ok(a) : fail("Agent not found.", 404);
    }
    if (res === "purchases") return ok(await store.listPurchaseBills());
    if (res === "purchase") {
      const id = sp.get("id");
      if (!isId(id)) return fail("Invalid bill ID.");
      const bill = await store.getPurchaseBill(id);
      return bill ? ok(bill) : fail("Purchase bill not found.", 404);
    }
    if (res === "export-purchases") {
      const list = await store.listPurchaseBills();
      await store.logAudit({ actor: admin.email, action: "EXPORT_PURCHASES_CSV", target: `${list.length} bills`, ip: clientIp(req) });
      return csvResponse(
        `muniya-purchase-bills-${new Date().toISOString().slice(0, 10)}.csv`,
        ["Bill No", "Bill Date", "Supplier / Agent", "Items", "Subtotal", "GST", "Discount", "Total", "Paid", "Status", "Method"],
        list.map((b) => [
          b.billNo,
          b.billDate,
          b.agentName || "Direct",
          (b.items || []).map((i) => `${i.name} (${i.batchNo}) x${i.qty}`).join("; "),
          b.subtotal,
          b.gstAmount,
          b.discount,
          b.total,
          b.paidAmount,
          b.paymentStatus,
          b.paymentMethod,
        ])
      );
    }
    if (res === "orders") {
      return ok(
        await store.listOrders({
          status: sp.get("status") || "All",
          source: sp.get("source") || "All",
          paymentMethod: sp.get("paymentMethod") || "All",
        })
      );
    }
    if (res === "order") {
      const id = sp.get("id");
      if (!isId(id)) return fail("Invalid order ID.");
      const o = await store.getOrder(id);
      return o ? ok(o) : fail("Order not found.", 404);
    }
    if (res === "settings") return ok(await store.getSettings());
    if (res === "grievances") return ok(await store.listGrievances());
    if (res === "inquiries") return ok(await store.listRxInquiries());
    if (res === "audit") return ok(await store.listAuditLogs(200));
    if (res === "h1") {
      return ok(await store.listH1Entries({ from: sp.get("from") || undefined, to: sp.get("to") || undefined }));
    }

    if (res === "rx") {
      const id = sp.get("id");
      const inqId = sp.get("inqId");
      let rxFile;
      if (id && isId(id)) rxFile = (await store.getOrder(id))?.rxFile;
      else if (inqId && isId(inqId)) rxFile = (await store.getRxInquiry(inqId))?.rxFile;
      if (!rxFile?.id) return fail("Prescription not found.", 404);
      const file = await fetchRx(rxFile.id);
      if (!file.ok) return fail("Failed to download file from storage.", 502);
      const ext = rxFile.id.split(".").pop() || "bin";
      const inline = sp.get("inline") === "1" && (rxFile.type === "image/jpeg" || rxFile.type === "image/png");
      await store.logAudit({
        actor: admin.email,
        action: "RX_VIEWED",
        target: id || inqId,
        details: inline ? "Preview" : "Download",
        ip: clientIp(req),
      });
      return new Response(file.body, {
        headers: {
          "Content-Type": rxFile.type,
          "Content-Disposition": `${inline ? "inline" : "attachment"}; filename="prescription.${ext}"`,
          "X-Content-Type-Options": "nosniff",
          "Content-Security-Policy": "sandbox; default-src 'none'",
          ...NO_STORE,
        },
      });
    }

    if (res === "gst-report") {
      const from = cleanStr(sp.get("from"), 10);
      const to = cleanStr(sp.get("to"), 10);
      const [orders, purchases, agents, products, settings] = await Promise.all([
        store.listOrders(),
        store.listPurchaseBills(),
        store.listAgents(),
        store.listProducts({ includeInactive: true }),
        store.getSettings(),
      ]);
      const report = computeGstReport({ orders, purchases, agents, products, settings, from, to });
      return ok(report);
    }

    if (res === "export-gst") {
      const from = cleanStr(sp.get("from"), 10);
      const to = cleanStr(sp.get("to"), 10);
      const fmt = cleanStr(sp.get("format"), 24) || "excel";
      const [orders, purchases, agents, products, settings] = await Promise.all([
        store.listOrders(),
        store.listPurchaseBills(),
        store.listAgents(),
        store.listProducts({ includeInactive: true }),
        store.getSettings(),
      ]);
      const report = computeGstReport({ orders, purchases, agents, products, settings, from, to });
      const tag = `${from || "all"}-to-${to || "all"}`;
      const gstin = report.meta.gstin || "GST";

      await store.logAudit({
        actor: admin.email,
        action: "EXPORT_GST_REPORT",
        target: `${fmt} (${tag})`,
        details: `${report.outputGst.invoiceCount} sales, ${report.inputItc.billCount} purchases, ${report.incomeTax.stockValuation.length} stock SKUs`,
        ip: clientIp(req),
      });

      if (fmt === "gstr1-json") {
        const body = JSON.stringify(buildGstr1Json(report), null, 2);
        return new Response(body, {
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": `attachment; filename="gstr1-${gstin}-${report.meta.filingPeriod}.json"`,
            ...NO_STORE,
          },
        });
      }
      if (fmt === "gstr3b-json") {
        const body = JSON.stringify(buildGstr3bJson(report), null, 2);
        return new Response(body, {
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": `attachment; filename="gstr3b-${gstin}-${report.meta.filingPeriod}.json"`,
            ...NO_STORE,
          },
        });
      }
      if (fmt === "ca-json") {
        const body = JSON.stringify(
          { gstr1: buildGstr1Json(report), gstr3b: buildGstr3bJson(report), report },
          null,
          2
        );
        return new Response(body, {
          headers: {
            "Content-Type": "application/json; charset=utf-8",
            "Content-Disposition": `attachment; filename="ca-gst-incometax-bundle-${tag}.json"`,
            ...NO_STORE,
          },
        });
      }
      if (
        fmt === "sales-csv" ||
        fmt === "purchases-csv" ||
        fmt === "hsn-csv" ||
        fmt === "b2cs-csv" ||
        fmt === "gstr3b-csv" ||
        fmt === "stock-csv" ||
        fmt === "alerts-csv" ||
        fmt === "creditors-csv" ||
        fmt === "debtors-csv"
      ) {
        const kind = fmt.replace("-csv", "");
        return new Response(`\uFEFF${buildGstCsv(report, kind)}`, {
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="ca-${kind}-${tag}.csv"`,
            ...NO_STORE,
          },
        });
      }
      return new Response(buildExcelWorkbookXml(report), {
        headers: {
          "Content-Type": "application/vnd.ms-excel; charset=utf-8",
          "Content-Disposition": `attachment; filename="ca-gst-incometax-workbook-${gstin}-${tag}.xls"`,
          ...NO_STORE,
        },
      });
    }

    if (res === "export-orders") {
      const list = await store.listOrders();
      await store.logAudit({
        actor: admin.email,
        action: "EXPORT_ORDERS_CSV",
        target: `${list.length} orders`,
        ip: clientIp(req),
      });
      return csvResponse(
        `muniya-orders-${new Date().toISOString().slice(0, 10)}.csv`,
        ["Invoice No", "Channel", "Date", "Customer", "Phone", "Email", "Address", "Items", "Subtotal", "Discount", "GST", "Delivery", "Total", "Payment Method", "Payment Status", "Payment Ref", "Cash Received", "Change Returned", "Rx Status", "Status"],
        list.map((o) => [
          o.invoiceNo || o._id,
          o.source === "POS" ? "Counter (POS)" : "Online",
          formatDateIN(o.createdAt, true),
          o.name,
          o.phone,
          o.email,
          o.address,
          (o.items || []).map((i) => `${i.name} x${i.qty}`).join("; "),
          o.subtotal ?? o.total,
          o.discount ?? 0,
          o.gstAmount ?? 0,
          o.deliveryFee ?? 0,
          o.total,
          o.paymentMethod || "COD",
          o.paymentStatus || (o.source === "POS" ? "Paid" : "Pending"),
          o.paymentRef || "",
          o.cashReceived ?? 0,
          o.changeReturned ?? 0,
          o.rxStatus,
          o.status,
        ])
      );
    }

    if (res === "export-h1") {
      const list = await store.listH1Entries({ from: sp.get("from") || undefined, to: sp.get("to") || undefined });
      await store.logAudit({
        actor: admin.email,
        action: "EXPORT_H1_REGISTER",
        target: `${list.length} entries`,
        ip: clientIp(req),
      });
      return csvResponse(
        `muniya-schedule-h1-register-${new Date().toISOString().slice(0, 10)}.csv`,
        ["Sr No", "Supply Date", "Invoice No", "Prescriber Name", "Prescriber Address", "Patient Name", "Patient Address", "Medicine", "Batch No", "Expiry", "Qty", "Verified By Pharmacist"],
        list.map((e) => [
          e.serialNo,
          formatDateIN(e.supplyDate, true),
          e.invoiceNo,
          e.prescriberName,
          e.prescriberAddress,
          e.patientName,
          e.patientAddress,
          e.medicineName,
          e.batchNo,
          e.expiryDate,
          e.qty,
          e.verifiedBy,
        ])
      );
    }

    return fail("Not found", 404);
  } catch (err) {
    console.error("Admin GET error:", err?.message || err);
    return fail("Server error", 500);
  }
}

export async function POST(req, { params }) {
  if (!sameOrigin(req)) return fail("Forbidden", 403);
  const { res } = await params;

  if (res === "login") {
    if (!hasJwtSecret()) {
      return fail("JWT_SECRET is not configured in .env.local (min 32 characters).", 503);
    }
    const b = await req.json().catch(() => null);
    if (!b) return fail("Invalid request");
    const email = String(b.email || "").trim().toLowerCase();
    const password = String(b.password || "");

    if (limited(req, "admin-login", 5, 15 * 60e3, email)) {
      return fail("Too many failed attempts. Please try again in 15 minutes.", 429);
    }

    const envEmail = String(process.env.ADMIN_EMAIL || "").trim().toLowerCase();
    const b64 = String(process.env.ADMIN_PASSWORD_HASH_B64 || "").trim();
    if (!envEmail || !b64) {
      return fail("ADMIN_EMAIL or ADMIN_PASSWORD_HASH_B64 is not set in .env.local.", 503);
    }

    const hash = Buffer.from(b64, "base64").toString("utf8");
    let passOk = false;
    try {
      passOk = hash.startsWith("$2") && (await bcrypt.compare(password, hash));
    } catch {
      passOk = false;
    }
    const emailOk = safeEqual(email, envEmail);

    if (!passOk || !emailOk) {
      try {
        await (await db()).logAudit({
          actor: email || "unknown",
          action: "ADMIN_LOGIN_FAILED",
          target: "admin",
          details: "Invalid credentials",
          ip: clientIp(req),
        });
      } catch {
        // ignore if db not ready
      }
      return fail("Invalid email or password.", 401);
    }

    try {
      await (await db()).logAudit({
        actor: email,
        action: "ADMIN_LOGIN_SUCCESS",
        target: "admin",
        ip: clientIp(req),
      });
    } catch {
      // allow login even if audit write hiccups
    }

    const r = NextResponse.json({ ok: true, email }, { headers: NO_STORE });
    r.cookies.set("session", await signAdmin(email), {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "strict",
      path: "/",
      maxAge: 8 * 3600,
    });
    return r;
  }

  const admin = await adminPayload(req);
  if (!admin) return fail("Unauthorized", 401);

  if (res === "logout") {
    const r = NextResponse.json({ ok: true }, { headers: NO_STORE });
    r.cookies.delete("session");
    return r;
  }

  if (res === "upload") {
    if (!hasCloudinary()) {
      return fail("CLOUDINARY_URL is not configured in .env.local.", 503);
    }
    let f;
    try {
      f = await req.formData();
    } catch {
      return fail("Invalid upload");
    }
    const check = await validateUploadedFile(f.get("file"), "image", 2 * 1024 * 1024);
    if (check.error) return fail(check.error);
    try {
      const url = await uploadMedia(check.data, "muniya-media");
      await (await db()).logAudit({
        actor: admin.email,
        action: "MEDIA_UPLOAD",
        target: url.slice(-40),
        ip: clientIp(req),
      });
      return ok({ ok: true, url });
    } catch (err) {
      console.error("Media upload error:", err?.message || err);
      return fail("Image upload failed.", 502);
    }
  }

  const b = await req.json().catch(() => null);
  if (!b) return fail("Invalid request body");
  const store = await db();
  const ip = clientIp(req);

  try {
    // Helper: automatically register a new custom HSN code inside its category's extraHsn list
    const ensureCategoryHasHsn = async ({ categoryName, hsn, gstRate, label = "" }) => {
      const code = cleanStr(hsn, 12).replace(/[^0-9A-Za-z]/g, "").toUpperCase();
      if (!categoryName || code.length < 4) return false;
      const cats = await store.listCategories();
      const cat = cats.find(
        (c) => String(c.name || "").trim().toLowerCase() === String(categoryName).trim().toLowerCase()
      );
      if (!cat) return false;
      const primaryCode = String(cat.hsn || "3004").trim().toUpperCase();
      if (code === primaryCode) return false;
      const extras = Array.isArray(cat.extraHsn) ? [...cat.extraHsn] : [];
      const existingIdx = extras.findIndex(
        (ex) => String(ex?.code || "").trim().toUpperCase() === code
      );
      if (existingIdx >= 0) {
        if (extras[existingIdx].active !== false) return false; // already active
        extras[existingIdx] = { ...extras[existingIdx], active: true };
      } else {
        extras.push({
          code,
          gst: Number.isFinite(Number(gstRate)) ? Math.max(0, Math.min(100, Number(gstRate))) : 12,
          label: cleanStr(label, 60),
          active: true,
        });
      }
      await store.saveCategory(cat._id, {
        name: cat.name,
        description: cat.description || "",
        parentId: cat.parentId || "",
        hsn: cat.hsn || "3004",
        defaultGst: cat.defaultGst ?? 12,
        defaultSchedule: cat.defaultSchedule || "OTC",
        defaultLowStock: cat.defaultLowStock ?? 10,
        defaultPackUnit: cat.defaultPackUnit || "",
        defaultCountry: cat.defaultCountry || "India",
        extraHsn: extras,
        active: cat.active !== false,
      });
      return true;
    };

    if (res === "products") {
      if (b.remove) {
        if (!isId(b._id)) return fail("Invalid product ID");
        await store.removeProduct(b._id);
        await store.logAudit({ actor: admin.email, action: "PRODUCT_DELETE", target: b._id, ip });
        return ok({ ok: true });
      }
      if (b._id && !isId(b._id)) return fail("Invalid product ID");
      const parsed = parseProduct(b);
      if (parsed.error) return fail(parsed.error);
      if (parsed.data.agentId && !parsed.data.agentName) {
        const ag = await store.getAgent(parsed.data.agentId);
        if (ag) parsed.data.agentName = ag.company ? `${ag.name} (${ag.company})` : ag.name;
      }
      await store.saveProduct(b._id || null, parsed.data);
      let hsnAdded = false;
      if (b.saveHsnToCategory !== false) {
        hsnAdded = await ensureCategoryHasHsn({
          categoryName: parsed.data.category,
          hsn: parsed.data.hsn,
          gstRate: parsed.data.gstRate,
          label: b.hsnLabel || "",
        }).catch(() => false);
      }
      await store.logAudit({
        actor: admin.email,
        action: b._id ? "PRODUCT_UPDATE" : "PRODUCT_CREATE",
        target: parsed.data.name,
        details: `MRP ₹${parsed.data.mrp}, Price ₹${parsed.data.price}, Stock ${parsed.data.stock}, HSN ${parsed.data.hsn}${hsnAdded ? " (added to category)" : ""}, Sch ${parsed.data.schedule}`,
        ip,
      });
      return ok({ ok: true, hsnAdded });
    }

    if (res === "categories") {
      if (b.remove) {
        if (!isId(b._id)) return fail("Invalid category ID.");
        await store.removeCategory(b._id);
        await store.logAudit({ actor: admin.email, action: "CATEGORY_DELETE", target: b._id, ip });
        return ok({ ok: true });
      }
      if (b._id && !isId(b._id)) return fail("Invalid category ID.");
      const out = await store.saveCategory(b._id || null, {
        name: cleanStr(b.name, 60),
        description: cleanStr(b.description, 180),
        parentId: isId(b.parentId) ? b.parentId : "",
        hsn: cleanStr(b.hsn, 12) || "3004",
        defaultGst: b.defaultGst,
        defaultSchedule: cleanStr(b.defaultSchedule, 10) || "OTC",
        defaultLowStock: b.defaultLowStock,
        defaultPackUnit: cleanStr(b.defaultPackUnit, 60),
        defaultCountry: cleanStr(b.defaultCountry, 60) || "India",
        extraHsn: Array.isArray(b.extraHsn) ? b.extraHsn : undefined,
        applyToProducts: Boolean(b.applyToProducts),
        active: b.active !== false,
      });
      if (out.error) return fail(out.error, out.status || 400);
      await store.logAudit({
        actor: admin.email,
        action: b._id ? "CATEGORY_UPDATE" : "CATEGORY_CREATE",
        target: out.category.name,
        details: out.updatedProducts ? `HSN ${out.category.hsn} cascaded to ${out.updatedProducts} product(s)` : "",
        ip,
      });
      return ok({ ok: true, category: out.category, updatedProducts: out.updatedProducts || 0 });
    }

    if (res === "agents") {
      if (b.remove) {
        if (!isId(b._id)) return fail("Invalid agent ID.");
        await store.removeAgent(b._id);
        await store.logAudit({ actor: admin.email, action: "AGENT_DELETE", target: b._id, ip });
        return ok({ ok: true });
      }
      if (b._id && !isId(b._id)) return fail("Invalid agent ID.");
      const parsed = parseAgent(b);
      if (parsed.error) return fail(parsed.error);
      const saved = await store.saveAgent(b._id || null, parsed.data);
      await store.logAudit({
        actor: admin.email,
        action: b._id ? "AGENT_UPDATE" : "AGENT_CREATE",
        target: parsed.data.name,
        details: parsed.data.company || "",
        ip,
      });
      return ok({ ok: true, agent: saved });
    }

    if (res === "purchases") {
      if (b.remove) {
        if (!isId(b._id)) return fail("Invalid bill ID.");
        const removed = await store.removePurchaseBill(b._id);
        if (removed?.error) return fail(removed.error, removed.status || 409);
        if (!removed) return fail("Purchase bill not found.", 404);
        await store.logAudit({ actor: admin.email, action: "PURCHASE_DELETE", target: b._id, ip });
        return ok({ ok: true });
      }
      if (b._id && !isId(b._id)) return fail("Invalid bill ID.");
      const parsed = parsePurchaseBill(b);
      if (parsed.error) return fail(parsed.error);
      if (parsed.data.agentId && !parsed.data.agentName) {
        const ag = await store.getAgent(parsed.data.agentId);
        if (ag) parsed.data.agentName = ag.company ? `${ag.name} (${ag.company})` : ag.name;
      }
      const out = await store.savePurchaseBill(b._id || null, parsed.data);
      if (out.error) return fail(out.error, out.error.includes("not found") ? 404 : 409);
      // Auto-register any new custom HSN codes used in the purchase bill into their categories
      let addedHsnCount = 0;
      for (const item of parsed.data.items) {
        const added = await ensureCategoryHasHsn({
          categoryName: item.category,
          hsn: item.hsn,
          gstRate: item.gstRate,
          label: item.hsnLabel || "",
        }).catch(() => false);
        if (added) addedHsnCount += 1;
      }
      await store.logAudit({
        actor: admin.email,
        action: b._id ? "PURCHASE_UPDATE" : "PURCHASE_CREATE",
        target: parsed.data.billNo,
        details: `₹${parsed.data.total} (${parsed.data.items.length} items, ${parsed.data.paymentStatus}${addedHsnCount ? `, +${addedHsnCount} HSN saved` : ""})`,
        ip,
      });
      return ok({ ok: true, bill: out.bill, addedHsnCount });
    }

    if (res === "counter-sale") {
      const items = Array.isArray(b.items) ? b.items : [];
      if (
        !items.length ||
        items.length > 40 ||
        !items.every(
          (i) =>
            isId(i?.id) &&
            Number.isInteger(i.qty) &&
            i.qty > 0 &&
            i.qty <= 1000 &&
            (!i.sellMode || i.sellMode === "PACK" || i.sellMode === "LOOSE")
        )
      ) {
        return fail("Please add valid items and quantities for the counter sale.");
      }
      const out = await store.createCounterSale(
        {
          name: cleanStr(b.name, 80) || "Walk-in Customer",
          phone: cleanStr(b.phone, 20),
          address: cleanStr(b.address, 260) || "Over-the-Counter Sale",
          discount: Number(b.discount || 0),
          paymentMethod: cleanStr(b.paymentMethod, 20) || "Cash",
          paymentRef: cleanStr(b.paymentRef, 80),
          cashReceived: Number(b.cashReceived || 0),
          prescriberName: cleanStr(b.prescriberName, 100),
          prescriberAddress: cleanStr(b.prescriberAddress, 220),
        },
        items.map((i) => ({ id: i.id, qty: i.qty, sellMode: i.sellMode === "LOOSE" ? "LOOSE" : "PACK" })),
        admin.email
      );
      if (out.error) return fail(out.error);
      await store.logAudit({
        actor: admin.email,
        action: "COUNTER_SALE",
        target: out.invoiceNo,
        details: `₹${out.total} (${items.length} items, ${out.paymentMethod}${out.paymentRef ? ` Ref:${out.paymentRef}` : ""}${out.discount ? `, Disc ₹${out.discount}` : ""})`,
        ip,
      });
      return ok(out, 201);
    }

    if (res === "seed-demo") {
      const added = await store.bulkInsertSampleProducts(SAMPLE_OTC_PRODUCTS);
      await store.logAudit({ actor: admin.email, action: "SEED_DEMO", target: `${added} products`, ip });
      return ok({ ok: true, added });
    }

    if (res === "orders") {
      if (b.remove) {
        if (!isId(b.id)) return fail("Invalid order ID.");
        const out = await store.removeOrder(b.id);
        if (out.error) return fail(out.error);
        await store.logAudit({ actor: admin.email, action: "ORDER_DELETE", target: b.id, ip });
        return ok({ ok: true });
      }
      if (!isId(b.id)) return fail("Invalid order ID");
      if (b.action === "edit-items") {
        const items = Array.isArray(b.items) ? b.items : [];
        if (
          !items.length ||
          items.length > 50 ||
          !items.every(
            (i) =>
              isId(i?.pid) &&
              Number.isInteger(Number(i.qty)) &&
              Number(i.qty) > 0 &&
              Number(i.qty) <= 1000 &&
              (!i.sellMode || i.sellMode === "PACK" || i.sellMode === "LOOSE")
          )
        ) {
          return fail("Please provide valid items and quantities (or cancel the entire order to remove all items).");
        }
        const out = await store.modifyOrderItems(
          b.id,
          items.map((i) => ({
            pid: String(i.pid),
            qty: Number(i.qty),
            sellMode: i.sellMode === "LOOSE" ? "LOOSE" : "PACK",
          })),
          {
            reason: cleanStr(b.reason, 160),
            discount: b.discount,
            actor: admin.email,
          }
        );
        if (out?.error) return fail(out.error, out.status || 400);
        await store.logAudit({
          actor: admin.email,
          action: "ORDER_EDIT_ITEMS",
          target: b.id,
          details: out.summary,
          ip,
        });
        return ok(out);
      }
      if (b.action === "payment") {
        const paymentMethod = cleanStr(b.paymentMethod, 20) || "Cash";
        const paymentStatus = cleanStr(b.paymentStatus, 20) || "Paid";
        const paymentRef = cleanStr(b.paymentRef, 80);
        const changed = await store.updateOrderPayment(b.id, {
          paymentMethod,
          paymentStatus,
          paymentRef,
          actor: admin.email,
        });
        if (!changed) return fail("This order cannot be updated (cancelled or missing).");
        await store.logAudit({
          actor: admin.email,
          action: "ORDER_PAYMENT",
          target: b.id,
          details: `${paymentMethod} (${paymentStatus})${paymentRef ? ` · Ref: ${paymentRef}` : ""}`,
          ip,
        });
        return ok({ ok: true });
      }
      const status = String(b.status || "");
      if (!ORDER_STATUSES.includes(status)) return fail("Invalid status");
      const changed = await store.setStatus(b.id, status, {
        note: cleanStr(b.note, 300),
        actor: admin.email,
      });
      if (!changed) return fail("This order cannot be updated (cancelled or missing).");
      await store.logAudit({
        actor: admin.email,
        action: "ORDER_STATUS",
        target: b.id,
        details: `${status}${b.note ? ` — ${cleanStr(b.note, 120)}` : ""}`,
        ip,
      });
      return ok({ ok: true });
    }

    if (res === "rx-verify") {
      if (!isId(b.id)) return fail("Invalid order ID");
      const rxStatus = String(b.rxStatus || "");
      if (!RX_STATUSES.includes(rxStatus) || rxStatus === "Not Required") {
        return fail("Invalid Rx status");
      }
      const settings = await store.getSettings();
      const verifiedBy =
        cleanStr(b.verifiedBy, 100) ||
        settings?.pharmacists?.[0]?.name ||
        admin.email;
      const out = await store.verifyOrderRx(b.id, {
        rxStatus,
        rxNote: cleanStr(b.rxNote, 400),
        verifiedBy,
        itemBatches: Array.isArray(b.itemBatches) ? b.itemBatches : [],
      });
      if (out.error) return fail(out.error);
      await store.logAudit({
        actor: admin.email,
        action: `RX_${rxStatus.toUpperCase()}`,
        target: b.id,
        details: `By ${verifiedBy}${out.h1Added ? ` (+${out.h1Added} H1 register)` : ""}`,
        ip,
      });
      return ok(out);
    }

    if (res === "settings") {
      const parsed = parseSettings(b);
      if (parsed.error) return fail(parsed.error);
      const section = cleanStr(b.section, 30) || null;
      await store.saveSettings(parsed.data, section);
      await store.logAudit({
        actor: admin.email,
        action: "SETTINGS_UPDATE",
        target: section ? `section:${section}` : parsed.data.storeName,
        details: section === "gst" ? `GSTIN: ${parsed.data.gstin}` : section === "fssai" ? `FSSAI: ${parsed.data.fssaiNo || "blank"}` : `DL20: ${parsed.data.drugLicense20}`,
        ip,
      });
      return ok({ ok: true });
    }

    if (res === "stock-verified") {
      const now = await store.markStockVerified();
      await store.logAudit({
        actor: admin.email,
        action: "STOCK_WEEKLY_VERIFIED",
        target: "UP FSDA Compliance",
        ip,
      });
      return ok({ ok: true, stockLastUpdatedAt: now });
    }

    if (res === "grievances") {
      if (!isId(b.id)) return fail("Invalid grievance ID");
      const status = String(b.status || "");
      if (!GRIEVANCE_STATUSES.includes(status)) return fail("Invalid status");
      const changed = await store.updateGrievance(b.id, {
        status,
        adminNote: cleanStr(b.adminNote, 1000),
      });
      if (!changed) return fail("Grievance not found.", 404);
      await store.logAudit({ actor: admin.email, action: "GRIEVANCE_UPDATE", target: b.id, details: status, ip });
      return ok({ ok: true });
    }

    if (res === "inquiries") {
      if (!isId(b.id)) return fail("Invalid inquiry ID");
      const status = String(b.status || "");
      if (!INQUIRY_STATUSES.includes(status)) return fail("Invalid status");
      const changed = await store.updateRxInquiry(b.id, {
        status,
        adminNote: cleanStr(b.adminNote, 600),
      });
      if (!changed) return fail("Inquiry not found.", 404);
      await store.logAudit({ actor: admin.email, action: "RX_INQUIRY_UPDATE", target: b.id, details: status, ip });
      return ok({ ok: true });
    }

    return fail("Not found", 404);
  } catch (err) {
    console.error("Admin POST error:", err?.message || err);
    return fail("Failed to save data.", 500);
  }
}
