import { InferenceClient } from "@huggingface/inference";
import dotenv from "dotenv";
dotenv.config();

async function testHF(modelName, providerStr) {
  const hfToken = process.env.HF_TOKEN || process.env.HF_API_KEY;
  const client = new InferenceClient(hfToken);
  console.log(`Testing HF textToImage with ${modelName} on provider: ${providerStr}...`);
  try {
    const imageBlob = await client.textToImage({
      model: modelName,
      provider: providerStr,
      inputs: "Astronaut riding a horse, high quality",
    });
    console.log(`${modelName}: Success! Blob size:`, imageBlob.size);
  } catch (error) {
    console.error(`${modelName}: Error:`, error.message);
  }
}

async function run() {
  await testHF("black-forest-labs/FLUX.1-schnell", "hf-inference");
  await testHF("black-forest-labs/FLUX.1-dev", "hf-inference");
  await testHF("stabilityai/stable-diffusion-xl-base-1.0", "hf-inference");
}

run();
