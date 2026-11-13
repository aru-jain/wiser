import { Response } from "express";
import { AuthedRequest } from "../middleware/auth.middleware";
import { searchMessages } from "../services/messageSearch.service";

export const searchConversations = async (req: AuthedRequest, res: Response) => {
  const { query, conversation, limit } = req.body ?? {};

  if (typeof query !== "string" || query.trim().length < 2 || query.length > 300) {
    res.status(400).json({ error: "Query must be 2-300 characters" });
    return;
  }
  // must be a plain string: blocks NoSQL operator injection like { "$ne": "" }
  if (conversation !== undefined && (typeof conversation !== "string" || conversation.length > 64)) {
    res.status(400).json({ error: "Invalid conversation" });
    return;
  }
  const n = Math.min(Math.max(Number(limit) || 10, 1), 20);

  try {
    const results = await searchMessages(req.userId!, query.trim(), { conversation, limit: n });
    res.json({ results });
  } catch (err) {
    console.error("search failed:", err);
    res.status(500).json({ error: "Search unavailable" });
  }
};