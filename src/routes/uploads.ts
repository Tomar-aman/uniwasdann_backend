import { Router } from "express";
import fs from "fs";
import path from "path";
import { requireAuth } from "../middleware/auth";
import { uploader, uploadRoot, LIMITS } from "../middleware/upload";
import { badRequest } from "../utils/http";

const r = Router();

// POST /api/uploads?kind=image|document  (multipart field "files", up to 10)
r.post("/", requireAuth, uploader.array("files", 10), async (req, res) => {
  const files = (req.files as Express.Multer.File[]) || [];
  if (!files.length) throw badRequest("No file uploaded");
  const kind = req.query.kind === "document" ? "document" : "image";
  const tooBig = files.find(f => f.size > LIMITS[kind]);
  if (tooBig) {
    files.forEach(f => fs.rm(f.path, () => undefined));
    throw badRequest(`${tooBig.originalname}: max ${LIMITS[kind] / 1024 / 1024} MB`);
  }
  res.status(201).json({
    files: files.map(f => ({
      url: "/uploads/" + path.relative(uploadRoot, f.path).split(path.sep).join("/"),
      name: f.originalname.slice(0, 200),
      size: f.size,
      mimeType: f.mimetype,
    })),
  });
});

export default r;
