import { Router } from "express";
import { db } from "@workspace/db";
import { companiesTable, callsTable, scenariosTable } from "@workspace/db";
import { eq, desc, isNotNull, and } from "drizzle-orm";

const router = Router();

// GET /api/companies
router.get("/", async (req, res) => {
  try {
    const { industry } = req.query;
    const companies = await db
      .select()
      .from(companiesTable)
      .where(industry && typeof industry === "string" ? eq(companiesTable.industry, industry) : undefined)
      .orderBy(companiesTable.name);
    res.json(companies);
  } catch (err) {
    req.log.error({ err }, "Failed to list companies");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/companies/random — must be before /:slug
router.get("/random", async (req, res) => {
  try {
    const companies = await db.select().from(companiesTable);
    if (companies.length === 0) {
      res.status(404).json({ error: "No companies found" });
      return;
    }
    const company = companies[Math.floor(Math.random() * companies.length)];
    const roles = company.buyerRoles as Array<{ title: string; seniority: string; context: string; likelyObjections: string[]; talkTrackTips: string[] }>;
    const role = roles[Math.floor(Math.random() * roles.length)];
    res.json({ company, assignedRole: role });
  } catch (err) {
    req.log.error({ err }, "Failed to get random company");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/companies/:slug
router.get("/:slug", async (req, res) => {
  try {
    const { slug } = req.params;
    const [company] = await db
      .select()
      .from(companiesTable)
      .where(eq(companiesTable.slug, slug));

    if (!company) {
      res.status(404).json({ error: "Company not found" });
      return;
    }

    // Top 5 scored calls targeting this company (join to get callType)
    const topCalls = await db
      .select({
        callId: callsTable.id,
        userId: callsTable.userId,
        overallScore: callsTable.overallScore,
        buyerRoleTitle: callsTable.buyerRoleTitle,
        productPitch: callsTable.productPitch,
        startedAt: callsTable.startedAt,
        callType: scenariosTable.callType,
      })
      .from(callsTable)
      .innerJoin(scenariosTable, eq(callsTable.scenarioId, scenariosTable.id))
      .where(and(eq(callsTable.companyId, company.id), isNotNull(callsTable.overallScore)))
      .orderBy(desc(callsTable.overallScore))
      .limit(5);

    const leaderboard = topCalls.map(({ userId, ...rest }) => ({
      ...rest,
      maskedUserId: userId.length > 10
        ? `${userId.slice(0, 6)}···${userId.slice(-3)}`
        : `${userId.slice(0, 3)}···`,
    }));

    res.json({ company, leaderboard });
  } catch (err) {
    req.log.error({ err }, "Failed to get company");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
