import fetch from 'node-fetch';

async function generateHFImage(prompt) {
  try {
    const response = await fetch(
      "https://api-inference.huggingface.co/models/stabilityai/stable-diffusion-3.5-large",
      {
        headers: {
          "Content-Type": "application/json",
          "User-Agent": "Mozilla/5.0",
        },
        method: "POST",
        body: JSON.stringify({ inputs: prompt }),
      }
    );

    if (!response.ok) {
        const err = await response.text();
        throw new Error(`HTTP error! status: ${response.status}, message: ${err}`);
    }

    const buffer = await response.arrayBuffer();
    const base64 = Buffer.from(buffer).toString('base64');
    console.log("Success! Base64 length:", base64.length);
  } catch (error) {
    console.error("HF Error:", error.message);
  }
}

generateHFImage("A beautiful sunset");
