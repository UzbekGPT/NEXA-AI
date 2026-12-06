
import express from "express";
import dotenv from "dotenv";
import path from "path";
import cors from "cors";
import { fileURLToPath } from "url";

import { generateAIResponse } from "./ai.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const publicPath = path.join(__dirname, "../public");

app.use(cors({
  origin: [
    "https://localhost",
    "http://localhost"
  ]
}));

app.use(express.json({ limit: "15mb" }));
app.use(express.static(publicPath));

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
        error: "API key topilmadi. .env faylini tekshiring."
      });
    }

    const stream = await generateAIResponse(history);

    res.setHeader("Content-Type", "text/event-stream; charset=utf-8");
    res.setHeader("Cache-Control", "no-cache, no-transform");
    res.setHeader("Connection", "keep-alive");
    res.flushHeaders();

    for await (const chunk of stream) {
      const text = chunk.text || "";

      if (text) {
        res.write(`data: ${JSON.stringify({ text })}\n\n`);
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

app.listen(PORT, "0.0.0.0", () => {
  console.log("--------------------------------");
  console.log("           NEXA AI");
  console.log("--------------------------------");
  console.log(`Server port: ${PORT}`);
  console.log(`API key: ${process.env.GEMINI_API_KEY ? "OK" : "TOPILMADI"}`);
  console.log("--------------------------------");
});
