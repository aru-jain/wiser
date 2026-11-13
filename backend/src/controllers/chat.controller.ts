import { Response } from "express";

//const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

export const uploadChatFile = async (req: any, res: Response) => {
  if (!req.file?.cloudUrl)
    return res.status(400).send("Upload an image, audio or video file (max 10 MB)");
  res.json({
    url:          req.file.cloudUrl,
    mimeType:     req.file.mimetype,
    originalName: req.file.originalname,
  });
};