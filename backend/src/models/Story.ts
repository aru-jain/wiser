import mongoose from "mongoose";

const storySchema = new mongoose.Schema({
  userId:    { type: String, required: true },
  username:  { type: String, required: true },
  mediaUrl:  { type: String, required: true },
  mimeType:  { type: String, default: "image/jpeg" },
  caption:   { type: String, default: "" },
  viewers:   { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now, expires: 86400 },
});

export const Story = mongoose.model("Story", storySchema);