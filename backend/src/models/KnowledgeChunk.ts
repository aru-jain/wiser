import mongoose from "mongoose";

const schema = new mongoose.Schema({
  source:    String,
  text:      { type: String, required: true },
  embedding: { type: [Number], required: true },
});

export const KnowledgeChunk = mongoose.model("KnowledgeChunk", schema);