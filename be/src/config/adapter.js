import { v2 as cloudinary } from "cloudinary";
import { AppError } from "../utils/errors.js";

export function adapters(env = process.env) {
  cloudinary.config({
    cloud_name: env.CLOUDINARY_CLOUD_NAME,
    api_key: env.CLOUDINARY_API_KEY,
    api_secret: env.CLOUDINARY_API_SECRET,
  });
  const images = {
    upload: (buffer) =>
      new Promise((resolve, reject) => {
        if (!env.CLOUDINARY_CLOUD_NAME)
          return reject(new AppError(503, "Image storage is not configured"));
        cloudinary.uploader
          .upload_stream({ folder: "classifieds" }, (error, r) =>
            error ? reject(error) : resolve({ publicId: r.public_id, url: r.secure_url }))
          .end(buffer);
      }),
    destroy: (publicId) => cloudinary.uploader.destroy(publicId),
  };

  return {
    images,
    verifyEmail: Boolean(env.BREVO_API_KEY),
    email: {
      send: async (to, code) => {
        if (!env.BREVO_API_KEY || !env.MAIL_FROM)
          throw new AppError(502, "Failed to send verification email");
        let res;
        try {
          res = await fetch("https://api.brevo.com/v3/smtp/email", {
            method: "POST",
            headers: {
              accept: "application/json",
              "content-type": "application/json",
              "api-key": env.BREVO_API_KEY,
            },
            body: JSON.stringify({
              sender: { email: env.MAIL_FROM },
              to: [{ email: to }],
              subject: "Verify your marketplace account",
              textContent: `Your code is ${code}. It expires in ten minutes.`,
            }),
          });
        } catch {
          throw new AppError(502, "Failed to send verification email");
        }
        if (!res.ok) throw new AppError(502, "Failed to send verification email");
      },
    },
  };
}
