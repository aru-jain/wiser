import mongoose from "mongoose";

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  // Google accounts have no password
  password: { type: String, required: function (this: any) { return !this.googleId; } },
  googleId: { type: String, unique: true, sparse: true },
});

export const User = mongoose.model("User", userSchema);