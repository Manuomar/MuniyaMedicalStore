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
    active: r.active !== false,
    createdAt: r.created_at,
  };

export const listAgents = async () =>
  (await q("SELECT * FROM agents ORDER BY name")).map(mapAgent);

export const getAgent = async (id) =>
  mapAgent((await q("SELECT * FROM agents WHERE id=$1", [id]))[0]);

export async function saveAgent(id, d) {
  const aid = id || newId();
  const vals = [
    aid,
    d.name,
    d.company || "",
    d.phone || "",
    d.email || "",
    d.gstin || "",
    d.drugLicenseNo || "",
    d.address || "",
    d.notes || "",
    d.active !== false,
  ];
  await q(
    id
      ? `UPDATE agents SET name=$2, company=$3, phone=$4, email=$5, gstin=$6, drug_license_no=$7,
         address=$8, notes=$9, active=$10 WHERE id=$1`
      : `INSERT INTO agents (id,name,company,phone,email,gstin,drug_license_no,address,notes,active)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
    vals
  );
  return getAgent(aid);
}

export const removeAgent = (id) => q("DELETE FROM agents WHERE id=$1", [id]);
