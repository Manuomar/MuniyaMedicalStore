import mongoose from "mongoose";

const PharmacistSchema = new mongoose.Schema(
  {
    name: String,
    qualification: String,
    regNo: String,
    dutyHours: String,
    status: { type: String, default: "On Duty" },
    photoUrl: { type: String, default: "" },
  },
  { _id: false }
);

const SettingsSchema = new mongoose.Schema(
  {
    _key: { type: String, unique: true, default: "main" },
    storeName: String,
    legalName: String,
    tagline: String,
    phone: String,
    whatsapp: String,
    email: String,
    address: String,
    cityStatePin: String,
    timings: String,
    announcement: String,
    announcementOn: Boolean,
    acceptingOrders: Boolean,
    deliveryFee: Number,
    freeDeliveryAbove: Number,
    minOrderValue: Number,
    // UP FSDA 2026 & Drug Licence fields
    licenceHolderName: String,
    licenceHolderAddress: String,
    drugLicense20: String,
    drugLicense20Valid: String,
    drugLicense21: String,
    drugLicense21Valid: String,
    drugLicenseWholesale: String,
    drugLicenseWholesaleValid: String,
    fssaiNo: String,
    fssaiValid: String,
    isHospitalPharmacy: Boolean,
    publicSiteUrl: String,
    stockLastUpdatedAt: Date,
    pharmacists: [PharmacistSchema],
    // Tax & Helpline
    gstin: String,
    pan: String,
    cin: String,
    pvpiHelpline: String,
    // Grievance Officer (E-Commerce Rules 2020 & DPDP Act 2023)
    grievanceName: String,
    grievanceDesignation: String,
    grievanceEmail: String,
    grievancePhone: String,
    grievanceAddress: String,
  },
  { timestamps: true }
);

export default mongoose.models.Settings || mongoose.model("Settings", SettingsSchema);
