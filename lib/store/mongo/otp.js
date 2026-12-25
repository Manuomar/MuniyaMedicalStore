import Otp from "./models/Otp";

export const otpGet = (email) => Otp.findOne({ email }).lean();

export const otpSave = (email, hash) =>
  Otp.updateOne(
    { email },
    {
      hash,
      tries: 0,
      sentAt: new Date(),
      expireAt: new Date(Date.now() + 5 * 60e3),
    },
    { upsert: true }
  );

export const otpDelete = (email) => Otp.deleteOne({ email });

export const otpTry = (email) =>
  Otp.findOneAndUpdate(
    { email, tries: { $lt: 5 }, expireAt: { $gt: new Date() } },
    { $inc: { tries: 1 } }
  ).lean();

export const otpUse = async (email, hash) =>
  (await Otp.deleteOne({ email, hash })).deletedCount === 1;
