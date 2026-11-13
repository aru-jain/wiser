import multer from "multer";
import { v2 as cloudinary } from "cloudinary";
import { Response, NextFunction, RequestHandler } from "express";

const memory = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 },                          // 10 MB
  fileFilter: (_req, file, cb) => cb(null, /^(image|audio|video)\//.test(file.mimetype)),
});

function uploadToCloud(req: any, res: Response, next: NextFunction) {
  if (!req.file) return next();
  const stream = cloudinary.uploader.upload_stream(
    { folder: "wiser", resource_type: "auto" },
    (err, result) => {
      if (err || !result) {
        console.error("cloud upload failed:", err?.message);
        res.status(502).json({ error: "Upload failed" });
        return;
      }
      req.file.cloudUrl = result.secure_url;
      next();
    }
  );
  stream.end(req.file.buffer);
}

export const upload = {
  single: (field: string): RequestHandler[] => [memory.single(field), uploadToCloud],
};