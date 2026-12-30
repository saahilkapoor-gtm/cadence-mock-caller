// Demo mode: runs without Clerk or AI keys. The prospect is scripted and the
// score comes from simple rules over your own lines. No model is called.
export const DEMO_AUTH = !process.env.CLERK_SECRET_KEY;
export const DEMO_AI = !process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY;

type Line = { role: string; content: string };

const NEXT_STEP = /\b(monday|tuesday|wednesday|thursday|friday|next week|calendar|invite|schedule|book|meeting|20 minutes|30 minutes)\b/i;
const OPEN_QUESTION = /\b(how|what|why|walk me|tell me|help me understand)\b[^.?!]*\?/i;
const ACKNOWLEDGE = /\b(makes sense|fair|i understand|i hear you|totally|got it|good point|that's tough)\b/i;
const IMPACT = /\b(cost|costs|hours|revenue|quarter|impact|happens if|lose|losing|budget)\b/i;
const PRICE = /\b(price|pricing|discount|per seat|per month|\$\d)/i;

export function scriptedReply(history: Line[], painPoints?: string[]): string {
  const mine = history.filter((t) => t.role === "user");
  const last = mine[mine.length - 1]?.content ?? "";
  const pain = painPoints?.[(mine.length - 1) % painPoints.length];

  if (NEXT_STEP.test(last)) {
    const earned = mine.some((t) => OPEN_QUESTION.test(t.content));
    return earned
      ? "Alright, you asked the right things. Send an invite for Tuesday and keep it to 20 minutes. [call ended]"
      : "A meeting about what? You haven't asked me a single thing about how we work.";
  }
  if (mine.length === 1) return "I've got about a minute before my next meeting. What is this about?";
  if (PRICE.test(last)) return "Price isn't my first problem. Tell me why this is worth changing what we do now.";
  if (IMPACT.test(last) && last.includes("?")) return "Hard to put a number on it. Call it a few hours a week per person, and leadership has started asking.";
  if (OPEN_QUESTION.test(last)) {
    return pain
      ? `Honestly? ${pain.replace(/\.$/, "")}. We've patched around it so far.`
      : "Mostly by hand. It works until the end of the quarter, then it really doesn't.";
  }
  if (last.includes("?")) return "Sometimes. Why do you ask?";
  return "I've heard a lot of pitches like that. What makes you think it applies to us?";
}

export function scoreTranscript(turns: Line[]): Record<string, unknown> {
  const mine = turns.map((t, i) => ({ ...t, n: i + 1 })).filter((t) => t.role === "user");
  const count = (re: RegExp) => mine.filter((t) => re.test(t.content)).length;
  const open = count(OPEN_QUESTION), ack = count(ACKNOWLEDGE), impact = count(IMPACT), next = count(NEXT_STEP);
  const clamp = (n: number) => Math.max(1, Math.min(10, n));
  const scores = {
    rapport: clamp(4 + ack * 2 + (/\b(hi|hey|hello|this is|my name)\b/i.test(mine[0]?.content ?? "") ? 2 : 0)),
    discoveryQuality: clamp(3 + open * 2),
    valueArticulation: clamp(3 + impact * 2),
    objectionHandling: clamp(4 + ack * 2),
    painIdentification: clamp(2 + open + impact * 2),
    nextSteps: clamp(next ? 8 : 2),
  };
  const overall = Math.round((Object.values(scores).reduce((a, b) => a + b, 0) / 6) * 10) / 10;
  const quote = (i: number) => mine[Math.min(i, mine.length - 1)]?.content ?? "";
  const turnId = (i: number) => mine[Math.min(i, mine.length - 1)]?.n ?? null;
  const tips = [
    { score: scores.discoveryQuality, category: "Discovery", i: 0, whatToTryInstead: "How are you handling this today, and where does it break?", whyItMatters: "Open questions get the buyer describing the problem in their own words." },
    { score: scores.painIdentification, category: "Pain", i: 1, whatToTryInstead: "What does that cost you in a normal quarter?", whyItMatters: "A problem with a number attached is easier to prioritize." },
    { score: scores.objectionHandling, category: "Objection Handling", i: 1, whatToTryInstead: "That makes sense. Can I ask what you've already tried?", whyItMatters: "Acknowledging first keeps the buyer talking." },
    { score: scores.nextSteps, category: "Next Steps", i: mine.length - 1, whatToTryInstead: "Could we do 20 minutes on Tuesday to walk through it?", whyItMatters: "A specific time is easier to accept than a vague follow-up." },
    { score: scores.valueArticulation, category: "Value", i: 2, whatToTryInstead: "Teams like yours use this to cut the hours spent on that each week.", whyItMatters: "Value lands when it is tied to their problem." },
  ].sort((a, b) => a.score - b.score).slice(0, 3);

  const why = (label: string, n: number) => `${label}: ${n} of your lines matched this rule.`;
  return {
    overallScore: overall,
    verdict: next
      ? `Demo scoring: you asked ${open} open question(s) and went for a next step.`
      : `Demo scoring: you asked ${open} open question(s) but never asked for a next step.`,
    ...scores,
    rapportJustification: why("Acknowledged the buyer", ack),
    discoveryJustification: why("Open questions", open),
    valueJustification: why("Talked about cost or impact", impact),
    objectionJustification: why("Acknowledged before answering", ack),
    painJustification: why("Dug into impact", impact),
    nextStepsJustification: why("Asked for a time", next),
    meddicMetrics: impact > 0,
    meddicEconomicBuyer: count(/\b(who else|sign off|decision|budget)\b/i) > 0,
    meddicDecisionCriteria: count(/\b(criteria|matters most|looking for)\b/i) > 0,
    meddicDecisionProcess: count(/\b(process|timeline|who else)\b/i) > 0,
    meddicIdentifyPain: open > 0,
    meddicChampion: false,
    spinSituation: count(/\b(today|currently|right now)\b[^?]*\?/i),
    spinProblem: count(/\b(break|struggl|problem|hard|frustrat)[^?]*\?/i),
    spinImplication: count(/\b(cost|happens|impact|affect)[^?]*\?/i),
    spinNeedPayoff: count(/\b(would it help|if you could|how valuable)[^?]*\?/i),
    improvements: tips.map((t) => ({ category: t.category, whatYouSaid: quote(t.i), whatToTryInstead: t.whatToTryInstead, whyItMatters: t.whyItMatters, turnId: turnId(t.i) })),
    transcriptAnnotations: mine.slice(0, 6).map((t) => {
      const strong = OPEN_QUESTION.test(t.content) || NEXT_STEP.test(t.content);
      return { turnId: t.n, type: strong ? "strong" : "weak", reason: strong ? "Moves the call forward." : "No open question or next step.", suggestion: strong ? null : "End on an open question." };
    }),
    outroMessage: "This score comes from simple demo rules. Add your own API keys for AI coaching.",
  };
}
