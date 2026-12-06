import { GoogleGenAI } from "@google/genai";

export async function generateImage(prompt) {
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) {
    throw new Error(".env faylida API key topilmadi.");
  }

  const model =
    process.env.GEMINI_IMAGE_MODEL || "gemini-3.1-flash-image";

  const ai = new GoogleGenAI({ apiKey });

  try {
    const response = await ai.interactions.create({
      model,
      input: `Create a high-quality image based on this description: ${prompt}`
    });

    const generatedImage = response.output_image;

    if (!generatedImage?.data) {
      const textOutput = (response.output || [])
        .map((item) => item.text || "")
        .filter(Boolean)
        .join("\n");

      throw new Error(
        textOutput ||
        "Gemini API rasm qaytarmadi. Model va API ruxsatlarini tekshiring."
      );
    }

    return {
      mimeType:
        generatedImage.mime_type ||
        generatedImage.mimeType ||
        "image/png",
      data: generatedImage.data
    };

  } catch (error) {
    console.error("GEMINI IMAGE API ERROR:", error);

    throw new Error(
      error.message || "Rasm yaratishda API xatoligi yuz berdi."
    );
  }
}