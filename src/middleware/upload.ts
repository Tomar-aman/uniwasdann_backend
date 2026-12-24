import multer from "multer";
import path from "path";
import fs from "fs";
import crypto from "crypto";
import { env } from "../config/env";
import { badRequest } from "../utils/http";

export const IMAGE_TYPES: Record<string, string> = { "image/jpeg": ".jpg", "image/png": ".png", "image/webp": ".webp" };
export const DOC_TYPES: Record<string, string> = {
  "application/pdf": ".pdf",
  "application/msword": ".doc",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document": ".docx",
};
export const LIMITS = { image: 5 * 1024 * 1024, document: 10 * 1024 * 1024 };

export const uploadRoot = path.resolve(env.uploadDir);

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    const d = new Date();
    const dir = path.join(uploadRoot, String(d.getFullYear()), String(d.getMonth() + 1).padStart(2, "0"));
    fs.mkdirSync(dir, { recursive: true });
    cb(null, dir);
  },
  filename(_req, file, cb) {
    const ext = IMAGE_TYPES[file.mimetype] || DOC_TYPES[file.mimetype];
    cb(null, crypto.randomBytes(16).toString("hex") + ext);
  },
});

export const uploader = multer({
  storage,
  limits: { fileSize: LIMITS.document, files: 10 },
  fileFilter(req, file, cb) {
    const kind = req.query.kind === "document" ? "document" : "image";
    const ok = kind === "image" ? IMAGE_TYPES[file.mimetype] : DOC_TYPES[file.mimetype];
    if (!ok) return cb(badRequest(kind === "image" ? "Only JPG, PNG or WEBP images are allowed" : "Only PDF or Word documents are allowed"));
    cb(null, true);
  },
});
