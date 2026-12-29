import { useLocation } from "wouter";
import { useGetMe, useGetMyStats, useGetMyStreak, useListCalls } from "@workspace/api-client-react";
import { useClerk } from "@clerk/react";
import { motion } from "framer-motion";
import {
  Flame,
  TrendingUp,
  Mic,
  LogOut,
  ArrowLeft,
  Award,
  ChevronRight,
  Building2,
  Zap,
} from "lucide-react";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const SCORE_COLOR = (score: number) => {
  if (score >= 8) return "#1db954";
  if (score >= 6) return "#f59e0b";
  if (score >= 4) return "#ef4444";
  return "#a7a7a7";
};

export default function Profile() {
  const [, navigate] = useLocation();
  const { signOut } = useClerk();

  const { data: me } = useGetMe();
  const { data: stats } = useGetMyStats();
  const { data: streak } = useGetMyStreak();
  const { data: calls } = useListCalls();

  const recentCalls = calls?.slice(0, 10) ?? [];

  return (
    <div className="min-h-screen bg-[#121212] text-white pb-20">
      <div className="max-w-lg mx-auto px-4 py-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={() => navigate(`${basePath}/`)}
            className="text-[#a7a7a7] hover:text-white flex items-center gap-1 text-sm"
          >
            <ArrowLeft className="w-4 h-4" />
            Back
          </button>
          <button
            onClick={() => signOut().then(() => navigate(`${basePath}/`))}
            className="text-[#a7a7a7] hover:text-white flex items-center gap-1 text-sm"
          >
            <LogOut className="w-4 h-4" />
            Sign out
          </button>
        </div>

        {/* User info */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="text-center mb-8"
        >
          <div className="w-16 h-16 rounded-full bg-[#282828] flex items-center justify-center mx-auto mb-3">
            <span className="text-2xl font-bold text-[#1db954]">
              {me?.firstName?.[0] ?? me?.userId?.[0]?.toUpperCase() ?? "?"}
            </span>
          </div>
          <h1 className="text-xl font-bold">
            {me?.firstName
              ? `${me.firstName} ${me.lastName ?? ""}`.trim()
              : "Cadence User"}
          </h1>
        </motion.div>

        {/* Streak */}
        {streak && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="bg-gradient-to-r from-[#f59e0b]/20 to-[#f59e0b]/5 rounded-2xl p-5 border border-[#f59e0b]/20 mb-4 flex items-center gap-4"
          >
            <div className="w-12 h-12 rounded-full bg-[#f59e0b]/20 flex items-center justify-center">
              <Flame className="w-6 h-6 text-[#f59e0b]" />
            </div>
            <div>
              <div className="text-2xl font-bold text-[#f59e0b]">
                {streak.currentStreak} day streak
              </div>
              <div className="text-[#a7a7a7] text-sm">
                Longest: {streak.longestStreak} days
              </div>
            </div>
          </motion.div>
        )}

        {/* Stats */}
        {stats && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.2 }}
            className="grid grid-cols-3 gap-3 mb-6"
          >
            <div className="bg-[#181818] rounded-xl p-4 border border-[#282828] text-center">
              <div className="text-xs text-[#a7a7a7] mb-1">
                <TrendingUp className="w-3 h-3 mx-auto" />
              </div>
              <div
                className="text-lg font-bold"
                style={{ color: SCORE_COLOR(stats.averageScore ?? 0) }}
              >
                {stats.averageScore !== null
                  ? `${stats.averageScore}/10`
                  : "—"}
              </div>
              <div className="text-[#535353] text-xs">Avg Score</div>
            </div>
            <div className="bg-[#181818] rounded-xl p-4 border border-[#282828] text-center">
              <div className="text-xs text-[#a7a7a7] mb-1">
                <Mic className="w-3 h-3 mx-auto" />
              </div>
              <div className="text-lg font-bold">{stats.callsCompleted}</div>
              <div className="text-[#535353] text-xs">Calls</div>
            </div>
            <div className="bg-[#181818] rounded-xl p-4 border border-[#282828] text-center">
              <div className="text-xs text-[#a7a7a7] mb-1">
                <Award className="w-3 h-3 mx-auto" />
              </div>
              <div className="text-lg font-bold">
                {stats.trendVsLastWeek !== null && stats.trendVsLastWeek !== undefined
                  ? `${stats.trendVsLastWeek > 0 ? "+" : ""}${stats.trendVsLastWeek}`
                  : "—"}
              </div>
              <div className="text-[#535353] text-xs">Week Trend</div>
            </div>
          </motion.div>
        )}

        {/* Score history sparkline */}
        {stats?.recentScores && stats.recentScores.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.3 }}
            className="bg-[#181818] rounded-2xl p-5 border border-[#282828] mb-6"
          >
            <h3 className="text-sm font-semibold mb-3 text-[#a7a7a7]">
              Score History
            </h3>
            <div className="flex items-end gap-1 h-16">
              {stats.recentScores.map((s, i) => (
                <div
                  key={i}
                  className="flex-1 rounded-t"
                  style={{
                    height: `${(s / 10) * 100}%`,
                    backgroundColor: SCORE_COLOR(s),
                    opacity: 0.7 + (i / stats.recentScores.length) * 0.3,
                  }}
                />
              ))}
            </div>
          </motion.div>
        )}

        {/* Recent calls */}
        {recentCalls.length > 0 && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.4 }}
            className="bg-[#181818] rounded-2xl border border-[#282828] overflow-hidden"
          >
            <div className="px-5 pt-5 pb-3">
              <h3 className="font-semibold text-sm">Recent Calls</h3>
            </div>
            <div className="divide-y divide-[#282828]">
              {recentCalls.map((call) => (
                <button
                  key={call.id}
                  onClick={() => navigate(`${basePath}/results/${call.id}`)}
                  className="w-full flex items-center justify-between px-5 py-3 hover:bg-[#282828] transition-colors"
                >
                  <div className="text-left">
                    <div className="flex items-center gap-1.5">
                      <span className="text-sm font-medium">
                        {(call as Record<string, unknown>).scenario
                          ? (
                              (call as Record<string, unknown>)
                                .scenario as Record<string, string>
                            ).title
                          : `Call #${call.id}`}
                      </span>
                      {call.companyId && (
                        <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[10px] font-semibold">
                          <Zap className="w-2.5 h-2.5" />
                          Hot Seat
                        </span>
                      )}
                    </div>
                    {call.companyName && (
                      <div className="flex items-center gap-1 mt-0.5">
                        <Building2
                          className="w-3 h-3"
                          style={{ color: call.companyBrandColor ?? "#1db954" }}
                        />
                        {call.companySlug ? (
                          <span
                            className="text-xs hover:underline cursor-pointer"
                            style={{ color: call.companyBrandColor ?? "#1db954" }}
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`${basePath}/companies/${call.companySlug}`);
                            }}
                          >
                            {call.companyName}
                          </span>
                        ) : (
                          <span
                            className="text-xs"
                            style={{ color: call.companyBrandColor ?? "#1db954" }}
                          >
                            {call.companyName}
                          </span>
                        )}
                        {call.buyerRoleTitle && (
                          <span className="text-xs text-[#535353]">· {call.buyerRoleTitle}</span>
                        )}
                      </div>
                    )}
                    <div className="text-xs text-[#535353]">
                      {call.endedAt
                        ? new Date(call.endedAt).toLocaleDateString()
                        : "In progress"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    {call.overallScore !== null && call.overallScore !== undefined && (
                      <span
                        className="text-sm font-semibold"
                        style={{ color: SCORE_COLOR(call.overallScore) }}
                      >
                        {call.overallScore.toFixed(1)}
                      </span>
                    )}
                    <ChevronRight className="w-4 h-4 text-[#535353]" />
                  </div>
                </button>
              ))}
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}
