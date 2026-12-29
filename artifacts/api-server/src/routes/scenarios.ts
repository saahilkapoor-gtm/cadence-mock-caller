import { Router } from "express";
import { db } from "@workspace/db";
import { scenariosTable } from "@workspace/db";
import { eq } from "drizzle-orm";
import { requireAuth, type AuthenticatedRequest } from "../middlewares/requireAuth";

const router = Router();

// GET /api/scenarios
router.get("/", async (req, res) => {
  try {
    const { callType, difficulty } = req.query;
    let query = db.select().from(scenariosTable);
    const scenarios = await query;

    let result = scenarios;
    if (callType && typeof callType === "string") {
      result = result.filter((s) => s.callType === callType);
    }
    if (difficulty && typeof difficulty === "string") {
      result = result.filter((s) => s.difficulty === difficulty);
    }

    res.json(result);
  } catch (err) {
    req.log.error({ err }, "Failed to list scenarios");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/scenarios/recommendations
router.get("/recommendations", requireAuth, async (req, res) => {
  try {
    // Return a mix of scenarios weighted toward harder ones
    const scenarios = await db.select().from(scenariosTable);
    // Simple recommendation: return up to 3 random scenarios
    const shuffled = scenarios.sort(() => Math.random() - 0.5).slice(0, 3);
    res.json(shuffled);
  } catch (err) {
    req.log.error({ err }, "Failed to get recommendations");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/scenarios/:slug
router.get("/:slug", async (req, res) => {
  try {
    const { slug } = req.params;
    const [scenario] = await db
      .select()
      .from(scenariosTable)
      .where(eq(scenariosTable.slug, slug));

    if (!scenario) {
      res.status(404).json({ error: "Scenario not found" });
      return;
    }
    res.json(scenario);
  } catch (err) {
    req.log.error({ err }, "Failed to get scenario");
    res.status(500).json({ error: "Internal server error" });
  }
});

export default router;
