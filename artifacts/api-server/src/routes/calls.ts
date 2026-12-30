import { Router } from "express";
import multer from "multer";
import { randomUUID } from "crypto";
import { db } from "@workspace/db";
import {
  callsTable,
  turnsTable,
  scenariosTable,
  callScoresTable,
  usersTable,
} from "@workspace/db";
import { eq, and, desc } from "drizzle-orm";
import { requireAuth, type AuthenticatedRequest } from "../middlewares/requireAuth";
import { companiesTable } from "@workspace/db";
import type { SellSideData } from "@workspace/db";
import { anthropic } from "@workspace/integrations-anthropic-ai";
import { openai } from "@workspace/integrations-openai-ai-server";
import { textToSpeechBuffer } from "../lib/elevenlabs";
import { DEMO_AI, scriptedReply, scoreTranscript } from "../lib/demo";
import * as fs from "fs";
import * as path from "path";
import * as os from "os";

const router = Router();
const upload = multer({ storage: multer.memoryStorage(), limits: { fileSize: 50 * 1024 * 1024 } });

function formatTurn(turn: typeof turnsTable.$inferSelect) {
  return {
    id: turn.id,
    callId: turn.callId,
    role: turn.role,
    content: turn.content,
    audioUrl: turn.audioUrl ?? null,
    createdAt: turn.createdAt.toISOString(),
  };
}

function sanitizeHexColor(color: string | null | undefined): string | null {
  if (!color) return null;
  return /^#[0-9a-fA-F]{3}([0-9a-fA-F]{3})?$/.test(color.trim()) ? color.trim() : null;
}

function formatCall(
  call: typeof callsTable.$inferSelect,
  companyName?: string | null,
  companySlug?: string | null,
  companyBrandColor?: string | null,
  companyHeadcount?: string | null,
  companyFundingStage?: string | null,
  sellSideCompanyName?: string | null,
) {
  return {
    id: call.id,
    userId: call.userId,
    scenarioId: call.scenarioId,
    companyId: call.companyId ?? null,
    companyName: companyName ?? null,
    companySlug: companySlug ?? null,
    companyBrandColor: sanitizeHexColor(companyBrandColor),
    companyHeadcount: companyHeadcount ?? null,
    companyFundingStage: companyFundingStage ?? null,
    sellSideCompanyId: call.sellSideCompanyId ?? null,
    sellSideCompanyName: sellSideCompanyName ?? null,
    sellSideBriefSnapshot: call.sellSideBriefSnapshot ?? null,
    buyerRoleTitle: call.buyerRoleTitle ?? null,
    productPitch: call.productPitch ?? null,
    shareId: call.shareId,
    status: call.status,
    startedAt: call.startedAt.toISOString(),
    endedAt: call.endedAt?.toISOString() ?? null,
    durationSeconds: call.durationSeconds ?? null,
    overallScore: call.overallScore ?? null,
  };
}

