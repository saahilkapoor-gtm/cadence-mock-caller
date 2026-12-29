import { useEffect, useRef, useState } from "react";
import { useRoute, useLocation, useSearch } from "wouter";
import { useGetCall, useListCalls } from "@workspace/api-client-react";
import { motion } from "framer-motion";
import {
  TrendingUp,
  Share2,
  RefreshCw,
  CheckCircle2,
  XCircle,
  ChevronDown,
  ChevronUp,
  Copy,
  Home,
  ExternalLink,
  Play,
  Pause,
  ArrowUpDown,
  ChevronRight,
  Building2,
  Zap,
  Mic,
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const SCORE_COLOR = (score: number) => {
  if (score >= 8) return "#1db954";
  if (score >= 6) return "#f59e0b";
  if (score >= 4) return "#ef4444";
  return "#a7a7a7";
};

function ScoreRing({ score, size = 80 }: { score: number; size?: number }) {
  const radius = size / 2 - 8;
  const circumference = 2 * Math.PI * radius;
  const fill = (score / 10) * circumference;

  return (
    <svg width={size} height={size}>
      <circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke="#282828"
        strokeWidth={6}
      />
      <motion.circle
        cx={size / 2}
        cy={size / 2}
        r={radius}
        fill="none"
        stroke={SCORE_COLOR(score)}
        strokeWidth={6}
        strokeLinecap="round"
        strokeDasharray={circumference}
        strokeDashoffset={circumference - fill}
        initial={{ strokeDashoffset: circumference }}
        animate={{ strokeDashoffset: circumference - fill }}
        transition={{ duration: 1.5, ease: "easeOut" }}
        transform={`rotate(-90 ${size / 2} ${size / 2})`}
      />
      <text
        x={size / 2}
        y={size / 2 + 5}
        textAnchor="middle"
        fill="white"
        fontSize={size / 4}
        fontWeight="bold"
      >
        {score.toFixed(1)}
      </text>
    </svg>
  );
}

type DimDef = {
  key: string;
  label: string;
  justKey: string;
};

const DIMENSIONS: DimDef[] = [
  { key: "rapport", label: "Rapport", justKey: "rapportJustification" },
  {
    key: "discoveryQuality",
    label: "Discovery",
    justKey: "discoveryJustification",
  },
  {
    key: "valueArticulation",
    label: "Value",
    justKey: "valueJustification",
  },
  {
    key: "objectionHandling",
    label: "Objections",
    justKey: "objectionJustification",
  },
  {
    key: "painIdentification",
    label: "Pain ID",
    justKey: "painJustification",
  },
  {
    key: "nextSteps",
    label: "Next Steps",
    justKey: "nextStepsJustification",
  },
];

export default function Results() {
  const [, params] = useRoute("/results/:callId");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const callId = parseInt(params?.callId ?? "0");

  const [showTranscript, setShowTranscript] = useState(false);
  const [pollingCount, setPollingCount] = useState(0);
  const [playingTurnIndex, setPlayingTurnIndex] = useState<number | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  const { data, isLoading, refetch } = useGetCall(callId, {
    refetchInterval: (d) =>
      d.state.data?.status !== "evaluated" ? 3000 : false,
  });

  useEffect(() => {
    if (data?.status !== "evaluated" && pollingCount < 40) {
      const timer = setTimeout(() => {
        setPollingCount((c) => c + 1);
        refetch();
      }, 3000);
      return () => clearTimeout(timer);
    }
  }, [data, pollingCount, refetch]);

  const score = data?.scoreDetail as Record<string, unknown> | null | undefined;

  const copyShareLink = async () => {
    const shareId = data?.shareId;
    if (!shareId) return;
    const url = `${window.location.origin}${basePath}/c/${shareId}`;
    await navigator.clipboard.writeText(url);
    toast({ title: "Link copied!", description: url });
  };

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#121212] flex items-center justify-center">
        <div className="text-center">
          <div className="w-8 h-8 border-2 border-[#1db954] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
          <p className="text-[#a7a7a7] text-sm">Loading results…</p>
        </div>
      </div>
    );
  }

  if (!data) return null;

  const isEvaluated = data.status === "evaluated";

  return (
    <div className="min-h-screen bg-[#121212] text-white pb-20">
      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={() => navigate(`${basePath}/`)}
            className="text-[#a7a7a7] hover:text-white flex items-center gap-1 text-sm"
          >
            <Home className="w-4 h-4" />
            Home
          </button>
          <div className="flex gap-2">
            <button
              onClick={copyShareLink}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#282828] text-[#a7a7a7] hover:text-white text-xs transition-colors"
            >
              <Share2 className="w-3.5 h-3.5" />
              Share
            </button>
            <button
              onClick={() =>
                navigate(`${basePath}/simulate/${data.scenario?.slug}`)
              }
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#1db954] text-black text-xs font-medium hover:bg-[#1ed760] transition-colors"
            >
              <RefreshCw className="w-3.5 h-3.5" />
              Retry
            </button>
          </div>
        </div>

        {!isEvaluated ? (
          <motion.div
            className="text-center py-16"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <div className="w-16 h-16 border-2 border-[#1db954] border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <h2 className="text-xl font-bold mb-2">Analyzing your call…</h2>
            <p className="text-[#a7a7a7] text-sm">
              Your AI coach is reviewing the transcript. This usually takes
              20–30 seconds.
            </p>
          </motion.div>
        ) : (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className="space-y-6"
          >
            {/* Overall Score */}
            <div className="bg-[#181818] rounded-2xl p-6 border border-[#282828] text-center">
              <p className="text-[#a7a7a7] text-sm mb-4">Overall Score</p>
              <div className="flex justify-center mb-4">
                <ScoreRing score={Number(score?.overallScore) || 0} size={100} />
              </div>
              <h2 className="text-lg font-semibold">
                {String(score?.verdict ?? "")}
              </h2>
              {score?.outroMessage && (
                <p className="text-[#a7a7a7] text-sm mt-2">
                  {String(score.outroMessage)}
                </p>
              )}
            </div>

            {/* Company context (shown when call was against a specific company) */}
            {data.companyName && (
              <div
                className="bg-[#181818] rounded-2xl p-5 border"
                style={{
                  borderColor: data.companyBrandColor
                    ? `${data.companyBrandColor}55`
                    : "#282828",
                }}
              >
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <div
                      className="w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
                      style={{
                        backgroundColor: `${data.companyBrandColor ?? "#1db954"}25`,
                        color: data.companyBrandColor ?? "#1db954",
                      }}
                    >
                      {data.companyName?.charAt(0).toUpperCase() ?? "?"}
                    </div>
                    <h3 className="font-semibold text-sm">Call Context</h3>
                  </div>
                  {data.companySlug && (
                    <button
                      onClick={() => navigate(`${basePath}/companies/${data.companySlug}`)}
                      className="flex items-center gap-1 text-xs text-[#a7a7a7] hover:text-[#1db954] transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      View profile
                    </button>
                  )}
                </div>
                <div className="space-y-2">
                  <div className="flex items-start justify-between gap-4">
                    <span className="text-xs text-[#a7a7a7] flex-shrink-0">Company</span>
                    {data.companySlug ? (
                      <button
                        onClick={() => navigate(`${basePath}/companies/${data.companySlug}`)}
                        className="text-sm font-medium text-right hover:text-[#1db954] transition-colors"
                      >
                        {data.companyName}
                      </button>
                    ) : (
                      <span className="text-sm font-medium text-right">{data.companyName}</span>
                    )}
                  </div>
                  {data.buyerRoleTitle && (
                    <div className="flex items-start justify-between gap-4">
                      <span className="text-xs text-[#a7a7a7] flex-shrink-0">Buyer Role</span>
                      <span className="text-sm text-right">{data.buyerRoleTitle}</span>
                    </div>
                  )}
                  {data.productPitch && (
                    <div className="flex items-start justify-between gap-4">
                      <span className="text-xs text-[#a7a7a7] flex-shrink-0">Your Pitch</span>
                      <span className="text-sm text-[#a7a7a7] text-right italic">&ldquo;{data.productPitch}&rdquo;</span>
                    </div>
                  )}
                </div>
              </div>
            )}

            {/* Dimension Scores */}
            <div className="bg-[#181818] rounded-2xl p-5 border border-[#282828]">
              <h3 className="font-semibold mb-4 flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-[#1db954]" />
                Skill Breakdown
              </h3>
              <div className="space-y-3">
                {DIMENSIONS.map((dim) => {
                  const val = Number(score?.[dim.key]) || 0;
                  const just = String(score?.[dim.justKey] ?? "");
                  return (
                    <div key={dim.key}>
                      <div className="flex justify-between items-center mb-1">
                        <span className="text-sm text-[#a7a7a7]">
                          {dim.label}
                        </span>
                        <span
                          className="text-sm font-semibold"
                          style={{ color: SCORE_COLOR(val) }}
                        >
                          {val.toFixed(1)}
                        </span>
                      </div>
                      <div className="w-full bg-[#282828] rounded-full h-1.5">
                        <motion.div
                          className="h-1.5 rounded-full"
                          style={{ backgroundColor: SCORE_COLOR(val) }}
                          initial={{ width: 0 }}
                          animate={{ width: `${(val / 10) * 100}%` }}
                          transition={{ duration: 1, ease: "easeOut" }}
                        />
                      </div>
                      {just && (
                        <p className="text-xs text-[#535353] mt-0.5">{just}</p>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>

            {/* MEDDIC */}
            <div className="bg-[#181818] rounded-2xl p-5 border border-[#282828]">
              <h3 className="font-semibold mb-4">MEDDIC Checklist</h3>
              <div className="grid grid-cols-2 gap-2">
                {[
                  ["meddicMetrics", "Metrics"],
                  ["meddicEconomicBuyer", "Economic Buyer"],
                  ["meddicDecisionCriteria", "Decision Criteria"],
                  ["meddicDecisionProcess", "Decision Process"],
                  ["meddicIdentifyPain", "Identify Pain"],
                  ["meddicChampion", "Champion"],
                ].map(([key, label]) => (
                  <div
                    key={key}
                    className="flex items-center gap-2 text-sm"
                  >
                    {score?.[key] ? (
                      <CheckCircle2 className="w-4 h-4 text-[#1db954] flex-shrink-0" />
                    ) : (
                      <XCircle className="w-4 h-4 text-[#535353] flex-shrink-0" />
                    )}
                    <span
                      className={
                        score?.[key] ? "text-white" : "text-[#535353]"
                      }
                    >
                      {label}
                    </span>
                  </div>
                ))}
              </div>
            </div>

            {/* Improvements */}
            {Array.isArray(score?.improvements) &&
              (score.improvements as unknown[]).length > 0 && (
                <div className="bg-[#181818] rounded-2xl p-5 border border-[#282828]">
                  <h3 className="font-semibold mb-4">Top Improvements</h3>
                  <div className="space-y-4">
                    {(
                      score.improvements as Array<{
                        category: string;
                        whatYouSaid: string;
                        whatToTryInstead: string;
                        whyItMatters: string;
                      }>
                    ).map((imp, i) => (
                      <div
                        key={i}
                        className="border border-[#282828] rounded-xl p-4"
                      >
                        <div className="text-xs text-[#a7a7a7] font-medium mb-2 uppercase tracking-wide">
                          {imp.category}
                        </div>
                        <div className="text-sm mb-2">
                          <span className="text-[#535353]">You said: </span>
                          <span className="italic">
                            &ldquo;{imp.whatYouSaid}&rdquo;
                          </span>
                        </div>
                        <div className="text-sm mb-2">
                          <span className="text-[#1db954]">Try instead: </span>
                          <span className="italic">
                            &ldquo;{imp.whatToTryInstead}&rdquo;
                          </span>
                        </div>
                        <div className="text-xs text-[#a7a7a7]">
                          {imp.whyItMatters}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            {/* Transcript toggle */}
            <div className="bg-[#181818] rounded-2xl border border-[#282828] overflow-hidden">
              <button
                onClick={() => setShowTranscript((v) => !v)}
                className="w-full flex items-center justify-between p-5 text-sm font-semibold hover:bg-[#282828] transition-colors"
              >
                <span>Transcript</span>
                {showTranscript ? (
                  <ChevronUp className="w-4 h-4 text-[#a7a7a7]" />
                ) : (
                  <ChevronDown className="w-4 h-4 text-[#a7a7a7]" />
                )}
              </button>
              {showTranscript && (
                <div className="px-5 pb-5 space-y-3 border-t border-[#282828] pt-4">
                  {(
                    data.turns as Array<{
                      role: string;
                      content: string;
                      audioUrl?: string | null;
                    }>
                  )?.map((turn, i) => {
                    const isPlaying = playingTurnIndex === i;

                    const handlePlayPause = () => {
                      if (isPlaying) {
                        activeAudioRef.current?.pause();
                        activeAudioRef.current = null;
                        setPlayingTurnIndex(null);
                      } else {
                        if (activeAudioRef.current) {
                          activeAudioRef.current.pause();
                          activeAudioRef.current = null;
                        }
                        const audio = new Audio(turn.audioUrl!);
                        activeAudioRef.current = audio;
                        setPlayingTurnIndex(i);
                        audio.play();
                        audio.onended = () => {
                          activeAudioRef.current = null;
                          setPlayingTurnIndex(null);
                        };
                      }
                    };

                    return (
                      <div
                        key={i}
                        className={`flex items-end gap-2 ${turn.role === "user" ? "justify-end" : "justify-start"}`}
                      >
                        {turn.role !== "user" && turn.audioUrl && (
                          <button
                            onClick={handlePlayPause}
                            className="flex-shrink-0 w-7 h-7 rounded-full bg-[#282828] border border-[#383838] flex items-center justify-center hover:bg-[#383838] transition-colors mb-0.5"
                            aria-label={isPlaying ? "Pause" : "Play"}
                          >
                            {isPlaying ? (
                              <Pause className="w-3 h-3 text-[#a7a7a7]" />
                            ) : (
                              <Play className="w-3 h-3 text-[#a7a7a7]" />
                            )}
                          </button>
                        )}
                        <div
                          className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                            turn.role === "user"
                              ? "bg-[#1db954] text-black rounded-br-sm"
                              : "bg-[#282828] text-white rounded-bl-sm"
                          }`}
                        >
                          {turn.content}
                        </div>
                        {turn.role === "user" && turn.audioUrl && (
                          <button
                            onClick={handlePlayPause}
                            className="flex-shrink-0 w-7 h-7 rounded-full bg-[#1db954]/20 border border-[#1db954]/30 flex items-center justify-center hover:bg-[#1db954]/30 transition-colors mb-0.5"
                            aria-label={isPlaying ? "Pause" : "Play"}
                          >
                            {isPlaying ? (
                              <Pause className="w-3 h-3 text-[#1db954]" />
                            ) : (
                              <Play className="w-3 h-3 text-[#1db954]" />
                            )}
                          </button>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Share CTA */}
            <div className="bg-gradient-to-r from-[#1db954]/20 to-[#006621]/10 rounded-2xl p-5 border border-[#1db954]/20">
              <h3 className="font-semibold mb-1">Share your results</h3>
              <p className="text-[#a7a7a7] text-sm mb-3">
                Show your team how you practiced.
              </p>
              <button
                onClick={copyShareLink}
                className="flex items-center gap-2 px-4 py-2 rounded-full bg-[#1db954] text-black text-sm font-semibold hover:bg-[#1ed760] transition-colors"
              >
                <Copy className="w-3.5 h-3.5" />
                Copy share link
              </button>
            </div>
          </motion.div>
        )}
      </div>
    </div>
  );
}

// ─── Results List ────────────────────────────────────────────────────────────

type SortOption = "date-desc" | "name-asc" | "headcount-desc" | "funding-asc" | "funding-desc" | "funding-headcount";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "date-desc", label: "Date (Newest first)" },
  { value: "name-asc", label: "Company (A–Z)" },
  { value: "headcount-desc", label: "Headcount (High–Low)" },
  { value: "funding-asc", label: "Funding (Early–Late)" },
  { value: "funding-desc", label: "Funding (Late–Early)" },
  { value: "funding-headcount", label: "Funding + Headcount" },
];

const DEFAULT_SORT: SortOption = "date-desc";

const FUNDING_ORDER = ["Seed", "Series A", "Series B", "Series C", "Late Stage", "Public"];

function parseHeadcount(headcount: string | null | undefined): number {
  if (!headcount) return 0;
  return parseInt(headcount.replace(/[,+\s]/g, ""), 10) || 0;
}

function getFundingRank(fundingStage: string | null | undefined): number {
  if (!fundingStage) return -1;
  const s = fundingStage.toLowerCase();
  if (s.includes("public")) return FUNDING_ORDER.indexOf("Public");
  if (s.includes("seed")) return FUNDING_ORDER.indexOf("Seed");
  if (s.includes("series a")) return FUNDING_ORDER.indexOf("Series A");
  if (s.includes("series b")) return FUNDING_ORDER.indexOf("Series B");
  if (s.includes("series c")) return FUNDING_ORDER.indexOf("Series C");
  if (
    s.includes("series d") || s.includes("series e") || s.includes("series f") ||
    s.includes("series g") || s.includes("pe-backed") || s.includes("late")
  ) return FUNDING_ORDER.indexOf("Late Stage");
  return -1;
}

export function ResultsList() {
  const [, navigate] = useLocation();
  const searchString = useSearch();
  const [sortOpen, setSortOpen] = useState(false);

  const { data: calls, isLoading } = useListCalls();

  const rawSort = new URLSearchParams(searchString).get("sort");
  const sortOption: SortOption =
    SORT_OPTIONS.some((o) => o.value === rawSort) ? (rawSort as SortOption) : DEFAULT_SORT;

  function setSort(value: SortOption) {
    const sp = new URLSearchParams(searchString);
    if (value === DEFAULT_SORT) {
      sp.delete("sort");
    } else {
      sp.set("sort", value);
    }
    const qs = sp.toString();
    navigate(`${basePath}/results${qs ? `?${qs}` : ""}`, { replace: true });
    setSortOpen(false);
  }

  const sorted = [...(calls ?? [])].sort((a, b) => {
    if (sortOption === "date-desc") {
      return new Date(b.startedAt).getTime() - new Date(a.startedAt).getTime();
    }
    if (sortOption === "name-asc") {
      const na = a.companyName ?? "";
      const nb = b.companyName ?? "";
      if (!na && !nb) return 0;
      if (!na) return 1;
      if (!nb) return -1;
      return na.localeCompare(nb);
    }
    if (sortOption === "headcount-desc") {
      return parseHeadcount(b.companyHeadcount) - parseHeadcount(a.companyHeadcount);
    }
    if (sortOption === "funding-asc") {
      const ra = getFundingRank(a.companyFundingStage);
      const rb = getFundingRank(b.companyFundingStage);
      if (ra === -1 && rb === -1) return 0;
      if (ra === -1) return 1;
      if (rb === -1) return -1;
      return ra - rb;
    }
    if (sortOption === "funding-desc") {
      const ra = getFundingRank(a.companyFundingStage);
      const rb = getFundingRank(b.companyFundingStage);
      if (ra === -1 && rb === -1) return 0;
      if (ra === -1) return 1;
      if (rb === -1) return -1;
      return rb - ra;
    }
    if (sortOption === "funding-headcount") {
      const ra = getFundingRank(a.companyFundingStage);
      const rb = getFundingRank(b.companyFundingStage);
      if (ra === -1 && rb === -1) return 0;
      if (ra === -1) return 1;
      if (rb === -1) return -1;
      const diff = ra - rb;
      if (diff !== 0) return diff;
      return parseHeadcount(b.companyHeadcount) - parseHeadcount(a.companyHeadcount);
    }
    return 0;
  });

  const currentSortLabel = SORT_OPTIONS.find((o) => o.value === sortOption)?.label ?? "Sort";

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#121212] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#1db954] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div
      className="min-h-screen bg-[#121212] text-white pb-20"
      onClick={() => setSortOpen(false)}
    >
      <div className="max-w-2xl mx-auto px-4 py-8">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <button
            onClick={() => navigate(`${basePath}/`)}
            className="text-[#a7a7a7] hover:text-white flex items-center gap-1 text-sm"
          >
            <Home className="w-4 h-4" />
            Home
          </button>
          {/* Sort dropdown */}
          <div className="relative" onClick={(e) => e.stopPropagation()}>
            <button
              onClick={() => setSortOpen((o) => !o)}
              className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                sortOption !== DEFAULT_SORT
                  ? "bg-[#1db954] text-black"
                  : "bg-[#282828] text-[#a7a7a7] hover:bg-[#3e3e3e] hover:text-white"
              }`}
            >
              <ArrowUpDown className="w-3 h-3" />
              {sortOption !== DEFAULT_SORT ? currentSortLabel : "Sort"}
              <ChevronDown className="w-3 h-3" />
            </button>
            {sortOpen && (
              <div className="absolute top-full mt-1 right-0 z-40 bg-[#1e1e1e] border border-[#3e3e3e] rounded-xl shadow-xl overflow-hidden min-w-[200px]">
                {SORT_OPTIONS.map((opt) => (
                  <button
                    key={opt.value}
                    onClick={() => setSort(opt.value)}
                    className={`w-full text-left px-4 py-2.5 text-xs transition-colors flex items-center justify-between ${
                      sortOption === opt.value
                        ? "bg-[#1db954]/10 text-[#1db954]"
                        : "text-[#a7a7a7] hover:bg-[#282828] hover:text-white"
                    }`}
                  >
                    {opt.label}
                    {sortOption === opt.value && (
                      <span className="w-1.5 h-1.5 rounded-full bg-[#1db954] flex-shrink-0" />
                    )}
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>

        <h1 className="text-2xl font-bold mb-6">My Results</h1>

        {sorted.length === 0 ? (
          <div className="text-center py-20 text-[#535353]">
            <Mic className="w-10 h-10 mx-auto mb-3 opacity-30" />
            <p className="text-sm">No calls yet. Start practicing to see your results here.</p>
            <button
              onClick={() => navigate(`${basePath}/`)}
              className="mt-4 px-4 py-2 rounded-full bg-[#1db954] text-black text-sm font-semibold hover:bg-[#1ed760] transition-colors"
            >
              Browse scenarios
            </button>
          </div>
        ) : (
          <div className="bg-[#181818] rounded-2xl border border-[#282828] overflow-hidden">
            <div className="divide-y divide-[#282828]">
              {sorted.map((call) => {
                const scenarioTitle =
                  call.scenario?.title ?? `Call #${call.id}`;
                return (
                  <button
                    key={call.id}
                    onClick={() => navigate(`${basePath}/results/${call.id}`)}
                    className="w-full flex items-center justify-between px-5 py-4 hover:bg-[#282828] transition-colors text-left"
                  >
                    <div className="flex-1 min-w-0 pr-3">
                      <div className="flex items-center gap-1.5 mb-0.5">
                        <span className="text-sm font-medium truncate">{scenarioTitle}</span>
                        {call.companyId && (
                          <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-amber-500/15 text-amber-400 text-[10px] font-semibold flex-shrink-0">
                            <Zap className="w-2.5 h-2.5" />
                            Hot Seat
                          </span>
                        )}
                      </div>
                      {call.companyName && (
                        <div className="flex items-center gap-1 mt-0.5">
                          <Building2
                            className="w-3 h-3 flex-shrink-0"
                            style={{ color: call.companyBrandColor ?? "#1db954" }}
                          />
                          <span
                            className="text-xs truncate"
                            style={{ color: call.companyBrandColor ?? "#1db954" }}
                          >
                            {call.companyName}
                          </span>
                          {call.buyerRoleTitle && (
                            <span className="text-xs text-[#535353] flex-shrink-0">· {call.buyerRoleTitle}</span>
                          )}
                        </div>
                      )}
                      <div className="text-xs text-[#535353] mt-0.5">
                        {call.endedAt
                          ? new Date(call.endedAt).toLocaleDateString()
                          : "In progress"}
                      </div>
                    </div>
                    <div className="flex items-center gap-2 flex-shrink-0">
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
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
