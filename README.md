# Cadence: mock sales call simulator

**[Try the live demo](https://saahilkapoor-gtm.github.io/demos/cadence/)** (no login, made-up data, saved only in your browser)

The live demo is a separate browser version of the idea: set it up for your company, type your lines, and get feedback from simple word rules. The call follows a script. With AI on, a small open model run on Cloudflare words the prospect's replies and gives a second opinion on your lines, with the script and word rules as the fallback. The app in this repo is described below.

![Screenshot of the live demo](https://saahilkapoor-gtm.github.io/images/cadence.png)

Practice cold calls by voice against an AI prospect, then get coaching feedback after each call.

## Try it with no keys

Leave the Clerk and AI keys empty and Cadence runs in demo mode: you are signed in as a demo rep, you type your lines, the prospect is scripted, and the score comes from simple rules over what you wrote. No model is called. You only need PostgreSQL.

```bash
git clone https://github.com/saahilkapoor-gtm/cadence-mock-caller.git
cd cadence-mock-caller
pnpm install
docker compose up -d
export DATABASE_URL=postgres://postgres:postgres@localhost:5432/cadence_mock_caller
pnpm db:push
pnpm --filter @workspace/scripts seed-scenarios
pnpm --filter @workspace/scripts seed-companies
pnpm dev
```

## How it works

1. Pick a scenario and start a call.
2. Talk. Speech is transcribed with OpenAI, the prospect replies using Anthropic Claude, and ElevenLabs can voice the reply.
3. After the call you get a scored breakdown and coaching notes.

## Run it with real voice and AI

This needs your own accounts for sign-in and AI: [Clerk](https://clerk.com), [Anthropic](https://console.anthropic.com), [OpenAI](https://platform.openai.com) and, optionally, [ElevenLabs](https://elevenlabs.io). You also need Node.js 22.9+, [pnpm](https://pnpm.io/installation) and PostgreSQL (Docker Compose file included). Unix shell (macOS, Linux, or WSL).

```bash
git clone https://github.com/saahilkapoor-gtm/cadence-mock-caller.git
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

> Status: demo mode runs from a fresh clone. The voice and AI path was built on Replit and has not been tested with outside keys.

## Tech

TypeScript, React, Vite, Tailwind CSS, Express 5, PostgreSQL with Drizzle ORM, Clerk, Anthropic, OpenAI, ElevenLabs, pnpm workspaces.

## License

[MIT](LICENSE)
