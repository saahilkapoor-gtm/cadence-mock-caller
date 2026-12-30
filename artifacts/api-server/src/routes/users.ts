import { Router } from "express";
import { db } from "@workspace/db";
import { usersTable, callsTable, callScoresTable } from "@workspace/db";
import { eq, and, desc, gte, sql } from "drizzle-orm";
import { requireAuth, type AuthenticatedRequest } from "../middlewares/requireAuth";
import { clerkClient } from "@clerk/express";
import { DEMO_AUTH } from "../lib/demo";

const router = Router();

async function getOrCreateUser(userId: string) {
  let [user] = await db.select().from(usersTable).where(eq(usersTable.userId, userId));
  if (!user) {
    [user] = await db.insert(usersTable).values({ userId }).returning();
  }
  return user;
}

// GET /api/users/me
router.get("/me", requireAuth, async (req, res) => {
  try {
    const { userId } = req as AuthenticatedRequest;

    const [dbUser, clerkUser] = await Promise.all([
      getOrCreateUser(userId),
      DEMO_AUTH
        ? Promise.resolve({ firstName: "Demo", lastName: "Rep" })
        : clerkClient().users.getUser(userId).catch(() => null),
    ]);

    // Get last call score
    const recentCalls = await db
      .select({ score: callsTable.overallScore, scenarioId: callsTable.scenarioId })
      .from(callsTable)
      .where(and(eq(callsTable.userId, userId), eq(callsTable.status, "evaluated")))
      .orderBy(desc(callsTable.endedAt))
      .limit(1);

    res.json({
      userId,
      firstName: clerkUser?.firstName ?? null,
      lastName: clerkUser?.lastName ?? null,
      streak: dbUser.streak,
      totalCalls: 0, // filled from stats
      lastCallScore: recentCalls[0]?.score ?? null,
      lastCallScenario: null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get user profile");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/users/me/stats
router.get("/me/stats", requireAuth, async (req, res) => {
  try {
    const { userId } = req as AuthenticatedRequest;

    const calls = await db
      .select({
        id: callsTable.id,
        score: callsTable.overallScore,
        status: callsTable.status,
        endedAt: callsTable.endedAt,
      })
      .from(callsTable)
      .where(eq(callsTable.userId, userId))
      .orderBy(desc(callsTable.endedAt))
      .limit(50);

    const evaluatedCalls = calls.filter((c) => c.status === "evaluated" && c.score !== null);
    const scores = evaluatedCalls.map((c) => c.score as number);
    const avgScore = scores.length > 0 ? scores.reduce((a, b) => a + b, 0) / scores.length : null;

    // Recent 14 scores
    const recentScores = scores.slice(0, 14);

    // Week over week trend
    const now = new Date();
    const oneWeekAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    const twoWeeksAgo = new Date(now.getTime() - 14 * 24 * 60 * 60 * 1000);

    const thisWeekScores = evaluatedCalls
      .filter((c) => c.endedAt && c.endedAt >= oneWeekAgo)
      .map((c) => c.score as number);
    const lastWeekScores = evaluatedCalls
      .filter((c) => c.endedAt && c.endedAt >= twoWeeksAgo && c.endedAt < oneWeekAgo)
      .map((c) => c.score as number);

    let trendVsLastWeek: number | null = null;
    if (thisWeekScores.length > 0 && lastWeekScores.length > 0) {
      const thisAvg = thisWeekScores.reduce((a, b) => a + b, 0) / thisWeekScores.length;
      const lastAvg = lastWeekScores.reduce((a, b) => a + b, 0) / lastWeekScores.length;
      trendVsLastWeek = Math.round((thisAvg - lastAvg) * 10) / 10;
    }

    res.json({
      callsCompleted: evaluatedCalls.length,
      averageScore: avgScore !== null ? Math.round(avgScore * 10) / 10 : null,
      topGrowthArea: "Discovery quality",
      trendVsLastWeek,
      recentScores,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get user stats");
    res.status(500).json({ error: "Internal server error" });
  }
});

// GET /api/users/me/streak
router.get("/me/streak", requireAuth, async (req, res) => {
  try {
    const { userId } = req as AuthenticatedRequest;
    const dbUser = await getOrCreateUser(userId);

    res.json({
      currentStreak: dbUser.streak,
      longestStreak: dbUser.longestStreak,
      lastPracticeDate: dbUser.lastPracticeDate ?? null,
    });
  } catch (err) {
    req.log.error({ err }, "Failed to get streak");
    res.status(500).json({ error: "Internal server error" });
  }
});

export { getOrCreateUser };
export default router;
