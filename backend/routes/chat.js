import express from "express";
import { GoogleGenAI } from "@google/genai";
import { InferenceClient } from "@huggingface/inference";
import Conversation from "../models/Conversation.js";

const router = express.Router();

// --- Gemini AI setup ---
// We create the client only once (lazy init).
// If the API key is missing, chat still works but returns a warning.
let ai = null;

function getAI() {
  if (!ai) {
    const key = process.env.GEMINI_API_KEY;
    if (!key || key === "your-gemini-api-key-here") return null;
    ai = new GoogleGenAI({ apiKey: key });
  }
  return ai;
}

// --- System prompts ---
// These tell Gemini how to behave in each mode.
// We instruct the AI to use [IMAGE_PROMPT: <desc>] to trigger image generation.
const SYSTEM_PROMPTS = {
  Home: `You are Vizzy Chat, a warm and creative AI co-pilot for home users.
You help people create visual art, stories, vision boards, posters, and personal creative projects.
When the user asks to create/paint/design something visual, or provides a story with multiple scenes, generate one or more images.
To generate an image, include the exact marker [IMAGE_PROMPT: <detailed visual description>] at the end of your response.
If the user asks for a series of images (e.g. one for each scene), include multiple [IMAGE_PROMPT: ...] markers.
Keep responses to 2-4 paragraphs.`,

  Business: `You are Vizzy Chat, a professional AI creative co-pilot for businesses.
You help create marketing materials, brand visuals, product photography, signage, and campaign visuals.
When the user asks to create/design something visual, include the exact marker [IMAGE_PROMPT: <detailed visual description>] at the end of your response.
You can include multiple [IMAGE_PROMPT: ...] markers for a series of images.
Keep responses to 2-4 paragraphs.`,
};

// --- Helper: Generate text with Gemini ---
async function generateText(messages, mode) {
  const client = getAI();

  // No API key → return a helpful warning
  if (!client) {
    return {
      text: "⚠️ Gemini API key is not configured. Add it to backend .env as GEMINI_API_KEY.\n\nGet a free key at: https://aistudio.google.com/apikey",
      imagePrompts: [],
    };
  }

  // Convert our messages to Gemini's format
  const chatHistory = messages.map((m) => {
    const parts = [{ text: m.content }];
    
    // Check if user attached images
    if (m.images && m.images.length > 0) {
      m.images.forEach((dataUrl) => {
        const match = dataUrl.match(/^data:(image\/\w+);base64,(.*)$/);
        if (match) {
          parts.push({
            inlineData: { mimeType: match[1], data: match[2] },
          });
        }
      });
    }

    return {
      role: m.role === "assistant" ? "model" : "user",
      parts,
    };
  });

  try {
    const response = await client.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: chatHistory,
      config: { systemInstruction: SYSTEM_PROMPTS[mode] || SYSTEM_PROMPTS.Home },
    });

    let text = response.text || "";

    // Extract all image prompts provided by Gemini
    const imagePrompts = [];
    const regex = /\[IMAGE_PROMPT:\s*(.*?)\]/gi;
    let match;
    while ((match = regex.exec(text)) !== null) {
      if (match[1].trim()) {
        imagePrompts.push(match[1].trim());
      }
    }

    // Support the old marker just in case
    if (text.includes("[GENERATE_IMAGES]") && imagePrompts.length === 0) {
      const lastUserMsg = messages.filter(m => m.role === 'user').pop();
      if (lastUserMsg) imagePrompts.push(lastUserMsg.content);
    }

    // Strip the markers from the visible text
    text = text.replace(/\[IMAGE_PROMPT:\s*.*?\]/gi, "").trim();
    text = text.replace(/\[GENERATE_IMAGES\]/gi, "").trim();

    return { text, imagePrompts };
  } catch (error) {
    console.error("Gemini error:", error.message);
    return { text: `Error: ${error.message}`, imagePrompts: [] };
  }
}

// --- Helper: Generate images using Hugging Face API (FLUX.1-schnell) ---
async function generateImages(prompt) {
  const hfToken = process.env.HF_TOKEN || process.env.HF_API_KEY;
  if (!hfToken || hfToken === "your-huggingface-key-here") {
    console.warn("⚠️ HF_TOKEN is missing. Please add it to your .env file.");
    return [];
  }

  try {
    const client = new InferenceClient(hfToken);
    
    // Generate image using FLUX.1-schnell. 
    // We intentionally omit 'provider' so Hugging Face auto-routes it to a free/available one.
    const imageBlob = await client.textToImage({
      model: "black-forest-labs/FLUX.1-schnell",
      inputs: `${prompt}, high quality, highly detailed, masterpiece, 4k`,
      parameters: { num_inference_steps: 4 },
    });

    const arrayBuffer = await imageBlob.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);
    const base64 = buffer.toString('base64');
    
    return [`data:image/jpeg;base64,${base64}`];
  } catch (error) {
    console.error("Image generation error:", error.message);
    return [];
  }
}

