import { Request, Response } from "express";
import { answer } from "../services/rag.services";

export const askChatbot = async (req: Request, res: Response) => {
  const { question, history } = req.body;

  if (typeof question !== "string" || !question.trim() || question.length > 500) {
    res.status(400).json({ error: "Invalid question" });
    return;
  }

  try {
    res.json(await answer(question.trim(), Array.isArray(history) ? history : []));
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Chatbot unavailable" });
  }
};