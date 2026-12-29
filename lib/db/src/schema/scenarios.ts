import { pgTable, text, serial, jsonb, integer } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const colorPaletteSchema = z.object({
  primary: z.string(),
  secondary: z.string(),
  tertiary: z.string(),
});

export type ColorPalette = z.infer<typeof colorPaletteSchema>;

export const scenariosTable = pgTable("scenarios", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  title: text("title").notNull(),
  callType: text("call_type").notNull(),
  difficulty: text("difficulty").notNull(),
  personaName: text("persona_name").notNull(),
  personaTitle: text("persona_title").notNull(),
  company: text("company").notNull(),
  companyDetail: text("company_detail").notNull(),
  scenarioSetup: text("scenario_setup").notNull(),
  successCriteria: jsonb("success_criteria").notNull().$type<string[]>(),
  context: text("context").notNull(),
  watchOut: jsonb("watch_out").notNull().$type<string[]>(),
  colorPalette: jsonb("color_palette").notNull().$type<ColorPalette>(),
  voiceId: text("voice_id").notNull(),
  prospectSystemPrompt: text("prospect_system_prompt").notNull(),
});

export const insertScenarioSchema = createInsertSchema(scenariosTable).omit({ id: true });
export type InsertScenario = z.infer<typeof insertScenarioSchema>;
export type Scenario = typeof scenariosTable.$inferSelect;
