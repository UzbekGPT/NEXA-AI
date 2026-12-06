import { GoogleGenAI } from "@google/genai";

export async function generateAIResponse(history) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error(".env faylida API key topilmadi.");
  }

  const ai = new GoogleGenAI({ apiKey });

  const contents = history.map((message) => {
    const parts = [];

    if (message.content) {
      parts.push({ text: message.content });
    }

    if (message.image?.data) {
      parts.push({
        inlineData: {
          mimeType: message.image.mimeType || "image/jpeg",
          data: message.image.data
        }
      });
    }

    return {
      role: message.role === "assistant" ? "model" : "user",
      parts
    };
  });

  return ai.models.generateContentStream({
    model: process.env.GEMINI_MODEL || "gemini-3.5-flash-lite",
    config: {
      systemInstruction: `
Sen NEXA AI nomli aqlli yordamchisan.

Qoidalar:
- O'zbek tilida, lotin yozuvida javob ber.
- Javoblaring aniq va tushunarli bo'lsin.
- Keraksiz uzun gaplardan qoch.
- Dasturlash savollarida to'liq kod ber.
- Foydalanuvchi rasm yuborsa, uni diqqat bilan tahlil qil.
- Rasmda yo'q ma'lumotlarni o'ylab topma.
- Noaniq ma'lumot bo'lsa, buni ayt.
      `
    },
    contents
  });
}