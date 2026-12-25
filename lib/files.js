import { v2 as cloudinary } from "cloudinary";
import { randomUUID } from "node:crypto";

export const hasCloudinary = () =>
  Boolean(process.env.CLOUDINARY_URL && process.env.CLOUDINARY_URL.startsWith("cloudinary://"));

const rxOpts = { resource_type: "raw", type: "authenticated" };

function ensureConfigured() {
  if (!hasCloudinary()) {
    throw new Error("CLOUDINARY_URL environment variable is not configured.");
  }
}

export function uploadRx(data, ext) {
  ensureConfigured();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      { ...rxOpts, public_id: `muniya-rx/${randomUUID()}.${ext}` },
      (err, res) => (err ? reject(err) : resolve(res.public_id))
    );
    stream.end(data);
  });
}

export function uploadMedia(data, folder = "muniya-media") {
  ensureConfigured();
  return new Promise((resolve, reject) => {
    const stream = cloudinary.uploader.upload_stream(
      {
        folder,
        public_id: randomUUID(),
        resource_type: "image",
        transformation: [{ width: 900, height: 900, crop: "limit", quality: "auto" }],
      },
      (err, res) => (err ? reject(err) : resolve(res.secure_url))
    );
    stream.end(data);
  });
}

export const removeRx = (id) => {
  if (!hasCloudinary() || !id) return Promise.resolve();
  return cloudinary.uploader.destroy(id, rxOpts);
};

// Signed private URL generated & fetched only on the server; never exposed to browsers
export function fetchRx(id) {
  ensureConfigured();
  const url = cloudinary.utils.private_download_url(id, "", {
    ...rxOpts,
    expires_at: Math.floor(Date.now() / 1000) + 60,
  });
  return fetch(url);
}
