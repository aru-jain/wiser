import mongoose from "mongoose";

const chatMessageSchema = new mongoose.Schema({
  groupId:      { type: String, required: true },
  userId:       { type: String, required: true },
  text:         { type: String, default: "" },
  fileUrl:      String,
  mimeType:     String,
  originalName: String,
  timestamp:    { type: Date, default: Date.now },
});
chatMessageSchema.index({ groupId: 1, timestamp: -1 });
chatMessageSchema.index({ groupId: 1, _id: -1 });


export const ChatMessage = mongoose.model("ChatMessage", chatMessageSchema);