async function updateStreak(userId: string) {
  try {
    const today = new Date().toISOString().split("T")[0];
    const [user] = await db.select().from(usersTable).where(eq(usersTable.userId, userId));

    if (!user) return;

    if (user.lastPracticeDate === today) return; // already practiced today

    let newStreak = 1;
    if (user.lastPracticeDate) {
      const last = new Date(user.lastPracticeDate);
      const todayDate = new Date(today);
      const diffDays = Math.round((todayDate.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
      if (diffDays === 1) {
        newStreak = user.streak + 1;
      }
    }

    await db
      .update(usersTable)
      .set({
        streak: newStreak,
        longestStreak: Math.max(user.longestStreak, newStreak),
        lastPracticeDate: today,
      })
      .where(eq(usersTable.userId, userId));
  } catch {
    // non-critical
  }
}

// GET /api/calls
router.get("/", requireAuth, async (req, res) => {
  try {
    const { userId } = req as AuthenticatedRequest;
    const limit = Math.min(parseInt(String(req.query.limit ?? "20")), 100);

    const calls = await db
      .select()
      .from(callsTable)
      .where(eq(callsTable.userId, userId))
      .orderBy(desc(callsTable.startedAt))
      .limit(limit);

    const [scenarios, companies] = await Promise.all([
      db.select().from(scenariosTable),
      db.select({ id: companiesTable.id, name: companiesTable.name, slug: companiesTable.slug, brandColor: companiesTable.brandColor, headcount: companiesTable.headcount, fundingStage: companiesTable.fundingStage }).from(companiesTable),
    ]);
    const scenarioMap = new Map(scenarios.map((s) => [s.id, s]));
    const companyMap = new Map(companies.map((c) => [c.id, c]));

    const result = calls.map((call) => ({
      ...formatCall(
        call,
        call.companyId ? (companyMap.get(call.companyId)?.name ?? null) : null,
        call.companyId ? (companyMap.get(call.companyId)?.slug ?? null) : null,
        call.companyId ? (companyMap.get(call.companyId)?.brandColor ?? null) : null,
        call.companyId ? (companyMap.get(call.companyId)?.headcount ?? null) : null,
        call.companyId ? (companyMap.get(call.companyId)?.fundingStage ?? null) : null,
        call.sellSideCompanyId ? (companyMap.get(call.sellSideCompanyId)?.name ?? null) : null,
      ),
      scenario: scenarioMap.get(call.scenarioId) ?? null,
    }));

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to list calls");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/calls
router.post("/", requireAuth, async (req, res) => {
  try {
    const { userId } = req as AuthenticatedRequest;
    const { scenarioId, companyId, sellSideCompanyId, productPitch, buyerRoleTitle } = req.body;

    if (!scenarioId) {
      res.status(400).json({ error: "scenarioId is required" });
      return;
    }

    const [scenario] = await db
      .select()
      .from(scenariosTable)
      .where(eq(scenariosTable.id, parseInt(scenarioId)));

    if (!scenario) {
      res.status(404).json({ error: "Scenario not found" });
      return;
    }

    const parsedCompanyId = companyId ? parseInt(companyId) : null;
    if (parsedCompanyId !== null) {
      if (isNaN(parsedCompanyId) || parsedCompanyId <= 0) {
        res.status(400).json({ error: "companyId must be a positive integer" });
        return;
      }
      const [existingCompany] = await db
        .select({ id: companiesTable.id })
        .from(companiesTable)
        .where(eq(companiesTable.id, parsedCompanyId));
      if (!existingCompany) {
        res.status(404).json({ error: "Company not found" });
        return;
      }
    }

    const parsedSellSideCompanyId = sellSideCompanyId ? parseInt(sellSideCompanyId) : null;
    if (parsedSellSideCompanyId !== null) {
      if (isNaN(parsedSellSideCompanyId) || parsedSellSideCompanyId <= 0) {
        res.status(400).json({ error: "sellSideCompanyId must be a positive integer" });
        return;
      }
      const [existingSellSide] = await db
        .select({ id: companiesTable.id })
        .from(companiesTable)
        .where(eq(companiesTable.id, parsedSellSideCompanyId));
      if (!existingSellSide) {
        res.status(404).json({ error: "Sell-side company not found" });
        return;
      }
    }

    // Fetch sell-side company name + snapshot before inserting
    let sellSideCompanyName: string | null = null;
    let sellSideBriefSnapshot: SellSideData | null = null;
    if (parsedSellSideCompanyId) {
      const [sellSideRow] = await db.select({ name: companiesTable.name, sellSideData: companiesTable.sellSideData }).from(companiesTable).where(eq(companiesTable.id, parsedSellSideCompanyId));
      sellSideCompanyName = sellSideRow?.name ?? null;
      sellSideBriefSnapshot = (sellSideRow?.sellSideData as SellSideData | null) ?? null;
    }

    const shareId = randomUUID();
    const [call] = await db
      .insert(callsTable)
      .values({
        userId,
        scenarioId: scenario.id,
        companyId: parsedCompanyId,
        sellSideCompanyId: parsedSellSideCompanyId,
        sellSideBriefSnapshot,
        productPitch: productPitch ?? null,
        buyerRoleTitle: buyerRoleTitle ?? null,
        shareId,
        status: "active",
      })
      .returning();

    await updateStreak(userId);

    res.status(201).json(formatCall(call, undefined, undefined, undefined, undefined, undefined, sellSideCompanyName));
  } catch (err) {
    req.log.error({ err }, "Failed to create call");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/calls/public/:shareId  (must come before /:id)
router.get("/public/:shareId", async (req, res) => {
  try {
    const { shareId } = req.params;

    const [call] = await db
      .select()
      .from(callsTable)
      .where(eq(callsTable.shareId, shareId));

    if (!call) {
      res.status(404).json({ error: "Call not found" });
      return;
    }

    const [scenario, turns, score, company, sellSideCompany] = await Promise.all([
      db.select().from(scenariosTable).where(eq(scenariosTable.id, call.scenarioId)).then((r) => r[0]),
      db.select().from(turnsTable).where(eq(turnsTable.callId, call.id)).orderBy(turnsTable.createdAt),
      db.select().from(callScoresTable).where(eq(callScoresTable.callId, call.id)).then((r) => r[0]),
      call.companyId
        ? db.select({ name: companiesTable.name, slug: companiesTable.slug, brandColor: companiesTable.brandColor }).from(companiesTable).where(eq(companiesTable.id, call.companyId)).then((r) => r[0] ?? null)
        : Promise.resolve(null),
      call.sellSideCompanyId
        ? db.select({ name: companiesTable.name }).from(companiesTable).where(eq(companiesTable.id, call.sellSideCompanyId)).then((r) => r[0] ?? null)
        : Promise.resolve(null),
    ]);

    if (!scenario || !score) {
      res.status(404).json({ error: "Call not ready" });
      return;
    }

    res.json({
      call: formatCall(call, company?.name ?? null, company?.slug ?? null, company?.brandColor ?? null, undefined, undefined, sellSideCompany?.name ?? null),
      scenario,
      turns: turns.map(formatTurn),
      scoreDetail: score,
      userName: "Cadence User",
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get public call");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/calls/:id
router.get("/:id", requireAuth, async (req, res) => {
  try {
    const { userId } = req as AuthenticatedRequest;
    const id = parseInt(String(req.params.id));

    const [call] = await db
      .select()
      .from(callsTable)
      .where(and(eq(callsTable.id, id), eq(callsTable.userId, userId)));

    if (!call) {
      res.status(404).json({ error: "Call not found" });
      return;
    }

    const [scenario, turns, score, company, sellSideCompany] = await Promise.all([
      db.select().from(scenariosTable).where(eq(scenariosTable.id, call.scenarioId)).then((r) => r[0]),
      db.select().from(turnsTable).where(eq(turnsTable.callId, id)).orderBy(turnsTable.createdAt),
      db.select().from(callScoresTable).where(eq(callScoresTable.callId, id)).then((r) => r[0] ?? null),
      call.companyId
        ? db.select({ name: companiesTable.name, slug: companiesTable.slug, brandColor: companiesTable.brandColor }).from(companiesTable).where(eq(companiesTable.id, call.companyId)).then((r) => r[0] ?? null)
        : Promise.resolve(null),
      call.sellSideCompanyId
        ? db.select({ name: companiesTable.name }).from(companiesTable).where(eq(companiesTable.id, call.sellSideCompanyId)).then((r) => r[0] ?? null)
        : Promise.resolve(null),
    ]);

    res.json({
      ...formatCall(call, company?.name ?? null, company?.slug ?? null, company?.brandColor ?? null, undefined, undefined, sellSideCompany?.name ?? null),
      scenario,
      turns: turns.map(formatTurn),
      scoreDetail: score,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get call");
    res.status(500).json({ error: "Internal server error" });
  }
});

async function runTurn(
  id: number,
  call: typeof callsTable.$inferSelect,
  scenario: typeof scenariosTable.$inferSelect,
  company: typeof companiesTable.$inferSelect | null,
  sellSideCompany: typeof companiesTable.$inferSelect | null,
  userTranscript: string,
) {
    // 2. Save user turn
    const [userTurn] = await db
      .insert(turnsTable)
      .values({
        callId: id,
        role: "user",
        content: userTranscript,
      })
      .returning();

    // 3. Get conversation history
    const history = await db
      .select()
      .from(turnsTable)
      .where(eq(turnsTable.callId, id))
      .orderBy(turnsTable.createdAt);

    // 4. Build messages for Claude prospect agent
    const messages: { role: "user" | "assistant"; content: string }[] = history.map((t) => ({
      role: t.role === "user" ? "user" : "assistant",
      content: t.content,
    }));

    // 5. Call Claude as the prospect (inject company + pitch + role context if available)
    let systemPrompt = scenario.prospectSystemPrompt;

    if (company) {
      const allRoles = company.buyerRoles as Array<{ title: string; seniority: string; context: string; likelyObjections: string[]; talkTrackTips: string[] }>;
      const painPoints = company.painPoints as string[];
      const assignedRole = call.buyerRoleTitle
        ? allRoles.find((r) => r.title === call.buyerRoleTitle) ?? allRoles[0]
        : allRoles[Math.floor(Math.random() * allRoles.length)];

      const pitchContext = call.productPitch
        ? `\nThe salesperson is pitching: ${call.productPitch}`
        : `\nThe salesperson has not yet explained their product — they are making a cold call. Listen to their opening and respond naturally.`;

      const companyContext = `\n\n---\nYOUR IDENTITY FOR THIS CALL:\nYou are ${assignedRole.title} at ${company.name} (${company.industry}), a ${company.headcount}-person company at ${company.fundingStage} stage.\nYour persona: ${assignedRole.context}\nCompany description: ${company.description}\nKey pain points at ${company.name}: ${painPoints.join("; ")}\nYour likely objections: ${assignedRole.likelyObjections.join("; ")}\n${pitchContext}\n\nStay in character as this specific buyer. Reference company-specific details naturally. Raise objections from your persona's perspective.`;
      systemPrompt = scenario.prospectSystemPrompt + companyContext;
    }

    // 6. Inject sell-side deep questions — prefer the snapshot saved at call creation time
    //    (guarantees call-time consistency even if company data changes later)
    const sellSideBriefData = (call.sellSideBriefSnapshot as SellSideData | null)
      ?? (sellSideCompany?.sellSideData as SellSideData | null);
    if (sellSideBriefData?.deepQuestionsForProspect?.length) {
      const deepQuestionsContext = `\n\n---\nDEEP QUESTIONS TO PROBE (ask at least 2-3 of these organically, adapted to the conversation flow — do NOT ask them verbatim in sequence):\n${sellSideBriefData.deepQuestionsForProspect.map((q, i) => `${i + 1}. ${q}`).join("\n")}\n\nThese questions probe beyond the surface pitch. Ask them at natural moments to test whether the salesperson truly understands your business and can handle tough scrutiny. Go deep on the ones they answer well.`;
      systemPrompt = systemPrompt + deepQuestionsContext;
    }

    let prospectText: string;
    if (DEMO_AI) {
      prospectText = scriptedReply(history, company?.painPoints as string[] | undefined);
    } else {
      const claudeResponse = await anthropic.messages.create({
        model: "claude-opus-4-7",
        max_tokens: 8192,
        system: systemPrompt,
        messages,
      });
      prospectText =
        claudeResponse.content[0]?.type === "text" ? claudeResponse.content[0].text : "...";
    }

    // Check if Claude indicated call end
    const callEnded =
      prospectText.toLowerCase().includes("[call ended]") ||
      prospectText.toLowerCase().includes("[end call]");

    const cleanProspectText = prospectText
      .replace(/\[call ended\]/gi, "")
      .replace(/\[end call\]/gi, "")
      .trim();

    // 7. Generate TTS audio
    const audioOutputBuffer = await textToSpeechBuffer(cleanProspectText, scenario.voiceId);

    let audioUrl: string | null = null;
    if (audioOutputBuffer) {
      audioUrl = `data:audio/mpeg;base64,${audioOutputBuffer.toString("base64")}`;
    }

    // 8. Save prospect turn
    const [prospectTurn] = await db
      .insert(turnsTable)
      .values({
        callId: id,
        role: "prospect",
        content: cleanProspectText,
        audioUrl,
      })
      .returning();

    // 9. If call ended, update status
    if (callEnded) {
      await db
        .update(callsTable)
        .set({ status: "ended", endedAt: new Date() })
        .where(eq(callsTable.id, id));
    }

    return {
      userTurn: formatTurn(userTurn),
      prospectTurn: formatTurn(prospectTurn),
      audioUrl,
      callEnded,
    };
}

// POST /api/calls/:id/say: typed turn
router.post("/:id/say", requireAuth, async (req, res) => {
  try {
    const { userId } = req as AuthenticatedRequest;
    const id = parseInt(String(req.params.id));
    const text = String(req.body?.text ?? "").trim().slice(0, 1000);
    if (!text) {
      res.status(400).json({ error: "text is required" });
      return;
    }
    const [call] = await db
      .select()
      .from(callsTable)
      .where(and(eq(callsTable.id, id), eq(callsTable.userId, userId)));
    if (!call || call.status !== "active") {
      res.status(404).json({ error: "Active call not found" });
      return;
    }
    const [scenario, company, sellSideCompany] = await Promise.all([
      db.select().from(scenariosTable).where(eq(scenariosTable.id, call.scenarioId)).then((r) => r[0]),
      call.companyId
        ? db.select().from(companiesTable).where(eq(companiesTable.id, call.companyId)).then((r) => r[0] ?? null)
        : Promise.resolve(null),
      call.sellSideCompanyId
        ? db.select().from(companiesTable).where(eq(companiesTable.id, call.sellSideCompanyId)).then((r) => r[0] ?? null)
        : Promise.resolve(null),
    ]);
    res.json(await runTurn(id, call, scenario, company, sellSideCompany, text));
  } catch (err) {
    req.log.error({ err }, "Failed to process typed turn");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/calls/:id/speak — push-to-talk audio turn
router.post("/:id/speak", requireAuth, upload.single("audio"), async (req, res) => {
  try {
    const { userId } = req as AuthenticatedRequest;
    const id = parseInt(String(req.params.id));

    if (DEMO_AI) {
      res.status(400).json({ error: "Voice needs API keys. Type your line instead." });
      return;
    }

    if (!req.file) {
      res.status(400).json({ error: "audio file is required" });
      return;
    }

    const [call] = await db
      .select()
      .from(callsTable)
      .where(and(eq(callsTable.id, id), eq(callsTable.userId, userId)));

    if (!call || call.status !== "active") {
      res.status(404).json({ error: "Active call not found" });
      return;
    }

    const [scenario, company, sellSideCompany] = await Promise.all([
      db.select().from(scenariosTable).where(eq(scenariosTable.id, call.scenarioId)).then((r) => r[0]),
      call.companyId
        ? db.select().from(companiesTable).where(eq(companiesTable.id, call.companyId)).then((r) => r[0] ?? null)
        : Promise.resolve(null),
      call.sellSideCompanyId
        ? db.select().from(companiesTable).where(eq(companiesTable.id, call.sellSideCompanyId)).then((r) => r[0] ?? null)
        : Promise.resolve(null),
    ]);

    // 1. Transcribe audio with OpenAI Whisper
    const audioBuffer = req.file.buffer;
    const tmpFile = path.join(os.tmpdir(), `audio-${randomUUID()}.webm`);
    fs.writeFileSync(tmpFile, audioBuffer);

    let userTranscript = "";
    try {
      const file = fs.createReadStream(tmpFile);
      const transcription = await openai.audio.transcriptions.create({
        model: "gpt-4o-mini-transcribe",
        file: file as any,
        response_format: "json",
      });
      userTranscript = transcription.text;
    } finally {
      try { fs.unlinkSync(tmpFile); } catch { /* ignore */ }
    }

    if (!userTranscript.trim()) {
      res.status(400).json({ error: "Could not transcribe audio" });
      return;
    }

    res.json(await runTurn(id, call, scenario, company, sellSideCompany, userTranscript));
  } catch (err) {
    req.log.error({ err }, "Failed to process speak turn");
    res.status(500).json({ error: "Internal server error" });
  }
});

// POST /api/calls/:id/end
router.post("/:id/end", requireAuth, async (req, res) => {
  try {
    const { userId } = req as AuthenticatedRequest;
    const id = parseInt(String(req.params.id));

    const [call] = await db
      .select()
      .from(callsTable)
      .where(and(eq(callsTable.id, id), eq(callsTable.userId, userId)));

    if (!call) {
      res.status(404).json({ error: "Call not found" });
      return;
    }

    const endedAt = new Date();
    const durationSeconds = Math.round((endedAt.getTime() - call.startedAt.getTime()) / 1000);

    const [updatedCall] = await db
      .update(callsTable)
      .set({ status: "ended", endedAt, durationSeconds })
      .where(eq(callsTable.id, id))
      .returning();

    // Fire-and-forget evaluation
    evaluateCall(id, userId).catch((err) => {
      console.error("Evaluation failed:", err);
    });

    res.json(formatCall(updatedCall));
  } catch (err) {
    req.log.error({ err }, "Failed to end call");
    res.status(500).json({ error: "Internal server error" });
  }
});

async function evaluateCall(callId: number, userId: string) {
  const [call] = await db.select().from(callsTable).where(eq(callsTable.id, callId));
  if (!call) return;

  const [scenario, turns] = await Promise.all([
    db.select().from(scenariosTable).where(eq(scenariosTable.id, call.scenarioId)).then((r) => r[0]),
    db.select().from(turnsTable).where(eq(turnsTable.callId, callId)).orderBy(turnsTable.createdAt),
  ]);

  if (!scenario || turns.length === 0) return;

  const transcriptText = turns
    .map((t, i) => `[${i + 1}] ${t.role === "user" ? "Sales Rep" : scenario.personaName}: ${t.content}`)
    .join("\n\n");

  const coachSystemPrompt = `You are an expert sales coach evaluating a practice sales call. 
Analyze the transcript and provide detailed, actionable coaching feedback.

You MUST respond with a valid JSON object following this exact schema:
{
  "overallScore": number (1-10, one decimal),
  "verdict": string (one compelling sentence about the call),
  "rapport": number (1-10),
  "discoveryQuality": number (1-10),
  "valueArticulation": number (1-10),
  "objectionHandling": number (1-10),
  "painIdentification": number (1-10),
  "nextSteps": number (1-10),
  "rapportJustification": string (one sentence),
  "discoveryJustification": string (one sentence),
  "valueJustification": string (one sentence),
  "objectionJustification": string (one sentence),
  "painJustification": string (one sentence),
  "nextStepsJustification": string (one sentence),
  "meddicMetrics": boolean,
  "meddicEconomicBuyer": boolean,
  "meddicDecisionCriteria": boolean,
  "meddicDecisionProcess": boolean,
  "meddicIdentifyPain": boolean,
  "meddicChampion": boolean,
  "spinSituation": number (count of situation questions),
  "spinProblem": number (count of problem questions),
  "spinImplication": number (count of implication questions),
  "spinNeedPayoff": number (count of need-payoff questions),
  "improvements": [
    {
      "category": string (e.g. "Discovery", "Value", "Objection Handling"),
      "whatYouSaid": string (exact or paraphrased quote from transcript),
      "whatToTryInstead": string (specific rewrite or alternative),
      "whyItMatters": string (one sentence explanation),
      "turnId": number or null (turn index 1-based)
    }
  ] (exactly 3 improvements),
  "transcriptAnnotations": [
    {
      "turnId": number (1-based turn index, user turns only),
      "type": "strong" or "weak",
      "reason": string (why this was strong/weak),
      "suggestion": string or null (specific suggestion for weak moments)
    }
  ] (annotate 3-6 user turns total),
  "outroMessage": string (one inspiring/honest closing message based on score)
}

Be specific, concrete, and genuinely helpful. Score honestly — don't inflate scores.`;

  const evaluationMessage = `Here is the sales call transcript to evaluate:

Scenario: ${scenario.title}
Prospect: ${scenario.personaName}, ${scenario.personaTitle} at ${scenario.company}
Setup: ${scenario.scenarioSetup}
Success criteria: ${scenario.successCriteria.join(", ")}

TRANSCRIPT:
${transcriptText}

Evaluate this call and respond with JSON only, no other text.`;

  let evaluation: Record<string, unknown>;
  if (DEMO_AI) {
    evaluation = scoreTranscript(turns);
  } else {
    const response = await anthropic.messages.create({
      model: "claude-opus-4-7",
      max_tokens: 8192,
      system: coachSystemPrompt,
      messages: [{ role: "user", content: evaluationMessage }],
    });

    const responseText = response.content[0]?.type === "text" ? response.content[0].text : "";

    // Parse JSON (handle markdown code blocks)
    try {
      const jsonMatch = responseText.match(/```json\n?([\s\S]*?)\n?```/) ||
        responseText.match(/```\n?([\s\S]*?)\n?```/);
      const jsonStr = jsonMatch ? jsonMatch[1] : responseText.trim();
      evaluation = JSON.parse(jsonStr);
    } catch {
      // Retry once
      const retryResponse = await anthropic.messages.create({
        model: "claude-opus-4-7",
        max_tokens: 8192,
        system: coachSystemPrompt + "\n\nCRITICAL: Respond with ONLY valid JSON, absolutely no other text.",
        messages: [{ role: "user", content: evaluationMessage }],
      });
      const retryText = retryResponse.content[0]?.type === "text" ? retryResponse.content[0].text : "{}";
      evaluation = JSON.parse(retryText.trim());
    }
  }

  // Save score
  await db.insert(callScoresTable).values({
    callId,
    overallScore: Number(evaluation.overallScore) || 5,
    verdict: String(evaluation.verdict || ""),
    rapport: Number(evaluation.rapport) || 5,
    discoveryQuality: Number(evaluation.discoveryQuality) || 5,
    valueArticulation: Number(evaluation.valueArticulation) || 5,
    objectionHandling: Number(evaluation.objectionHandling) || 5,
    painIdentification: Number(evaluation.painIdentification) || 5,
    nextSteps: Number(evaluation.nextSteps) || 5,
    rapportJustification: String(evaluation.rapportJustification || ""),
    discoveryJustification: String(evaluation.discoveryJustification || ""),
    valueJustification: String(evaluation.valueJustification || ""),
    objectionJustification: String(evaluation.objectionJustification || ""),
    painJustification: String(evaluation.painJustification || ""),
    nextStepsJustification: String(evaluation.nextStepsJustification || ""),
    meddicMetrics: Boolean(evaluation.meddicMetrics),
    meddicEconomicBuyer: Boolean(evaluation.meddicEconomicBuyer),
    meddicDecisionCriteria: Boolean(evaluation.meddicDecisionCriteria),
    meddicDecisionProcess: Boolean(evaluation.meddicDecisionProcess),
    meddicIdentifyPain: Boolean(evaluation.meddicIdentifyPain),
    meddicChampion: Boolean(evaluation.meddicChampion),
    spinSituation: Number(evaluation.spinSituation) || 0,
    spinProblem: Number(evaluation.spinProblem) || 0,
    spinImplication: Number(evaluation.spinImplication) || 0,
    spinNeedPayoff: Number(evaluation.spinNeedPayoff) || 0,
    improvements: (evaluation.improvements as any[]) || [],
    transcriptAnnotations: (evaluation.transcriptAnnotations as any[]) || [],
    outroMessage: String(evaluation.outroMessage || ""),
  });

  // Update call with score and status
  await db
    .update(callsTable)
    .set({
      status: "evaluated",
      overallScore: Number(evaluation.overallScore) || 5,
    })
    .where(eq(callsTable.id, callId));
}

export default router;
