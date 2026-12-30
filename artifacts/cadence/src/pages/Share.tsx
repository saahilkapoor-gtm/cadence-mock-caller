import { useEffect, useRef, useState } from "react";
import { useRoute } from "wouter";
import { useGetPublicCall } from "@workspace/api-client-react";
import { motion } from "framer-motion";
import { Mic, TrendingUp, Building2, Play, Pause } from "lucide-react";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const SCORE_COLOR = (score: number) => {
  if (score >= 8) return "#ff5b33";
  if (score >= 6) return "#f59e0b";
  if (score >= 4) return "#ef4444";
  return "#bfb2a2";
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
        stroke="#2b251f"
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

export default function SharePage() {
  const [, params] = useRoute("/c/:shareId");
  const shareId = params?.shareId ?? "";
  const [playingTurnIndex, setPlayingTurnIndex] = useState<number | null>(null);
  const activeAudioRef = useRef<HTMLAudioElement | null>(null);

  useEffect(() => {
    return () => {
      activeAudioRef.current?.pause();
      activeAudioRef.current = null;
    };
  }, []);

  const { data, isLoading, error } = useGetPublicCall(shareId);

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#14110e] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#ff5b33] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (error || !data) {
    return (
      <div className="min-h-screen bg-[#14110e] flex flex-col items-center justify-center text-white">
        <p className="text-[#bfb2a2] mb-4">Call not found or not yet ready.</p>
        <a
          href={`${basePath}/`}
          className="text-[#ff5b33] hover:underline text-sm"
        >
          Try Cadence free
        </a>
      </div>
    );
  }

  const score = data.scoreDetail as Record<string, unknown> | null | undefined;
  const overallScore = Number(score?.overallScore) || 0;
  const colorPrimary =
    (data.scenario as Record<string, unknown> | null)?.colorPalette
      ? (
          (data.scenario as Record<string, unknown>)
            .colorPalette as Record<string, string>
        ).primary
      : "#ff5b33";
  const companyName = data.call.companyName;
  const companyBrandColor = data.call.companyBrandColor;
  const companySlug = data.call.companySlug;

  return (
    <div
      className="min-h-screen text-white pb-20"
      style={{
        background: `linear-gradient(180deg, ${colorPrimary}18 0%, #14110e 30%)`,
      }}
    >
      <div className="max-w-lg mx-auto px-4 py-10">
        {/* Logo */}
        <div className="flex items-center gap-2 mb-8">
          <div className="w-7 h-7 rounded-full bg-[#ff5b33] flex items-center justify-center">
            <Mic className="w-3.5 h-3.5 text-black" />
          </div>
          <span className="font-bold text-base tracking-tight">Cadence</span>
        </div>

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          className="space-y-5"
        >
          <div className="text-center">
            <p className="text-[#bfb2a2] text-sm mb-1">
              {data.userName ?? "A Cadence user"} practiced
            </p>
            <h1 className="text-2xl font-bold">
              {(data.scenario as Record<string, string> | null)?.title ??
                "Sales Call"}
            </h1>
          </div>

          <div className="bg-[#1d1915] rounded-2xl p-6 border border-[#2b251f] text-center">
            <div className="flex justify-center mb-3">
              <ScoreRing score={overallScore} size={100} />
            </div>
            <p className="font-semibold">{String(score?.verdict ?? "")}</p>
            {score?.outroMessage && (
              <p className="text-[#bfb2a2] text-sm mt-1">
                {String(score.outroMessage)}
              </p>
            )}
          </div>

          {/* Company Call Context */}
          {companyName && (
            <div
              className="bg-[#1d1915] rounded-2xl p-5 border"
              style={{
                borderColor: companyBrandColor
                  ? `${companyBrandColor}55`
                  : "#2b251f",
              }}
            >
              <div className="flex items-center gap-2 mb-3">
                <div
                  className="w-7 h-7 rounded-full flex items-center justify-center text-sm font-bold flex-shrink-0"
                  style={{
                    backgroundColor: `${companyBrandColor ?? "#ff5b33"}25`,
                    color: companyBrandColor ?? "#ff5b33",
                  }}
                >
                  {companyName.charAt(0).toUpperCase()}
                </div>
                <h3 className="font-semibold text-sm">Call Context</h3>
              </div>
              <div className="flex items-center gap-2 text-xs text-[#bfb2a2]">
                <Building2
                  className="w-3.5 h-3.5 flex-shrink-0"
                  style={{ color: companyBrandColor ?? "#ff5b33" }}
                />
                <span>Practiced against{" "}
                  {companySlug ? (
                    <a
                      href={`${basePath}/companies/${companySlug}`}
                      className="font-medium hover:underline"
                      style={{ color: companyBrandColor ?? "#ffffff" }}
                    >
                      {companyName}
                    </a>
                  ) : (
                    <span className="text-white font-medium">{companyName}</span>
                  )}
                </span>
              </div>
            </div>
          )}

          {/* Transcript preview */}
          <div className="bg-[#1d1915] rounded-2xl p-5 border border-[#2b251f]">
            <h3 className="font-semibold mb-3 text-sm flex items-center gap-2">
              <TrendingUp className="w-4 h-4 text-[#ff5b33]" />
              Call Highlights
            </h3>
            <div className="space-y-2 max-h-64 overflow-y-auto">
              {(
                data.turns as Array<{
                  role: string;
                  content: string;
                  audioUrl?: string | null;
                }>
              )?.slice(0, 10).map((turn, i) => {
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
                        className="flex-shrink-0 w-7 h-7 rounded-full bg-[#2b251f] border border-[#3a322a] flex items-center justify-center hover:bg-[#3a322a] transition-colors mb-0.5"
                        aria-label={isPlaying ? "Pause" : "Play"}
                      >
                        {isPlaying ? (
                          <Pause className="w-3 h-3 text-[#bfb2a2]" />
                        ) : (
                          <Play className="w-3 h-3 text-[#bfb2a2]" />
                        )}
                      </button>
                    )}
                    <div
                      className={`max-w-[80%] rounded-xl px-3 py-2 text-xs ${
                        turn.role === "user"
                          ? "bg-[#ff5b33] text-black"
                          : "bg-[#2b251f] text-white"
                      }`}
                    >
                      {turn.content}
                    </div>
                    {turn.role === "user" && turn.audioUrl && (
                      <button
                        onClick={handlePlayPause}
                        className="flex-shrink-0 w-7 h-7 rounded-full bg-[#ff5b33]/20 border border-[#ff5b33]/30 flex items-center justify-center hover:bg-[#ff5b33]/30 transition-colors mb-0.5"
                        aria-label={isPlaying ? "Pause" : "Play"}
                      >
                        {isPlaying ? (
                          <Pause className="w-3 h-3 text-[#ff5b33]" />
                        ) : (
                          <Play className="w-3 h-3 text-[#ff5b33]" />
                        )}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          <div className="text-center">
            <a
              href={`${basePath}/`}
              className="inline-flex items-center gap-2 px-6 py-3 rounded-full font-semibold text-black text-sm"
              style={{ backgroundColor: colorPrimary }}
            >
              <Mic className="w-4 h-4" />
              Try Cadence free
            </a>
          </div>
        </motion.div>
      </div>
    </div>
  );
}
