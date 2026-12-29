import { pgTable, text, serial, jsonb } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod/v4";

export const buyerRoleSchema = z.object({
  title: z.string(),
  seniority: z.string(),
  context: z.string(),
  likelyObjections: z.array(z.string()),
  talkTrackTips: z.array(z.string()),
});

export type BuyerRole = z.infer<typeof buyerRoleSchema>;

export const sellSideDataSchema = z.object({
  products: z.array(z.string()),
  valueProposition: z.string(),
  targetCustomer: z.string(),
  pricingModel: z.string(),
  competitors: z.array(z.string()),
  deepQuestionsForProspect: z.array(z.string()),
});

export type SellSideData = z.infer<typeof sellSideDataSchema>;

export const companiesTable = pgTable("companies", {
  id: serial("id").primaryKey(),
  slug: text("slug").notNull().unique(),
  name: text("name").notNull(),
  industry: text("industry").notNull(),
  headcount: text("headcount").notNull(),
  fundingStage: text("funding_stage").notNull(),
  description: text("description").notNull(),
  painPoints: jsonb("pain_points").notNull().$type<string[]>(),
  buyerRoles: jsonb("buyer_roles").notNull().$type<BuyerRole[]>(),
  brandColor: text("brand_color").notNull(),
  sellSideData: jsonb("sell_side_data").$type<SellSideData | null>(),
});

export const insertCompanySchema = createInsertSchema(companiesTable).omit({ id: true });
export type InsertCompany = z.infer<typeof insertCompanySchema>;
export type Company = typeof companiesTable.$inferSelect;
