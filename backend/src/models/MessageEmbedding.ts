import mongoose from "mongoose";

const schema = new mongoose.Schema({
  messageId:    { type: String, required: true, unique: true },
  scope:        { type: String, enum: ["group", "dm"], required: true },
  groupId:      String,
  senderId:     { type: String, required: true },
  participants: { type: [String], default: [] },
  text:         { type: String, required: true },
  timestamp:    { type: Date, required: true },
  embedding:    { type: [Number], required: true },
});

schema.index({ scope: 1, groupId: 1, timestamp: -1 });
schema.index({ participants: 1, timestamp: -1 });

export const MessageEmbedding = mongoose.model("MessageEmbedding", schema);