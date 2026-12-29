# Cadence: mock sales call simulator

Practice cold calls by voice against an AI prospect, then get coaching feedback after each call.

## How it works

1. Pick a scenario and start a call.
2. Talk. Speech is transcribed with OpenAI, the prospect replies using Anthropic Claude, and ElevenLabs can voice the reply.
3. After the call you get a scored breakdown and coaching notes.

## Run it locally

This app needs your own accounts for sign-in and AI: [Clerk](https://clerk.com), [Anthropic](https://console.anthropic.com), [OpenAI](https://platform.openai.com) and, optionally, [ElevenLabs](https://elevenlabs.io). You also need Node.js 22.9+, [pnpm](https://pnpm.io/installation) and PostgreSQL (Docker Compose file included). Unix shell (macOS, Linux, or WSL).

```bash
git clone https://github.com/saahilkapoorr/cadence-mock-caller.git
cd cadence-mock-caller
pnpm install
docker compose up -d
cp .env.example .env    # fill in your keys
pnpm db:push
set -a; source .env; set +a
pnpm --filter @workspace/scripts seed-scenarios
pnpm --filter @workspace/scripts seed-companies
pnpm dev
```

Open http://localhost:5173. The API runs on port 8080.

> Status: the project installs and builds from a fresh clone. It was originally built on Replit using Replit's managed AI and sign-in services, and a full call with your own keys has not been tested outside Replit yet.

## Tech

TypeScript, React, Vite, Tailwind CSS, Express 5, PostgreSQL with Drizzle ORM, Clerk, Anthropic, OpenAI, ElevenLabs, pnpm workspaces.

## License

[MIT](LICENSE)
