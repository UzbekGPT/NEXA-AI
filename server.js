
import express from "express";
import dotenv from "dotenv";
import cors from "cors";

import { generateAIResponse } from "./server/ai.js";

dotenv.config();

const app = express();

app.use(cors({
  origin: [
    "https://localhost",
    "http://localhost"
  ]
}));

app.use(express.json({ limit: "15mb" }));

app.get("/api/status", (req, res) => {
  res.json({
    status: "online",
    name: "NEXA AI",
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    apiKeyConfigured: Boolean(process.env.GEMINI_API_KEY)
  });
});

app.post("/api/chat", async (req, res) => {
  try {
    const history = req.body?.history;

    if (!Array.isArray(history) || history.length === 0) {
      return res.status(400).json({
        error: "Suhbat tarixi topilmadi."
      });
    }

    if (!process.env.GEMINI_API_KEY) {
      return res.status(500).json({
        error: "API key topilmadi."
      });
    }

    const stream = await generateAIResponse(history);

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");

    for await (const chunk of stream) {
      if (chunk.text) {
        res.write(`data: ${JSON.stringify({
          text: chunk.text
        })}\n\n`);
      }
    }

    res.write("data: [DONE]\n\n");
    res.end();

  } catch (error) {
    console.error("NEXA CHAT ERROR:", error);

    if (!res.headersSent) {
      return res.status(500).json({
        error: error.message || "AI javob berishda xatolik."
      });
    }

    res.write(`data: ${JSON.stringify({
      error: error.message || "AI javob berishda xatolik."
    })}\n\n`);

    res.end();
  }
});

export default app;