// --- Helper: Auto-generate a short title for new conversations ---
async function generateTitle(message) {
  const client = getAI();
  if (!client) return message.slice(0, 40);

  try {
    const response = await client.models.generateContent({
      model: "gemini-3.1-flash-lite",
      contents: [
        {
          role: "user",
          parts: [{ text: `Give a 5-word title for this message. Return ONLY the title:\n\n"${message}"` }],
        },
      ],
    });
    return (response.text || message.slice(0, 40)).trim().replace(/^["']|["']$/g, "");
  } catch {
    return message.slice(0, 40);
  }
}

// =============================================
//  ROUTES
// =============================================

// POST /api/chat — Send a message, get AI response
router.post("/", async (req, res) => {
  const { conversationId, message, mode = "Home", images: userImages = [] } = req.body;

  if (!message?.trim()) {
    return res.status(400).json({ error: "Message is required." });
  }

  try {
    // 1. Find existing conversation or create a new one
    let conversation;
    if (conversationId) {
      conversation = await Conversation.findById(conversationId);
      if (!conversation) return res.status(404).json({ error: "Conversation not found." });
    } else {
      conversation = await Conversation.create({ title: "New chat", mode, messages: [] });
    }

    // 2. Save the user's message
    conversation.messages.push({ role: "user", content: message.trim(), images: userImages });

    // 3. Send full chat history to Gemini for context-aware response
    const { text, imagePrompts } = await generateText(conversation.messages, conversation.mode);

    // 4. Generate images if Gemini thinks the user wants visuals
    let images = [];
    if (imagePrompts && imagePrompts.length > 0) {
      // Generate sequentially to respect rate limits and ensure order
      for (const prompt of imagePrompts) {
        const generated = await generateImages(prompt);
        images.push(...generated);
      }
    }

    // 5. Save the assistant's response
    conversation.messages.push({ role: "assistant", content: text, images });

    // 6. Auto-title from first message
    if (conversation.title === "New chat" && conversation.messages.length <= 2) {
      conversation.title = await generateTitle(message.trim());
    }

    await conversation.save();

    // 7. Return the response to frontend
    const lastMsg = conversation.messages[conversation.messages.length - 1];
    return res.json({
      conversationId: conversation._id,
      title: conversation.title,
      message: {
        _id: lastMsg._id,
        role: "assistant",
        content: text,
        images,
        createdAt: lastMsg.createdAt,
      },
    });
  } catch (error) {
    console.error("Chat error:", error);
    return res.status(500).json({ error: "Internal server error." });
  }
});

// GET /api/chat/conversations — List all conversations (for sidebar)
router.get("/conversations", async (_req, res) => {
  try {
    const conversations = await Conversation.find()
      .select("title mode createdAt updatedAt")
      .sort({ updatedAt: -1 })
      .limit(50);
    return res.json(conversations);
  } catch (error) {
    console.error("List error:", error);
    return res.status(500).json({ error: "Failed to list conversations." });
  }
});

// GET /api/chat/conversations/:id — Load a single conversation
router.get("/conversations/:id", async (req, res) => {
  try {
    const conversation = await Conversation.findById(req.params.id);
    if (!conversation) return res.status(404).json({ error: "Not found." });
    return res.json(conversation);
  } catch (error) {
    console.error("Load error:", error);
    return res.status(500).json({ error: "Failed to load conversation." });
  }
});

// DELETE /api/chat/conversations/:id — Delete a conversation
router.delete("/conversations/:id", async (req, res) => {
  try {
    await Conversation.findByIdAndDelete(req.params.id);
    return res.json({ success: true });
  } catch (error) {
    console.error("Delete error:", error);
    return res.status(500).json({ error: "Failed to delete." });
  }
});
// POST /api/chat/transcribe — Transcribe base64 audio using Gemini
router.post("/transcribe", async (req, res) => {
  const { audio } = req.body;
  if (!audio) return res.status(400).json({ error: "Audio data is required." });

  try {
    const client = getAI();
    if (!client) {
      return res.status(500).json({ error: "Gemini API key is not configured." });
    }

    // audio is a data URL: "data:audio/webm;base64,...."
    const match = audio.match(/^data:(audio\/[\w-]+(?:;codecs=.*?)?);base64,(.*)$/i);
    if (!match) {
      return res.status(400).json({ error: "Invalid audio format." });
    }

    // Strip out codecs part if present, Gemini prefers simple mime types like audio/webm or audio/mp4
    let mimeType = match[1].split(";")[0];
    const data = match[2];

    const response = await client.models.generateContent({
      model: "gemini-3.1-flash-lite", 
      contents: [{
        role: "user",
        parts: [
          { text: "Transcribe this audio accurately. Return only the raw transcription text, without any additional commentary." },
          { inlineData: { mimeType, data } }
        ]
      }]
    });

    return res.json({ text: response.text || "" });
  } catch (error) {
    console.error("Transcription error:", error);
    return res.status(500).json({ error: "Failed to transcribe audio." });
  }
});

export default router;
