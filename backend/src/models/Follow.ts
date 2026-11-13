import mongoose from "mongoose";

const schema = new mongoose.Schema({
  followerId:  { type: String, required: true },
  followingId: { type: String, required: true },
  createdAt:   { type: Date, default: Date.now },
});
schema.index({ followerId: 1, followingId: 1 }, { unique: true });
schema.index({ followingId: 1 });

export const Follow = mongoose.model("Follow", schema);