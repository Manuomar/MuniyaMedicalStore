import { newId, q } from "./connection";

const mapAgent = (r) =>
  r && {
    _id: r.id,
    name: r.name,
    company: r.company,
    phone: r.phone,
    email: r.email,
    gstin: r.gstin,
    drugLicenseNo: r.drug_license_no,
    address: r.address,
    notes: r.notes,
    active: Boolean(r.active),
    createdAt: r.created_at,
  };

export const listAgents = async () =>
  (await q("SELECT * FROM agents ORDER BY name")).map(mapAgent);

export const getAgent = async (id) =>
  mapAgent((await q("SELECT * FROM agents WHERE id=?", [id]))[0]);

export async function saveAgent(id, d) {
  const aid = id || newId();
  const vals = [
    d.name,
    d.company || "",
    d.phone || "",
    d.email || "",
    d.gstin || "",
    d.drugLicenseNo || "",
    d.address || "",
    d.notes || "",
    d.active !== false ? 1 : 0,
  ];
  if (id) {
    await q(
      `UPDATE agents SET name=?, company=?, phone=?, email=?, gstin=?, drug_license_no=?,
       address=?, notes=?, active=? WHERE id=?`,
      [...vals, aid]
    );
  } else {
    await q(
      `INSERT INTO agents (id,name,company,phone,email,gstin,drug_license_no,address,notes,active)
       VALUES (?,?,?,?,?,?,?,?,?,?)`,
      [aid, ...vals]
    );
  }
  return getAgent(aid);
}

export const removeAgent = (id) => q("DELETE FROM agents WHERE id=?", [id]);
