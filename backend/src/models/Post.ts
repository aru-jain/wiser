import mongoose from "mongoose";

const postSchema = new mongoose.Schema({
  userId:     { type: String, required: true },
  caption:    String,
  imageUrl:   { type: String, required: true },
  likes:      { type: Number, default: 0 },
  likedUsers: [String],
  comments:   [{ text: String, userId: String }],
});
postSchema.index({ userId: 1, _id: -1 });


export const Post = mongoose.model("Post", postSchema);