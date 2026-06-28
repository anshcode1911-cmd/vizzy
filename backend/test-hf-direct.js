import { InferenceClient } from "@huggingface/inference";
import dotenv from "dotenv";
dotenv.config();

async function testHF() {
  const hfToken = process.env.HF_TOKEN || process.env.HF_API_KEY;
  const client = new InferenceClient(hfToken);
  console.log("Testing HF textToImage...");
  try {
    const imageBlob = await client.textToImage({
      model: "black-forest-labs/FLUX.1-schnell",
      inputs: "Astronaut riding a horse, high quality",
    });
    console.log("Success! Blob size:", imageBlob.size);
  } catch (error) {
    console.error("HF Error:", error.message);
  }
}

testHF();
