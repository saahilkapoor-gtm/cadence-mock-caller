import { useState, useEffect, useRef } from "react";
import { useLocation } from "wouter";
import {
  useListScenarios, useGetMyStats, useGetMyStreak,
  getRandomCompany, useListCompanies,
} from "@workspace/api-client-react";
import { useUser } from "@clerk/react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Mic, TrendingUp, Flame, User, ChevronRight, Sparkles,
  Zap, X, Building2, Users, Target, Phone, CheckCircle,
  Loader2, Search, ChevronLeft, Briefcase, BookOpen, DollarSign, Shield,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { useToast } from "@/hooks/use-toast";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");
const LS_PITCH_KEY = "cadence_last_product_pitch";
const LS_SELL_SIDE_KEY = "cadence_last_sell_side_company_id";

const DIFFICULTY_COLOR: Record<string, string> = {
  beginner: "#1db954",
  intermediate: "#f59e0b",
  advanced: "#ef4444",
  expert: "#a855f7",
};

const CALL_TYPE_LABEL: Record<string, string> = {
  cold_call: "Cold Call",
  discovery: "Discovery",
  demo: "Demo",
  negotiation: "Negotiation",
  objection: "Objection",
  closing: "Closing",
};

type BuyerRole = {
  title: string;
  seniority: string;
  context: string;
  likelyObjections: string[];
  talkTrackTips: string[];
};

type SellSideData = {
  products: string[];
  valueProposition: string;
  targetCustomer: string;
  pricingModel: string;
  competitors: string[];
  deepQuestionsForProspect: string[];
};

// Hot Seat: idle | loading | brief (2 panels, no modal after)
type HotSeatState =
  | { phase: "idle" }
  | { phase: "loading" }
  | { phase: "brief"; panel: 1 | 2; companyId: number; companyName: string; industry: string; headcount: string; fundingStage: string; description: string; painPoints: string[]; role: BuyerRole; brandColor: string; secondsLeft: number };

// 3-step call setup modal
type CallSetupModal = {
  scenarioSlug: string;
  scenarioColor: string;
  step: 1 | 2 | 3;
  // Step 1: sell-side company picker
  sellSideSearch: string;
  sellSideCompanyId: number | null;
  sellSideCompanyName: string | null;
  sellSideSlug: string | null;
  sellSideData: SellSideData | null;
  // Step 2: product pitch
  productPitch: string;
  // Step 3: buy-side company + role
  companySearch: string;
  selectedCompanyId: number | null;
  selectedCompanyName: string | null;
  selectedBuyerRoles: BuyerRole[];
  selectedRoleTitle: string | null;
};

