import { useState } from "react";
import { useRoute, useLocation } from "wouter";
import { useGetCompany } from "@workspace/api-client-react";
import { useListScenarios } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic, ChevronLeft, Building2, Users, TrendingUp, AlertCircle,
  UserCircle, ChevronRight, Target, Zap, Trophy, X, Phone, Loader2, CheckCircle
} from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

type BuyerRole = {
  title: string;
  seniority: string;
  context: string;
  likelyObjections: string[];
  talkTrackTips: string[];
};

export default function CompanyProfile() {
  const [, params] = useRoute("/companies/:slug");
  const [, navigate] = useLocation();
  const { toast } = useToast();
  const slug = params?.slug ?? "";

  const { data, isLoading } = useGetCompany(slug);
  const { data: scenarios } = useListScenarios();

  const [selectedRole, setSelectedRole] = useState<BuyerRole | null>(null);
  const [showModal, setShowModal] = useState(false);
  const [step, setStep] = useState<1 | 2>(1);
  const [productPitch, setProductPitch] = useState("");
  const [selectedScenarioSlug, setSelectedScenarioSlug] = useState<string>("");

  if (isLoading) {
    return (
      <div className="min-h-screen bg-[#14110e] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#ff5b33] animate-spin" />
      </div>
    );
  }

  if (!data?.company) {
    return (
      <div className="min-h-screen bg-[#14110e] flex items-center justify-center text-[#bfb2a2]">
        Company not found.
      </div>
    );
  }

  const { company, leaderboard } = data;
  const buyerRoles = company.buyerRoles as BuyerRole[];
  const painPoints = company.painPoints as string[];
  const color = company.brandColor && company.brandColor !== "#000000" ? company.brandColor : "#ff5b33";

  const handleStartPractice = (role: BuyerRole) => {
    setSelectedRole(role);
    setStep(1);
    setProductPitch("");
    setSelectedScenarioSlug(scenarios?.find((s) => s.callType === "cold_call")?.slug ?? scenarios?.[0]?.slug ?? "");
    setShowModal(true);
  };

  const handleLaunchCall = () => {
    if (!productPitch.trim()) {
      toast({ title: "Tell us what you're selling", description: "Enter your product/service in step 1.", variant: "destructive" });
      return;
    }
    if (!selectedScenarioSlug) {
      toast({ title: "Pick a scenario type", description: "Choose a call type to practice.", variant: "destructive" });
      return;
    }
    const params = new URLSearchParams({
      companyId: String(company.id),
      productPitch: productPitch.trim(),
      buyerRoleTitle: selectedRole?.title ?? "",
    });
    navigate(`${basePath}/simulate/${selectedScenarioSlug}?${params.toString()}`);
    setShowModal(false);
  };

  const callTypes = [
    { key: "cold_call", label: "Cold Call" },
    { key: "discovery", label: "Discovery" },
    { key: "demo", label: "Demo" },
    { key: "objection", label: "Objection Handling" },
  ];

  return (
    <div className="min-h-screen bg-[#14110e] text-white">
      {/* Header */}
      <header
        className="sticky top-0 z-50 bg-[#14110e]/90 backdrop-blur border-b border-[#2b251f]"
      >
        <div className="max-w-5xl mx-auto px-4 h-16 flex items-center gap-3">
          <button
            onClick={() => navigate(`${basePath}/companies`)}
            className="flex items-center gap-1 text-[#bfb2a2] hover:text-white transition-colors"
          >
            <ChevronLeft className="w-4 h-4" />
            <span className="text-sm">Companies</span>
          </button>
          <span className="text-[#75685b]">/</span>
          <span className="font-semibold text-sm">{company.name}</span>
        </div>
      </header>

      {/* Hero */}
      <div
        className="pt-10 pb-8 px-4"
        style={{ background: `linear-gradient(180deg, ${color}18 0%, #14110e 100%)` }}
      >
        <div className="max-w-5xl mx-auto">
          <div className="flex items-start gap-5">
            <div
              className="w-16 h-16 rounded-2xl flex items-center justify-center text-2xl font-bold flex-shrink-0"
              style={{ backgroundColor: `${color}25`, color: color === "#ff5b33" ? "#ff5b33" : color }}
            >
              {company.name.charAt(0)}
            </div>
            <div className="flex-1">
              <h1 className="text-3xl font-bold mb-1">{company.name}</h1>
              <div className="flex flex-wrap items-center gap-3 text-sm text-[#bfb2a2] mb-3">
                <span className="flex items-center gap-1">
                  <Building2 className="w-3.5 h-3.5" />
                  {company.industry}
                </span>
                <span className="flex items-center gap-1">
                  <Users className="w-3.5 h-3.5" />
                  {company.headcount}
                </span>
                <span className="flex items-center gap-1">
                  <TrendingUp className="w-3.5 h-3.5" />
                  {company.fundingStage}
                </span>
              </div>
              <p className="text-[#bfb2a2] text-sm leading-relaxed max-w-2xl">{company.description}</p>
            </div>
          </div>
        </div>
      </div>

      <main className="max-w-5xl mx-auto px-4 pb-16">
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Left column */}
          <div className="lg:col-span-2 space-y-6">
            {/* Pain Points */}
            <motion.div
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              className="bg-[#1d1915] rounded-2xl p-6 border border-[#2b251f]"
            >
              <h2 className="text-sm font-semibold text-[#bfb2a2] uppercase tracking-wide mb-4 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 text-amber-400" />
                Pain Points
              </h2>
              <ul className="space-y-2.5">
                {painPoints.map((p, i) => (
                  <li key={i} className="flex items-start gap-3 text-sm">
                    <span className="text-amber-400 mt-0.5 flex-shrink-0">•</span>
                    <span className="text-white leading-relaxed">{p}</span>
                  </li>
                ))}
              </ul>
            </motion.div>

            {/* Buyer Roles */}
            <div>
              <h2 className="text-sm font-semibold text-[#bfb2a2] uppercase tracking-wide mb-4 flex items-center gap-2">
                <UserCircle className="w-4 h-4 text-[#ff5b33]" />
                Buyer Personas — Pick one to practice against
              </h2>
              <div className="space-y-4">
                {buyerRoles.map((role, i) => (
                  <motion.div
                    key={i}
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className="bg-[#1d1915] rounded-2xl border border-[#2b251f] overflow-hidden"
                  >
                    <div className="p-5">
                      <div className="flex items-start justify-between mb-3">
                        <div>
                          <h3 className="font-semibold text-base">{role.title}</h3>
                          <span className="text-xs text-[#bfb2a2]">{role.seniority}</span>
                        </div>
                        <button
                          onClick={() => handleStartPractice(role)}
                          className="flex items-center gap-1.5 px-4 py-2 rounded-full text-xs font-semibold text-black transition-all hover:scale-105 active:scale-95"
                          style={{ backgroundColor: color }}
                        >
                          <Phone className="w-3.5 h-3.5" />
                          Practice
                        </button>
                      </div>
                      <p className="text-sm text-[#bfb2a2] leading-relaxed mb-4">{role.context}</p>

                      <div className="grid grid-cols-2 gap-4">
                        <div>
                          <p className="text-[10px] font-semibold text-[#75685b] uppercase tracking-wide mb-2 flex items-center gap-1">
                            <Target className="w-3 h-3" />
                            Likely Objections
                          </p>
                          <ul className="space-y-1.5">
                            {role.likelyObjections.map((obj, j) => (
                              <li key={j} className="text-xs text-red-400 flex items-start gap-1.5">
                                <span className="mt-0.5 flex-shrink-0">×</span>
                                <span>{obj}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                        <div>
                          <p className="text-[10px] font-semibold text-[#75685b] uppercase tracking-wide mb-2 flex items-center gap-1">
                            <Zap className="w-3 h-3" />
                            Talk Track Tips
                          </p>
                          <ul className="space-y-1.5">
                            {role.talkTrackTips.map((tip, j) => (
                              <li key={j} className="text-xs text-[#ff5b33] flex items-start gap-1.5">
                                <span className="mt-0.5 flex-shrink-0">✓</span>
                                <span>{tip}</span>
                              </li>
                            ))}
                          </ul>
                        </div>
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>
          </div>

          {/* Right column — Leaderboard */}
          <div className="space-y-4">
            <motion.div
              initial={{ opacity: 0, x: 16 }}
              animate={{ opacity: 1, x: 0 }}
              transition={{ delay: 0.2 }}
              className="bg-[#1d1915] rounded-2xl p-5 border border-[#2b251f]"
            >
              <h2 className="text-sm font-semibold text-[#bfb2a2] uppercase tracking-wide mb-4 flex items-center gap-2">
                <Trophy className="w-4 h-4 text-[#f59e0b]" />
                Top Calls
              </h2>
              {leaderboard.length === 0 ? (
                <div className="text-center py-8">
                  <Trophy className="w-8 h-8 text-[#2b251f] mx-auto mb-2" />
                  <p className="text-[#75685b] text-xs">No calls yet. Be the first!</p>
                </div>
              ) : (
                <ol className="space-y-3">
                  {leaderboard.map((entry, i) => {
                    const callTypeLabel: Record<string, string> = {
                      cold_call: "Cold Call", discovery: "Discovery", demo: "Demo",
                      negotiation: "Negotiation", objection: "Objection", closing: "Closing",
                    };
                    return (
                      <li key={entry.callId} className="flex items-start gap-3">
                        <span className={`w-6 h-6 rounded-full flex items-center justify-center text-xs font-bold flex-shrink-0 mt-0.5 ${
                          i === 0 ? "bg-[#f59e0b] text-black" :
                          i === 1 ? "bg-[#bfb2a2] text-black" :
                          i === 2 ? "bg-[#cd7f32] text-black" :
                          "bg-[#2b251f] text-[#bfb2a2]"
                        }`}>
                          {i + 1}
                        </span>
                        <div className="flex-1 min-w-0">
                          <p className="text-xs font-medium text-white truncate">
                            {entry.maskedUserId}
                          </p>
                          <p className="text-[10px] text-[#75685b] flex items-center gap-1.5 mt-0.5">
                            <span>{callTypeLabel[entry.callType ?? ""] ?? entry.callType ?? "—"}</span>
                            {entry.buyerRoleTitle && (
                              <>
                                <span>·</span>
                                <span className="truncate">{entry.buyerRoleTitle}</span>
                              </>
                            )}
                          </p>
                          <p className="text-[10px] text-[#75685b]">
                            {new Date(entry.startedAt).toLocaleDateString()}
                          </p>
                        </div>
                        <span className="text-sm font-bold flex-shrink-0" style={{ color }}>
                          {entry.overallScore != null ? `${entry.overallScore.toFixed(1)}/10` : "—"}
                        </span>
                      </li>
                    );
                  })}
                </ol>
              )}
            </motion.div>

            <button
              onClick={() => handleStartPractice(buyerRoles[0])}
              className="w-full py-3 rounded-xl font-semibold text-sm text-black transition-all hover:scale-105 active:scale-95 flex items-center justify-center gap-2"
              style={{ backgroundColor: color }}
            >
              <Mic className="w-4 h-4" />
              Practice Calling {company.name}
            </button>
          </div>
        </div>
      </main>

      {/* 2-Step Call Setup Modal */}
      <AnimatePresence>
        {showModal && (
          <motion.div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="bg-[#1d1915] rounded-2xl border border-[#2b251f] w-full max-w-md overflow-hidden"
              initial={{ scale: 0.92, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 20 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
            >
              {/* Modal header */}
              <div className="flex items-center justify-between p-5 border-b border-[#2b251f]">
                <div>
                  <p className="text-xs text-[#bfb2a2] mb-0.5">
                    Calling {company.name} — {selectedRole?.title}
                  </p>
                  <div className="flex items-center gap-2">
                    {[1, 2].map((s) => (
                      <div key={s} className="flex items-center gap-1">
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${
                          step >= s ? "bg-[#ff5b33] text-black" : "bg-[#2b251f] text-[#75685b]"
                        }`}>
                          {step > s ? <CheckCircle className="w-3.5 h-3.5" /> : s}
                        </div>
                        {s < 2 && <div className={`w-8 h-0.5 ${step > s ? "bg-[#ff5b33]" : "bg-[#2b251f]"}`} />}
                      </div>
                    ))}
                  </div>
                </div>
                <button
                  onClick={() => setShowModal(false)}
                  className="text-[#75685b] hover:text-white transition-colors"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Step 1: What are you selling? */}
              {step === 1 && (
                <div className="p-5">
                  <h3 className="font-semibold text-lg mb-1">What are you selling?</h3>
                  <p className="text-[#bfb2a2] text-sm mb-4">
                    Describe your product or service in 1-2 sentences. This helps tailor the prospect's responses.
                  </p>
                  <textarea
                    autoFocus
                    value={productPitch}
                    onChange={(e) => setProductPitch(e.target.value)}
                    placeholder="e.g. We help sales teams close more deals by automating follow-up emails and surfacing deal risk alerts in real-time."
                    className="w-full bg-[#2b251f] border border-[#40372e] focus:border-[#ff5b33] rounded-xl p-3.5 text-sm text-white resize-none h-28 outline-none transition-colors"
                  />
                  <button
                    onClick={() => productPitch.trim() && setStep(2)}
                    disabled={!productPitch.trim()}
                    className="mt-4 w-full py-3 rounded-xl font-semibold text-sm text-black flex items-center justify-center gap-2 transition-all hover:scale-105 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
                    style={{ backgroundColor: color }}
                  >
                    Next: Pick call type
                    <ChevronRight className="w-4 h-4" />
                  </button>
                </div>
              )}

              {/* Step 2: What type of call? */}
              {step === 2 && (
                <div className="p-5">
                  <h3 className="font-semibold text-lg mb-1">What type of call?</h3>
                  <p className="text-[#bfb2a2] text-sm mb-4">
                    Choose the scenario type you want to practice with <span className="text-white font-medium">{selectedRole?.title}</span> at {company.name}.
                  </p>

                  <div className="space-y-2 mb-5">
                    {callTypes.map(({ key, label }) => {
                      const available = scenarios?.find((s) => s.callType === key);
                      const scenSlug = available?.slug ?? "";
                      const isSelected = selectedScenarioSlug === scenSlug;
                      return (
                        <button
                          key={key}
                          disabled={!available}
                          onClick={() => available && setSelectedScenarioSlug(scenSlug)}
                          className={`w-full text-left px-4 py-3 rounded-xl text-sm border transition-all ${
                            isSelected
                              ? "border-[#ff5b33] bg-[#ff5b33]/10 text-white"
                              : available
                              ? "border-[#2b251f] bg-[#2b251f] text-[#bfb2a2] hover:border-[#75685b] hover:text-white"
                              : "border-[#2b251f] bg-[#221d18] text-[#75685b] cursor-not-allowed"
                          }`}
                        >
                          <span className="font-medium">{label}</span>
                          {!available && (
                            <span className="ml-2 text-xs text-[#75685b]">(not available)</span>
                          )}
                        </button>
                      );
                    })}
                  </div>

                  <div className="flex gap-3">
                    <button
                      onClick={() => setStep(1)}
                      className="px-4 py-3 rounded-xl text-sm text-[#bfb2a2] hover:text-white border border-[#2b251f] hover:border-[#75685b] transition-colors"
                    >
                      Back
                    </button>
                    <button
                      onClick={handleLaunchCall}
                      disabled={!selectedScenarioSlug}
                      className="flex-1 py-3 rounded-xl font-semibold text-sm text-black flex items-center justify-center gap-2 transition-all hover:scale-105 active:scale-95 disabled:opacity-40 disabled:cursor-not-allowed disabled:hover:scale-100"
                      style={{ backgroundColor: color }}
                    >
                      <Phone className="w-4 h-4" />
                      Start Call
                    </button>
                  </div>
                </div>
              )}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
