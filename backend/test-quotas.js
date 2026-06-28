import dotenv from "dotenv";
dotenv.config();

const key = process.env.GEMINI_API_KEY;
const modelsToTest = [
  "gemini-2.5-flash",
  "gemini-2.5-pro",
  "gemini-3.5-flash",
  "gemini-3.1-flash-lite",
  "gemini-flash-latest",
  "gemini-pro-latest"
];

async function testModels() {
  for (const m of modelsToTest) {
    try {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${m}:generateContent?key=${key}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: "hi" }] }] })
      });
      const data = await res.json();
      if (data.error) {
        console.log(`${m}: ${data.error.code} - ${data.error.status} (limit: ${data.error.details?.[1]?.violations?.[0]?.quotaValue || 'N/A'})`);
      } else {
        console.log(`${m}: SUCCESS`);
      }
    } catch (e) {
      console.log(`${m}: Fetch error`);
    }
  }
}
testModels();