export default function Home() {
  const [, navigate] = useLocation();
  const { user } = useUser();
  const { toast } = useToast();
  const [filter, setFilter] = useState<string>("all");
  const [hotSeat, setHotSeat] = useState<HotSeatState>({ phase: "idle" });
  const [callSetup, setCallSetup] = useState<CallSetupModal | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const { data: scenarios, isLoading: scenariosLoading } = useListScenarios();
  const { data: stats } = useGetMyStats();
  const { data: streak } = useGetMyStreak();
  const { data: allCompanies } = useListCompanies();

  const filteredScenarios = scenarios?.filter(
    (s) => filter === "all" || s.callType === filter,
  );
  const callTypes = ["all", "cold_call", "discovery", "demo", "negotiation", "objection", "closing"];

  // All companies available for sell-side picker — show brief only when sellSideData exists
  const sellSideCompanies = allCompanies ?? [];

  // Countdown timer for Hot Seat brief
  useEffect(() => {
    if (hotSeat.phase !== "brief") {
      if (timerRef.current) clearInterval(timerRef.current);
      return;
    }
    if (hotSeat.secondsLeft <= 0) {
      if (timerRef.current) clearInterval(timerRef.current);
      const { companyId, role } = hotSeat;
      launchHotSeatCall(companyId, role.title);
      return;
    }
    timerRef.current = setInterval(() => {
      setHotSeat((prev) =>
        prev.phase === "brief" ? { ...prev, secondsLeft: prev.secondsLeft - 1 } : prev
      );
    }, 1000);
    return () => { if (timerRef.current) clearInterval(timerRef.current); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [hotSeat.phase === "brief" ? hotSeat.secondsLeft : null, hotSeat.phase]);

  const launchHotSeatCall = (companyId: number, roleTitle: string) => {
    const coldCallScenario = scenarios?.find((s) => s.callType === "cold_call") ?? scenarios?.[0];
    if (!coldCallScenario) {
      toast({ title: "No scenarios available", variant: "destructive" });
      setHotSeat({ phase: "idle" });
      return;
    }
    const qp = new URLSearchParams({ companyId: String(companyId), buyerRoleTitle: roleTitle });
    navigate(`${basePath}/simulate/${coldCallScenario.slug}?${qp.toString()}`);
    setHotSeat({ phase: "idle" });
  };

  const handleHotSeat = async () => {
    setHotSeat({ phase: "loading" });
    try {
      const data = await getRandomCompany();
      if (!data) throw new Error("No data");
      const company = data.company;
      const role = data.assignedRole as BuyerRole;
      const painPoints = company.painPoints as string[];
      const brandColor = company.brandColor && company.brandColor !== "#000000" ? company.brandColor : "#1db954";
      setHotSeat({ phase: "brief", panel: 1, companyId: company.id, companyName: company.name, industry: company.industry, headcount: company.headcount, fundingStage: company.fundingStage, description: company.description, painPoints, role, brandColor, secondsLeft: 60 });
    } catch {
      toast({ title: "Failed to load Hot Seat", description: "Try again.", variant: "destructive" });
      setHotSeat({ phase: "idle" });
    }
  };

  const handleReadyEarly = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    if (hotSeat.phase !== "brief") return;
    launchHotSeatCall(hotSeat.companyId, hotSeat.role.title);
  };

  const dismissHotSeat = () => {
    if (timerRef.current) clearInterval(timerRef.current);
    setHotSeat({ phase: "idle" });
  };

  // Open 3-step call setup modal for a scenario card
  const handleScenarioClick = (scenarioSlug: string, scenarioColor: string) => {
    const savedPitch = localStorage.getItem(LS_PITCH_KEY) ?? "";
    const savedSellSideId = localStorage.getItem(LS_SELL_SIDE_KEY);
    const savedSellSideCompany = savedSellSideId && allCompanies
      ? allCompanies.find((c) => c.id === parseInt(savedSellSideId)) ?? null
      : null;
    setCallSetup({
      scenarioSlug, scenarioColor, step: 1,
      sellSideSearch: "",
      sellSideCompanyId: savedSellSideCompany?.id ?? null,
      sellSideCompanyName: savedSellSideCompany?.name ?? null,
      sellSideSlug: savedSellSideCompany?.slug ?? null,
      sellSideData: (savedSellSideCompany?.sellSideData as SellSideData | null) ?? null,
      productPitch: savedPitch,
      companySearch: "", selectedCompanyId: null, selectedCompanyName: null, selectedBuyerRoles: [], selectedRoleTitle: null,
    });
  };

  const handleLaunchFromSetup = () => {
    if (!callSetup) return;
    if (callSetup.productPitch.trim()) {
      localStorage.setItem(LS_PITCH_KEY, callSetup.productPitch.trim());
    }
    const qp = new URLSearchParams();
    if (callSetup.productPitch.trim()) qp.set("productPitch", callSetup.productPitch.trim());
    if (callSetup.selectedCompanyId) qp.set("companyId", String(callSetup.selectedCompanyId));
    if (callSetup.selectedRoleTitle) qp.set("buyerRoleTitle", callSetup.selectedRoleTitle);
    if (callSetup.sellSideCompanyId) qp.set("sellSideCompanyId", String(callSetup.sellSideCompanyId));
    if (callSetup.sellSideSlug) qp.set("sellSideSlug", callSetup.sellSideSlug);
    const query = qp.toString();
    navigate(`${basePath}/simulate/${callSetup.scenarioSlug}${query ? `?${query}` : ""}`);
    setCallSetup(null);
  };

  const selectSellSideCompany = (id: number | null, name: string | null, slug: string | null, sd: SellSideData | null) => {
    setCallSetup((prev) => prev ? { ...prev, sellSideCompanyId: id, sellSideCompanyName: name, sellSideSlug: slug, sellSideData: sd } : null);
  };

  const selectBuySideCompany = (id: number | null, name: string | null, roles: BuyerRole[]) => {
    setCallSetup((prev) => prev ? { ...prev, selectedCompanyId: id, selectedCompanyName: name, selectedBuyerRoles: roles, selectedRoleTitle: roles[0]?.title ?? null } : null);
  };

  const briefColor = hotSeat.phase === "brief" ? hotSeat.brandColor : "#1db954";
  const setupColor = callSetup?.scenarioColor ?? "#1db954";

  const filteredSellSideCompanies = sellSideCompanies.filter((c) =>
    !callSetup?.sellSideSearch || c.name.toLowerCase().includes(callSetup.sellSideSearch.toLowerCase())
  );

  const filteredBuySideCompanies = allCompanies?.filter((c) =>
    !callSetup?.companySearch || c.name.toLowerCase().includes(callSetup.companySearch.toLowerCase())
  ).slice(0, 6) ?? [];

  return (
    <div className="min-h-screen bg-[#121212] text-white">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#121212]/90 backdrop-blur border-b border-[#282828]">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-full bg-[#1db954] flex items-center justify-center">
              <Mic className="w-4 h-4 text-black" />
            </div>
            <span className="font-bold text-lg tracking-tight">Cadence</span>
          </div>
          <div className="flex items-center gap-3">
            <button onClick={() => navigate(`${basePath}/companies`)} className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#282828] text-[#a7a7a7] hover:bg-[#3e3e3e] hover:text-white text-xs font-medium transition-colors">
              <Building2 className="w-3.5 h-3.5" />
              Companies
            </button>
            {streak && streak.currentStreak > 0 && (
              <div className="flex items-center gap-1 text-sm text-[#f59e0b]">
                <Flame className="w-4 h-4" />
                <span className="font-semibold">{streak.currentStreak}</span>
              </div>
            )}
            <button onClick={() => navigate(`${basePath}/profile`)} className="w-8 h-8 rounded-full bg-[#282828] flex items-center justify-center hover:bg-[#3e3e3e] transition-colors">
              {user?.imageUrl ? (
                <img src={user.imageUrl} alt="Profile" className="w-8 h-8 rounded-full object-cover" />
              ) : (
                <User className="w-4 h-4 text-[#a7a7a7]" />
              )}
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-6xl mx-auto px-4 py-8">
        {/* Hero */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <h1 className="text-4xl font-bold mb-2">
            Good {new Date().getHours() < 12 ? "morning" : new Date().getHours() < 17 ? "afternoon" : "evening"},{" "}
            <span className="text-[#1db954]">{user?.firstName ?? "rep"}</span>
          </h1>
          <p className="text-[#a7a7a7] mb-6">Pick a scenario — or go Hot Seat for a surprise challenge.</p>
          <motion.button
            onClick={handleHotSeat}
            disabled={hotSeat.phase === "loading"}
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.97 }}
            className="inline-flex items-center gap-2.5 px-6 py-3.5 rounded-2xl font-bold text-black text-sm transition-all disabled:opacity-70"
            style={{ background: "linear-gradient(135deg, #ff6b35, #ff3d57)", boxShadow: "0 0 30px #ff3d5740" }}
          >
            {hotSeat.phase === "loading" ? <Loader2 className="w-5 h-5 animate-spin" /> : <Zap className="w-5 h-5" />}
            Hot Seat
            <span className="text-xs font-normal opacity-80 ml-1">Random company + buyer</span>
          </motion.button>
        </motion.div>

        {/* Stats Row */}
        {stats && (
          <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.1 }} className="grid grid-cols-3 gap-4 mb-10">
            <div className="bg-[#181818] rounded-xl p-4 border border-[#282828]">
              <div className="text-[#a7a7a7] text-xs mb-1 flex items-center gap-1"><TrendingUp className="w-3 h-3" />Avg Score</div>
              <div className="text-2xl font-bold text-[#1db954]">{stats.averageScore !== null ? `${stats.averageScore}/10` : "—"}</div>
            </div>
            <div className="bg-[#181818] rounded-xl p-4 border border-[#282828]">
              <div className="text-[#a7a7a7] text-xs mb-1 flex items-center gap-1"><Mic className="w-3 h-3" />Calls Done</div>
              <div className="text-2xl font-bold">{stats.callsCompleted}</div>
            </div>
            <div className="bg-[#181818] rounded-xl p-4 border border-[#282828]">
              <div className="text-[#a7a7a7] text-xs mb-1 flex items-center gap-1"><Sparkles className="w-3 h-3" />Focus Area</div>
              <div className="text-sm font-semibold truncate">{stats.topGrowthArea ?? "—"}</div>
            </div>
          </motion.div>
        )}

        {/* Filter Pills */}
        <div className="flex gap-2 mb-6 overflow-x-auto pb-2 scrollbar-none">
          {callTypes.map((type) => (
            <button key={type} onClick={() => setFilter(type)} className={`px-4 py-1.5 rounded-full text-sm font-medium whitespace-nowrap transition-colors ${filter === type ? "bg-white text-black" : "bg-[#282828] text-[#a7a7a7] hover:bg-[#3e3e3e] hover:text-white"}`}>
              {type === "all" ? "All" : CALL_TYPE_LABEL[type]}
            </button>
          ))}
        </div>

        {/* Scenarios Grid */}
        {scenariosLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="bg-[#181818] rounded-2xl h-48 animate-pulse border border-[#282828]" />
            ))}
          </div>
        ) : (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ delay: 0.2 }} className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredScenarios?.map((scenario, i) => (
              <motion.div
                key={scenario.id}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.05 }}
                onClick={() => handleScenarioClick(scenario.slug, scenario.colorPalette?.primary ?? "#1db954")}
                className="group bg-[#181818] hover:bg-[#282828] rounded-2xl p-5 border border-[#282828] hover:border-[#535353] cursor-pointer transition-all"
              >
                <div className="w-12 h-12 rounded-full mb-4 flex items-center justify-center" style={{ background: `radial-gradient(circle at 40% 40%, ${scenario.colorPalette?.primary ?? "#1db954"}, ${scenario.colorPalette?.secondary ?? "#006621"})`, boxShadow: `0 0 24px ${scenario.colorPalette?.primary ?? "#1db954"}40` }}>
                  <Mic className="w-5 h-5 text-white" />
                </div>
                <div className="flex items-start justify-between mb-2">
                  <h3 className="font-semibold text-sm leading-tight pr-2 group-hover:text-white">{scenario.title}</h3>
                  <ChevronRight className="w-4 h-4 text-[#535353] group-hover:text-white flex-shrink-0 transition-colors" />
                </div>
                <p className="text-[#a7a7a7] text-xs mb-3 line-clamp-2">{scenario.personaName} · {scenario.company}</p>
                <div className="flex gap-2">
                  <Badge className="text-xs px-2 py-0.5 rounded-full border-0" style={{ backgroundColor: `${DIFFICULTY_COLOR[scenario.difficulty] ?? "#1db954"}20`, color: DIFFICULTY_COLOR[scenario.difficulty] ?? "#1db954" }}>
                    {scenario.difficulty}
                  </Badge>
                  <Badge className="text-xs px-2 py-0.5 rounded-full bg-[#282828] text-[#a7a7a7] border-0">
                    {CALL_TYPE_LABEL[scenario.callType] ?? scenario.callType}
                  </Badge>
                </div>
              </motion.div>
            ))}
          </motion.div>
        )}
      </main>

      {/* ===== HOT SEAT 2-PANEL BRIEF OVERLAY ===== */}
      <AnimatePresence>
        {hotSeat.phase === "brief" && (
          <motion.div key="brief" className="fixed inset-0 z-50 flex flex-col bg-[#0e0e0e]" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0, scale: 0.97 }}>
            {/* Top bar */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#282828] flex-shrink-0">
              <div className="flex items-center gap-3">
                <Zap className="w-5 h-5 text-[#ff3d57]" />
                <span className="font-bold text-sm">Hot Seat Brief</span>
                <div className="flex items-center gap-1 ml-4">
                  {([1, 2] as const).map((p) => (
                    <button
                      key={p}
                      onClick={() => setHotSeat((prev) => prev.phase === "brief" ? { ...prev, panel: p } : prev)}
                      className={`px-3 py-1 rounded-full text-xs font-medium transition-colors ${hotSeat.panel === p ? "text-black" : "bg-[#282828] text-[#535353] hover:text-[#a7a7a7]"}`}
                      style={hotSeat.panel === p ? { backgroundColor: briefColor } : {}}
                    >
                      {p === 1 ? "Company" : "Prospect"}
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex items-center gap-4">
                <div className="relative w-11 h-11">
                  <svg className="absolute inset-0 -rotate-90" viewBox="0 0 44 44">
                    <circle cx="22" cy="22" r="18" fill="none" stroke="#282828" strokeWidth="3" />
                    <circle cx="22" cy="22" r="18" fill="none" stroke={briefColor} strokeWidth="3" strokeDasharray={`${2 * Math.PI * 18}`} strokeDashoffset={`${2 * Math.PI * 18 * (1 - hotSeat.secondsLeft / 60)}`} strokeLinecap="round" style={{ transition: "stroke-dashoffset 1s linear" }} />
                  </svg>
                  <span className="absolute inset-0 flex items-center justify-center text-xs font-bold" style={{ color: briefColor }}>{hotSeat.secondsLeft}</span>
                </div>
                <button onClick={dismissHotSeat} className="text-[#535353] hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-hidden relative">
              <AnimatePresence mode="wait">
                {hotSeat.panel === 1 ? (
                  <motion.div key="panel1" className="absolute inset-0 overflow-y-auto px-6 py-6 max-w-3xl mx-auto w-full" initial={{ x: -40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: -40, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 28 }}>
                    <div className="bg-[#181818] rounded-2xl p-5 border mb-6" style={{ borderColor: `${briefColor}40` }}>
                      <div className="flex items-start gap-4">
                        <div className="w-14 h-14 rounded-2xl flex items-center justify-center text-xl font-bold flex-shrink-0" style={{ backgroundColor: `${briefColor}25`, color: briefColor }}>
                          {hotSeat.companyName.charAt(0)}
                        </div>
                        <div>
                          <h1 className="text-2xl font-bold">{hotSeat.companyName}</h1>
                          <div className="flex items-center gap-3 text-sm text-[#a7a7a7] mt-1">
                            <span className="flex items-center gap-1"><Building2 className="w-3.5 h-3.5" />{hotSeat.industry}</span>
                            <span className="flex items-center gap-1"><Users className="w-3.5 h-3.5" />{hotSeat.headcount}</span>
                            <span className="text-xs font-semibold px-2 py-0.5 rounded-full" style={{ color: briefColor, backgroundColor: `${briefColor}18` }}>{hotSeat.fundingStage.split("(")[0].trim()}</span>
                          </div>
                          <p className="text-sm text-[#a7a7a7] mt-2 leading-relaxed">{hotSeat.description}</p>
                        </div>
                      </div>
                    </div>
                    <div className="bg-[#181818] rounded-2xl p-5 border border-[#282828]">
                      <h3 className="text-xs font-semibold text-[#a7a7a7] uppercase tracking-wide mb-3 flex items-center gap-2">
                        <Target className="w-3.5 h-3.5 text-amber-400" />
                        Their Pain Points
                      </h3>
                      <ul className="space-y-2">
                        {hotSeat.painPoints.map((p, i) => (
                          <li key={i} className="text-sm flex items-start gap-2">
                            <span className="text-amber-400 mt-0.5 flex-shrink-0">•</span>
                            {p}
                          </li>
                        ))}
                      </ul>
                    </div>
                    <div className="mt-4 flex justify-end">
                      <button
                        onClick={() => setHotSeat((prev) => prev.phase === "brief" ? { ...prev, panel: 2 } : prev)}
                        className="flex items-center gap-1.5 text-sm font-medium transition-colors"
                        style={{ color: briefColor }}
                      >
                        See your prospect <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </motion.div>
                ) : (
                  <motion.div key="panel2" className="absolute inset-0 overflow-y-auto px-6 py-6 max-w-3xl mx-auto w-full" initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} exit={{ x: 40, opacity: 0 }} transition={{ type: "spring", stiffness: 300, damping: 28 }}>
                    <div className="bg-[#181818] rounded-2xl p-5 border mb-4" style={{ borderColor: `${briefColor}40` }}>
                      <h3 className="text-xs font-semibold text-[#a7a7a7] uppercase tracking-wide mb-3 flex items-center gap-2">
                        <User className="w-3.5 h-3.5" style={{ color: briefColor }} />
                        Your Prospect
                      </h3>
                      <p className="font-bold text-lg">{hotSeat.role.title}</p>
                      <p className="text-xs text-[#a7a7a7] mb-3">{hotSeat.role.seniority} · {hotSeat.companyName}</p>
                      <p className="text-sm text-[#a7a7a7] leading-relaxed">{hotSeat.role.context}</p>
                    </div>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
                      <div className="bg-[#181818] rounded-2xl p-5 border border-[#282828]">
                        <h3 className="text-xs font-semibold text-[#535353] uppercase tracking-wide mb-3">Watch Out For</h3>
                        <ul className="space-y-2">
                          {hotSeat.role.likelyObjections.map((obj, i) => (
                            <li key={i} className="text-xs text-red-400 flex items-start gap-1.5">
                              <span className="flex-shrink-0 mt-0.5">×</span>{obj}
                            </li>
                          ))}
                        </ul>
                      </div>
                      <div className="bg-[#181818] rounded-2xl p-5 border border-[#282828]">
                        <h3 className="text-xs font-semibold text-[#535353] uppercase tracking-wide mb-3 flex items-center gap-1.5">
                          <Zap className="w-3 h-3 text-[#1db954]" />Talk Track Tips
                        </h3>
                        <ul className="space-y-2">
                          {hotSeat.role.talkTrackTips.map((tip, i) => (
                            <li key={i} className="text-xs text-[#1db954] flex items-start gap-1.5">
                              <span className="flex-shrink-0 mt-0.5">✓</span>{tip}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                    <div className="flex items-center justify-between">
                      <button
                        onClick={() => setHotSeat((prev) => prev.phase === "brief" ? { ...prev, panel: 1 } : prev)}
                        className="flex items-center gap-1.5 text-sm text-[#a7a7a7] hover:text-white transition-colors"
                      >
                        <ChevronLeft className="w-4 h-4" /> Company Overview
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            <div className="px-6 py-4 border-t border-[#282828] flex items-center justify-between max-w-3xl mx-auto w-full flex-shrink-0">
              <p className="text-xs text-[#535353]">Auto-starts in {hotSeat.secondsLeft}s</p>
              <button
                onClick={handleReadyEarly}
                className="px-6 py-3 rounded-full font-bold text-sm text-black flex items-center gap-2 hover:scale-105 active:scale-95 transition-transform"
                style={{ backgroundColor: briefColor }}
              >
                I'm Ready — Start Call
                <Phone className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}

        {/* ===== 3-STEP CALL SETUP MODAL ===== */}
        {callSetup && (
          <motion.div key="call-setup" className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <motion.div
              className="bg-[#181818] rounded-2xl border border-[#282828] w-full overflow-hidden flex flex-col"
              style={{ maxWidth: callSetup.step === 1 && callSetup.sellSideData ? "860px" : "520px", maxHeight: "90vh" }}
              initial={{ scale: 0.92, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.92, opacity: 0, y: 20 }}
              transition={{ type: "spring", stiffness: 300, damping: 25 }}
              layout
            >
              {/* Modal header */}
              <div className="flex items-center justify-between p-5 border-b border-[#282828] flex-shrink-0">
                <div>
                  <p className="text-xs text-[#a7a7a7] mb-1.5">Call Setup</p>
                  <div className="flex items-center gap-1.5">
                    {([1, 2, 3] as const).map((s) => (
                      <div key={s} className="flex items-center gap-1.5">
                        <div className={`w-5 h-5 rounded-full flex items-center justify-center text-xs font-bold ${callSetup.step >= s ? "text-black" : "bg-[#282828] text-[#535353]"}`} style={callSetup.step >= s ? { backgroundColor: setupColor } : {}}>
                          {callSetup.step > s ? <CheckCircle className="w-3.5 h-3.5" /> : s}
                        </div>
                        {s < 3 && <div className="w-8 h-0.5" style={{ backgroundColor: callSetup.step > s ? setupColor : "#282828" }} />}
                      </div>
                    ))}
                  </div>
                </div>
                <button onClick={() => setCallSetup(null)} className="text-[#535353] hover:text-white transition-colors">
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* Step 1: Who are you selling for? (sell-side company picker + one-pager) */}
              {callSetup.step === 1 && (
                <div className="flex flex-1 overflow-hidden min-h-0">
                  {/* Left: Company picker */}
                  <div className="w-64 flex-shrink-0 border-r border-[#282828] flex flex-col overflow-hidden">
                    <div className="p-4 flex-shrink-0">
                      <h3 className="font-semibold text-sm mb-0.5">Who do you sell for?</h3>
                      <p className="text-[#a7a7a7] text-xs mb-3">Pick your company to get a pre-call brief.</p>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[#535353]" />
                        <input
                          autoFocus
                          type="text"
                          placeholder="Search…"
                          value={callSetup.sellSideSearch}
                          onChange={(e) => setCallSetup((p) => p ? { ...p, sellSideSearch: e.target.value } : null)}
                          className="w-full bg-[#282828] border border-[#3e3e3e] focus:border-[#535353] rounded-lg pl-8 pr-3 py-2 text-xs text-white outline-none transition-colors"
                        />
                      </div>
                    </div>
                    <div className="flex-1 overflow-y-auto px-4 pb-4 space-y-1">
                      {/* Skip option */}
                      <button
                        onClick={() => selectSellSideCompany(null, null, null, null)}
                        className={`w-full text-left px-3 py-2.5 rounded-xl text-xs border transition-all flex items-center gap-2.5 ${callSetup.sellSideCompanyId === null ? "text-white" : "border-[#282828] bg-[#282828] text-[#a7a7a7] hover:border-[#535353] hover:text-white"}`}
                        style={callSetup.sellSideCompanyId === null ? { borderColor: `${setupColor}60`, backgroundColor: `${setupColor}12` } : {}}
                      >
                        <div className="w-7 h-7 rounded-lg bg-[#3e3e3e] flex items-center justify-center flex-shrink-0">
                          <Briefcase className="w-3.5 h-3.5 text-[#535353]" />
                        </div>
                        <div>
                          <p className="font-medium">Generic / Other</p>
                          <p className="text-[10px] text-[#535353]">No brief</p>
                        </div>
                      </button>
                      {filteredSellSideCompanies.map((c) => {
                        const isSelected = callSetup.sellSideCompanyId === c.id;
                        return (
                          <button
                            key={c.id}
                            onClick={() => selectSellSideCompany(c.id, c.name, c.slug, c.sellSideData as SellSideData)}
                            className={`w-full text-left px-3 py-2.5 rounded-xl text-xs border transition-all flex items-center gap-2.5 ${isSelected ? "text-white" : "border-[#282828] bg-[#282828] text-[#a7a7a7] hover:border-[#535353] hover:text-white"}`}
                            style={isSelected ? { borderColor: `${setupColor}60`, backgroundColor: `${setupColor}12` } : {}}
                          >
                            <div className="w-7 h-7 rounded-lg flex items-center justify-center text-xs font-bold flex-shrink-0 text-white" style={{ backgroundColor: c.brandColor !== "#000000" ? `${c.brandColor}30` : "#3e3e3e", color: c.brandColor !== "#000000" ? c.brandColor : "white" }}>
                              {c.name.charAt(0)}
                            </div>
                            <div className="flex-1 min-w-0">
                              <p className="font-medium truncate">{c.name}</p>
                              <p className="text-[10px] text-[#535353] truncate">{c.industry}</p>
                            </div>
                            {isSelected && <CheckCircle className="w-3.5 h-3.5 flex-shrink-0" style={{ color: setupColor }} />}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Right: One-pager panel */}
                  <div className="flex-1 flex flex-col overflow-hidden min-w-0">
                    {callSetup.sellSideData ? (
                      <AnimatePresence mode="wait">
                        <motion.div
                          key={callSetup.sellSideCompanyId}
                          className="flex-1 overflow-y-auto p-5 space-y-4"
                          initial={{ opacity: 0, x: 12 }}
                          animate={{ opacity: 1, x: 0 }}
                          exit={{ opacity: 0, x: -12 }}
                          transition={{ duration: 0.2 }}
                        >
                          <div className="flex items-center gap-2 mb-1">
                            <BookOpen className="w-4 h-4" style={{ color: setupColor }} />
                            <h3 className="font-bold text-sm" style={{ color: setupColor }}>Pre-Call Brief — {callSetup.sellSideCompanyName}</h3>
                          </div>

                          {/* Products */}
                          <div className="bg-[#121212] rounded-xl p-4 border border-[#282828]">
                            <p className="text-[10px] font-semibold text-[#535353] uppercase tracking-wide mb-2">Products / Solutions</p>
                            <div className="flex flex-wrap gap-1.5">
                              {callSetup.sellSideData.products.map((p, i) => (
                                <span key={i} className="text-xs px-2 py-0.5 rounded-full font-medium" style={{ backgroundColor: `${setupColor}20`, color: setupColor }}>{p}</span>
                              ))}
                            </div>
                          </div>

                          {/* Value Prop */}
                          <div className="bg-[#121212] rounded-xl p-4 border border-[#282828]">
                            <p className="text-[10px] font-semibold text-[#535353] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                              <Zap className="w-3 h-3 text-amber-400" />Value Proposition
                            </p>
                            <p className="text-xs text-white leading-relaxed">{callSetup.sellSideData.valueProposition}</p>
                          </div>

                          {/* Target Customer */}
                          <div className="bg-[#121212] rounded-xl p-4 border border-[#282828]">
                            <p className="text-[10px] font-semibold text-[#535353] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                              <Target className="w-3 h-3 text-blue-400" />Ideal Customer
                            </p>
                            <p className="text-xs text-[#a7a7a7] leading-relaxed">{callSetup.sellSideData.targetCustomer}</p>
                          </div>

                          {/* Pricing */}
                          <div className="bg-[#121212] rounded-xl p-4 border border-[#282828]">
                            <p className="text-[10px] font-semibold text-[#535353] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                              <DollarSign className="w-3 h-3 text-green-400" />Pricing Model
                            </p>
                            <p className="text-xs text-[#a7a7a7] leading-relaxed">{callSetup.sellSideData.pricingModel}</p>
                          </div>

                          {/* Competitors */}
                          <div className="bg-[#121212] rounded-xl p-4 border border-[#282828]">
                            <p className="text-[10px] font-semibold text-[#535353] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                              <Shield className="w-3 h-3 text-red-400" />Competitors
                            </p>
                            <div className="flex flex-wrap gap-1.5">
                              {callSetup.sellSideData.competitors.map((comp, i) => (
                                <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-[#282828] text-[#a7a7a7] border border-[#3e3e3e]">{comp}</span>
                              ))}
                            </div>
                          </div>

                          {/* Deep questions warning */}
                          <div className="bg-amber-500/10 rounded-xl p-4 border border-amber-500/20">
                            <p className="text-[10px] font-semibold text-amber-400 uppercase tracking-wide mb-2">Heads Up — Expect These Questions</p>
                            <p className="text-[10px] text-amber-400/70 mb-2">The prospect will push hard on these. Be ready.</p>
                            <ul className="space-y-1.5">
                              {callSetup.sellSideData.deepQuestionsForProspect.slice(0, 4).map((q, i) => (
                                <li key={i} className="text-xs text-amber-300 flex items-start gap-1.5">
                                  <span className="flex-shrink-0 mt-0.5 text-amber-500">{i + 1}.</span>
                                  {q}
                                </li>
                              ))}
                            </ul>
                          </div>
                        </motion.div>
                      </AnimatePresence>
                    ) : callSetup.sellSideCompanyId ? (
                      <div className="flex-1 flex items-center justify-center p-8">
                        <div className="text-center">
                          <BookOpen className="w-10 h-10 text-[#282828] mx-auto mb-3" />
                          <p className="text-sm text-[#535353] font-medium mb-1">No brief available for {callSetup.sellSideCompanyName}</p>
                          <p className="text-xs text-[#353535]">You can still practice selling for this company — the AI prospect won't ask deep product questions without a brief.</p>
                        </div>
                      </div>
                    ) : (
                      <div className="flex-1 flex items-center justify-center p-8">
                        <div className="text-center">
                          <BookOpen className="w-10 h-10 text-[#282828] mx-auto mb-3" />
                          <p className="text-sm text-[#535353]">Select a company to see your pre-call brief</p>
                        </div>
                      </div>
                    )}

                    {/* Footer */}
                    <div className="border-t border-[#282828] p-4 flex items-center justify-between flex-shrink-0">
                      <button onClick={() => setCallSetup(null)} className="text-xs text-[#535353] hover:text-[#a7a7a7] transition-colors">Cancel</button>
                      <button
                        onClick={() => {
                          if (callSetup.sellSideCompanyId) {
                            localStorage.setItem(LS_SELL_SIDE_KEY, String(callSetup.sellSideCompanyId));
                          } else {
                            localStorage.removeItem(LS_SELL_SIDE_KEY);
                          }
                          setCallSetup((p) => p ? { ...p, step: 2 } : null);
                        }}
                        className="flex items-center gap-2 px-5 py-2.5 rounded-xl font-semibold text-sm text-black hover:scale-105 active:scale-95 transition-transform"
                        style={{ backgroundColor: setupColor }}
                      >
                        {callSetup.sellSideCompanyId ? "I've read the brief" : "Skip this step"}
                        <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* Step 2: What's your pitch? */}
              {callSetup.step === 2 && (
                <div className="p-5 overflow-y-auto flex-1">
                  <h3 className="font-semibold text-lg mb-1">What's your pitch?</h3>
                  <p className="text-[#a7a7a7] text-sm mb-4">
                    Add context about what you're selling.{" "}
                    <span className="text-[#535353]">(Optional)</span>
                  </p>
                  {callSetup.sellSideCompanyName && (
                    <div className="flex items-center gap-2 mb-3 px-3 py-2 rounded-lg bg-[#282828] text-xs text-[#a7a7a7]">
                      <Briefcase className="w-3.5 h-3.5 flex-shrink-0" style={{ color: setupColor }} />
                      Selling for <span className="font-semibold text-white">{callSetup.sellSideCompanyName}</span>
                    </div>
                  )}
                  <textarea
                    value={callSetup.productPitch}
                    onChange={(e) => setCallSetup((p) => p ? { ...p, productPitch: e.target.value } : null)}
                    placeholder={callSetup.sellSideCompanyName ? `e.g. "${callSetup.sellSideCompanyName} for mid-market manufacturing teams"` : "e.g. CRM software for mid-market sales teams…"}
                    className="w-full bg-[#282828] border border-[#3e3e3e] focus:border-[#535353] rounded-xl p-3.5 text-sm text-white resize-none h-28 outline-none transition-colors"
                  />
                  <div className="flex gap-3 mt-4">
                    <button onClick={() => setCallSetup((p) => p ? { ...p, step: 1 } : null)} className="px-4 py-3 rounded-xl text-sm text-[#a7a7a7] hover:text-white border border-[#282828] hover:border-[#535353] transition-colors flex items-center gap-1.5">
                      <ChevronLeft className="w-4 h-4" /> Back
                    </button>
                    <button onClick={() => setCallSetup((p) => p ? { ...p, step: 3 } : null)} className="flex-1 py-3 rounded-xl font-semibold text-sm text-black flex items-center justify-center gap-2 hover:scale-105 active:scale-95 transition-transform" style={{ backgroundColor: setupColor }}>
                      Who are you calling? <ChevronRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* Step 3: Who are you selling to? (buy-side company + role) */}
              {callSetup.step === 3 && (
                <div className="p-5 overflow-y-auto flex-1">
                  <h3 className="font-semibold text-lg mb-1">Who are you calling?</h3>
                  <p className="text-[#a7a7a7] text-sm mb-4">Pick a company to practice against, or skip for generic.</p>
                  <div className="relative mb-3">
                    <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#535353]" />
                    <input autoFocus type="text" placeholder="Search companies…" value={callSetup.companySearch} onChange={(e) => setCallSetup((p) => p ? { ...p, companySearch: e.target.value } : null)} className="w-full bg-[#282828] border border-[#3e3e3e] focus:border-[#535353] rounded-xl pl-9 pr-4 py-2.5 text-sm text-white outline-none transition-colors" />
                  </div>
                  <div className="space-y-1.5 max-h-52 overflow-y-auto mb-4">
                    <button onClick={() => selectBuySideCompany(null, null, [])} className={`w-full text-left px-3 py-2.5 rounded-xl text-sm border transition-all flex items-center gap-3 ${callSetup.selectedCompanyId === null && !callSetup.companySearch ? "text-white" : "border-[#282828] bg-[#282828] text-[#a7a7a7] hover:border-[#535353] hover:text-white"}`} style={callSetup.selectedCompanyId === null && !callSetup.companySearch ? { borderColor: `${setupColor}60`, backgroundColor: `${setupColor}12` } : {}}>
                      <div className="w-8 h-8 rounded-lg bg-[#3e3e3e] flex items-center justify-center text-xs font-bold flex-shrink-0">?</div>
                      <div>
                        <p className="font-medium text-xs">Generic Prospect</p>
                        <p className="text-[10px] text-[#535353]">Default scenario persona</p>
                      </div>
                    </button>
                    {filteredBuySideCompanies.map((c) => {
                      const roles = c.buyerRoles as BuyerRole[];
                      const isSelected = callSetup.selectedCompanyId === c.id;
                      return (
                        <button key={c.id} onClick={() => selectBuySideCompany(c.id, c.name, roles)} className={`w-full text-left px-3 py-2.5 rounded-xl text-sm border transition-all flex items-center gap-3 ${isSelected ? "text-white" : "border-[#282828] bg-[#282828] text-[#a7a7a7] hover:border-[#535353] hover:text-white"}`} style={isSelected ? { borderColor: `${setupColor}60`, backgroundColor: `${setupColor}12` } : {}}>
                          <div className="w-8 h-8 rounded-lg bg-[#3e3e3e] flex items-center justify-center text-xs font-bold flex-shrink-0 text-white">{c.name.charAt(0)}</div>
                          <div className="flex-1 min-w-0">
                            <p className="font-medium text-xs truncate">{c.name}</p>
                            <p className="text-[10px] text-[#535353] truncate">{c.industry}</p>
                          </div>
                        </button>
                      );
                    })}
                  </div>
                  {callSetup.selectedCompanyId && callSetup.selectedBuyerRoles.length > 0 && (
                    <div className="mb-4">
                      <p className="text-xs font-semibold text-[#535353] uppercase tracking-wide mb-2">Buyer persona</p>
                      <div className="flex flex-wrap gap-2">
                        {callSetup.selectedBuyerRoles.map((role) => (
                          <button key={role.title} onClick={() => setCallSetup((p) => p ? { ...p, selectedRoleTitle: role.title } : null)} className={`px-3 py-1.5 rounded-full text-xs font-medium border transition-all ${callSetup.selectedRoleTitle === role.title ? "text-white" : "border-[#282828] bg-[#282828] text-[#a7a7a7] hover:border-[#535353]"}`} style={callSetup.selectedRoleTitle === role.title ? { borderColor: `${setupColor}60`, backgroundColor: `${setupColor}18` } : {}}>
                            {role.title}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}
                  <div className="flex gap-3">
                    <button onClick={() => setCallSetup((p) => p ? { ...p, step: 2 } : null)} className="px-4 py-3 rounded-xl text-sm text-[#a7a7a7] hover:text-white border border-[#282828] hover:border-[#535353] transition-colors flex items-center gap-1.5">
                      <ChevronLeft className="w-4 h-4" /> Back
                    </button>
                    <button onClick={handleLaunchFromSetup} className="flex-1 py-3 rounded-xl font-semibold text-sm text-black flex items-center justify-center gap-2 hover:scale-105 active:scale-95 transition-transform" style={{ backgroundColor: setupColor }}>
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
