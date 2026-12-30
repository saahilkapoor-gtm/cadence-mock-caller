import Anthropic from "@anthropic-ai/sdk";

export const anthropic = new Anthropic({
  // Without a key the app runs in demo mode and never calls the API.
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY || "demo-mode",
  baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL || "https://api.anthropic.com",
});
