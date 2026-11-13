import { Request, Response } from "express";
import { Story } from "../models/Story";
import { User } from "../models/User";

//const BASE_URL = process.env.BASE_URL || "http://localhost:3000";

export const uploadStory = async (req: any, res: any) => {
  if (!req.file?.cloudUrl)
    return res.status(400).send("Upload an image, audio or video file (max 10 MB)");
  const user = await User.findById(req.body.userId);
  if (!user) return res.status(404).send("User not found");
  const story = await Story.create({
    userId:   req.body.userId,
    username: user.username ?? "",
    mediaUrl: req.file.cloudUrl,
    mimeType: req.file.mimetype,
    caption:  req.body.caption || "",
  });
  res.json(story);
};

export const getStories = async (_req: Request, res: Response) => {
  const stories      = await Story.find().sort({ createdAt: -1 });
  const allViewerIds = [...new Set(stories.flatMap((s: any) => s.viewers as string[]))];
  const viewerUsers  = await User.find({ _id: { $in: allViewerIds } });
  const viewerMap: Record<string, string> = {};
  viewerUsers.forEach((u: any) => {
    viewerMap[u._id.toString()] = u.username ?? "Unknown";
  });
  const grouped: Record<string, any> = {};
  stories.forEach((s: any) => {
    if (!grouped[s.userId])
      grouped[s.userId] = { userId: s.userId, username: s.username, stories: [] };
    grouped[s.userId].stories.push({
      _id: s._id, mediaUrl: s.mediaUrl, mimeType: s.mimeType,
      caption: s.caption, viewers: s.viewers,
      viewerDetails: (s.viewers as string[]).map((vid: string) => ({
        userId: vid, username: viewerMap[vid] ?? "Unknown",
      })),
      createdAt: s.createdAt,
    });
  });
  res.json(Object.values(grouped));
};

export const viewStory = async (req: any, res: any) => {
  await Story.findByIdAndUpdate(
    req.params.id,
    { $addToSet: { viewers: req.body.userId } }
  );
  res.json({ ok: true });
};

export const deleteStory = async (req: any, res: any) => {
  const story = await Story.findById(req.params.id) as any;
  if (!story)                           return res.status(404).send("Story not found");
  if (story.userId !== req.body.userId) return res.status(403).send("Not allowed");
  await Story.findByIdAndDelete(req.params.id);
  res.json({ ok: true });
};