import mongoose from "mongoose";

const dmSchema = new mongoose.Schema({
  from:         { type: String, required: true },
  to:           { type: String, required: true },
  participants: { type: [String], required: true },
  text:         { type: String, default: "" },
  fileUrl:      String,
  mimeType:     String,
  originalName: String,
  timestamp:    { type: Date, default: Date.now },
});

dmSchema.index({ participants: 1, timestamp: 1 });
dmSchema.index({ participants: 1, _id: -1 });

export const DmMessage = mongoose.model("DmMessage", dmSchema);