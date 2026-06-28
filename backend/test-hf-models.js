import { InferenceClient } from "@huggingface/inference";
import dotenv from "dotenv";
dotenv.config();

async function testHF(modelName) {
  const hfToken = process.env.HF_TOKEN || process.env.HF_API_KEY;
  const client = new InferenceClient(hfToken);
  console.log(`Testing HF textToImage with ${modelName}...`);
  try {
    const imageBlob = await client.textToImage({
      model: modelName,
      inputs: "Astronaut riding a horse, high quality",
    });
    console.log(`${modelName}: Success! Blob size:`, imageBlob.size);
  } catch (error) {
    console.error(`${modelName}: Error:`, error.message);
  }
}

async function run() {
  await testHF("stabilityai/stable-diffusion-3.5-large");
  await testHF("stabilityai/stable-diffusion-xl-base-1.0");
  await testHF("SG161222/RealVisXL_V4.0");
}

run();
