import OpenAI from "openai";

export const openai = new OpenAI({
  // Without a key the app runs in demo mode and never calls the API.
  apiKey: process.env.AI_INTEGRATIONS_OPENAI_API_KEY || "demo-mode",
  baseURL: process.env.AI_INTEGRATIONS_OPENAI_BASE_URL || "https://api.openai.com/v1",
});
