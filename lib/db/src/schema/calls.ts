import { pgTable, text, serial, integer, timestamp, real, boolean, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";
import { scenariosTable } from "./scenarios";
import { companiesTable } from "./companies";
import type { SellSideData } from "./companies";

export const callsTable = pgTable("calls", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull(),
  scenarioId: integer("scenario_id").notNull().references(() => scenariosTable.id),
  companyId: integer("company_id").references(() => companiesTable.id),
  sellSideCompanyId: integer("sell_side_company_id").references(() => companiesTable.id),
  sellSideBriefSnapshot: jsonb("sell_side_brief_snapshot").$type<SellSideData | null>(),
  productPitch: text("product_pitch"),
  buyerRoleTitle: text("buyer_role_title"),
  shareId: text("share_id").notNull().unique(),
  status: text("status").notNull().default("active"), // active | ended | evaluated
  startedAt: timestamp("started_at").notNull().defaultNow(),
  endedAt: timestamp("ended_at"),
  durationSeconds: integer("duration_seconds"),
  overallScore: real("overall_score"),
});

export const turnsTable = pgTable("turns", {
  id: serial("id").primaryKey(),
  callId: integer("call_id").notNull().references(() => callsTable.id),
  role: text("role").notNull(), // user | prospect
  content: text("content").notNull(),
  audioUrl: text("audio_url"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const improvementSchema = z.object({
  category: z.string(),
  whatYouSaid: z.string(),
  whatToTryInstead: z.string(),
  whyItMatters: z.string(),
  turnId: z.number().nullable().optional(),
});

export const transcriptAnnotationSchema = z.object({
  turnId: z.number(),
  type: z.enum(["strong", "weak"]),
  reason: z.string(),
  suggestion: z.string().nullable().optional(),
});

export const callScoresTable = pgTable("call_scores", {
  id: serial("id").primaryKey(),
  callId: integer("call_id").notNull().references(() => callsTable.id).unique(),
  overallScore: real("overall_score").notNull(),
  verdict: text("verdict").notNull(),
  rapport: real("rapport").notNull(),
  discoveryQuality: real("discovery_quality").notNull(),
  valueArticulation: real("value_articulation").notNull(),
  objectionHandling: real("objection_handling").notNull(),
  painIdentification: real("pain_identification").notNull(),
  nextSteps: real("next_steps").notNull(),
  rapportJustification: text("rapport_justification").notNull().default(""),
  discoveryJustification: text("discovery_justification").notNull().default(""),
  valueJustification: text("value_justification").notNull().default(""),
  objectionJustification: text("objection_justification").notNull().default(""),
  painJustification: text("pain_justification").notNull().default(""),
  nextStepsJustification: text("next_steps_justification").notNull().default(""),
  meddicMetrics: boolean("meddic_metrics").notNull().default(false),
  meddicEconomicBuyer: boolean("meddic_economic_buyer").notNull().default(false),
  meddicDecisionCriteria: boolean("meddic_decision_criteria").notNull().default(false),
  meddicDecisionProcess: boolean("meddic_decision_process").notNull().default(false),
  meddicIdentifyPain: boolean("meddic_identify_pain").notNull().default(false),
  meddicChampion: boolean("meddic_champion").notNull().default(false),
  spinSituation: integer("spin_situation").notNull().default(0),
  spinProblem: integer("spin_problem").notNull().default(0),
  spinImplication: integer("spin_implication").notNull().default(0),
  spinNeedPayoff: integer("spin_need_payoff").notNull().default(0),
  improvements: jsonb("improvements").notNull().$type<z.infer<typeof improvementSchema>[]>(),
  transcriptAnnotations: jsonb("transcript_annotations").notNull().$type<z.infer<typeof transcriptAnnotationSchema>[]>(),
  outroMessage: text("outro_message").notNull().default(""),
});

export const usersTable = pgTable("users", {
  id: serial("id").primaryKey(),
  userId: text("user_id").notNull().unique(), // Clerk user ID
  streak: integer("streak").notNull().default(0),
  longestStreak: integer("longest_streak").notNull().default(0),
  lastPracticeDate: text("last_practice_date"), // YYYY-MM-DD
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const insertCallSchema = createInsertSchema(callsTable).omit({ id: true });
export const insertTurnSchema = createInsertSchema(turnsTable).omit({ id: true });
export const insertCallScoreSchema = createInsertSchema(callScoresTable).omit({ id: true });
export const insertUserSchema = createInsertSchema(usersTable).omit({ id: true });

export type InsertCall = z.infer<typeof insertCallSchema>;
export type InsertTurn = z.infer<typeof insertTurnSchema>;
export type InsertCallScore = z.infer<typeof insertCallScoreSchema>;
export type InsertUser = z.infer<typeof insertUserSchema>;
export type DbCall = typeof callsTable.$inferSelect;
export type Turn = typeof turnsTable.$inferSelect;
export type CallScore = typeof callScoresTable.$inferSelect;
export type DbUser = typeof usersTable.$inferSelect;
