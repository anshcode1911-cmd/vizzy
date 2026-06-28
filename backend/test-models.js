import { GoogleGenAI } from "@google/genai";
import dotenv from "dotenv";
dotenv.config();

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });

async function checkImagen() {
  try {
    const response = await ai.models.generateImages({
      model: "imagen-4.0-generate-001",
      prompt: "Generate an image of a red apple",
      config: { numberOfImages: 1 },
    });
    console.log("Success with imagen-4.0-generate-001");
  } catch (e) {
    console.log("Failed imagen-4.0-generate-001:", e.message);
  }
}

checkImagen();
