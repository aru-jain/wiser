import mongoose from "mongoose";

const schema = new mongoose.Schema({
  name:      { type: String, required: true, trim: true, maxlength: 40 },
  ownerId:   { type: String, required: true },
  members:   { type: [String], default: [] },
  createdAt: { type: Date, default: Date.now },
});
schema.index({ members: 1 });

export const Group = mongoose.model("Group", schema);