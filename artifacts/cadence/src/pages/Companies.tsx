import { useEffect, useRef, useState } from "react";
import { useLocation, useSearch } from "wouter";
import { useListCompanies } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, Building2, Users, TrendingUp, ChevronRight, Search, ChevronDown, ArrowUpDown, Bookmark, X, Check } from "lucide-react";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const INDUSTRY_COLORS: Record<string, string> = {
  "CRM & Sales": "#00A1E0",
  "Revenue Intelligence": "#7B68EE",
  "Sales Engagement": "#5951FF",
  "Customer Service": "#03363D",
  "Data & Analytics": "#29B5E8",
  "IT Service Management": "#62D84E",
  "HR & Finance": "#F8B200",
  "Identity & Security": "#007DC1",
  "Cybersecurity": "#E2173B",
  "Observability & Monitoring": "#632CA6",
  "Database": "#00ED64",
  "Communications API": "#F22F46",
  "Developer Tools & Collaboration": "#0052CC",
  "Digital Experience": "#FF0000",
  "Life Sciences Software": "#F05537",
  "Security & Observability": "#FF5733",
  "Experience Management": "#00AE9D",
  "Sales Intelligence": "#FF8400",
  "Enterprise AI Search": "#6C63FF",
  "Cloud Security": "#7B61FF",
  "HR & IT Management": "#F59E0B",
  "Finance & Spend Management": "#EFFF33",
  "Payments": "#635BFF",
  "Equity Management": "#4B4EFC",
  "Business Travel & Expense": "#00A896",
  "Global Employment": "#15EFB4",
  "Productivity & Knowledge Management": "#000000",
  "No-Code Database & Operations": "#FCB400",
  "Design Tools": "#F24E1E",
  "Visual Collaboration": "#FFD02F",
  "Project Management": "#F06A6A",
  "Video Communications": "#2D8CFF",
  "Product Analytics": "#1652F0",
  "Customer Engagement": "#FF6B6B",
  "Email & SMS Marketing": "#1C1C1C",
  "Developer Security": "#4C4A73",
  "Data Transformation": "#FF694A",
  "Data Integration": "#0073E6",
  "Sales Enablement": "#0065CC",
  "Revenue Operations": "#3A86FF",
  "Talent Acquisition": "#24B34B",
  "People Management": "#6940DC",
  "Customer Success": "#F5A623",
  "Internal Tools": "#3D72EB",
  "Developer Platform": "#3ECF8E",
  "AI Development Platform": "#F5A623",
  "AI Data & Infrastructure": "#854FFF",
  "Enterprise AI": "#39594D",
  "MLOps": "#FFCC00",
  "AI/ML Platform": "#FFD21E",
  "Legal AI": "#1B1B2F",
  "Enterprise AI Writing": "#6E3FF3",
  "Contract Management": "#5C6FF8",
  "Workflow Orchestration": "#1B6FFC",
  "AI Meeting Intelligence": "#0066FF",
  "Sales AI": "#4F46E5",
  "AI Search": "#20808D",
  "Async Video Communication": "#625DF5",
  "Network & Security": "#F48120",
  "Data & AI": "#FF3621",
  "Cloud Infrastructure": "#FF9900",
  "Construction Technology": "#F04929",
  "Fintech Infrastructure": "#000000",
  "Startup Intelligence": "#7C3AED",
  "Venture Intelligence": "#1A56DB",
  "Startup Finance": "#2D6A4F",
  "Frontend Cloud": "#000000",
};

type HeadcountBucket = "All" | "Startup (<100)" | "Growth (100–1000)" | "Enterprise (1000+)";
type FundingBucket = "All" | "Seed" | "Series A" | "Series B" | "Series C" | "Late Stage" | "Public";
type SortOption = "name-asc" | "headcount-desc" | "funding-asc" | "funding-desc" | "funding-headcount";

const SORT_OPTIONS: { value: SortOption; label: string }[] = [
  { value: "name-asc", label: "Name (A–Z)" },
  { value: "headcount-desc", label: "Headcount (High–Low)" },
  { value: "funding-asc", label: "Funding (Early–Late)" },
  { value: "funding-desc", label: "Funding (Late–Early)" },
  { value: "funding-headcount", label: "Funding + Headcount" },
];

const DEFAULT_SORT: SortOption = "name-asc";

const FUNDING_ORDER: FundingBucket[] = ["Seed", "Series A", "Series B", "Series C", "Late Stage", "Public", "All"];

const HEADCOUNT_BUCKETS: HeadcountBucket[] = [
  "All",
  "Startup (<100)",
  "Growth (100–1000)",
  "Enterprise (1000+)",
];

const FUNDING_BUCKETS: FundingBucket[] = [
  "All",
  "Seed",
  "Series A",
  "Series B",
  "Series C",
  "Late Stage",
  "Public",
];

function parseHeadcount(headcount: string): number {
  const cleaned = headcount.replace(/[,+\s]/g, "");
  return parseInt(cleaned, 10) || 0;
}

function getHeadcountBucket(headcount: string): HeadcountBucket {
  const n = parseHeadcount(headcount);
  if (n < 100) return "Startup (<100)";
  if (n < 1000) return "Growth (100–1000)";
  return "Enterprise (1000+)";
}

function getFundingBucket(fundingStage: string): FundingBucket {
  const s = fundingStage.toLowerCase();
  if (s.includes("public")) return "Public";
  if (s.includes("seed")) return "Seed";
  if (s.includes("series a")) return "Series A";
  if (s.includes("series b")) return "Series B";
  if (s.includes("series c")) return "Series C";
  if (
    s.includes("series d") ||
    s.includes("series e") ||
    s.includes("series f") ||
    s.includes("series g") ||
    s.includes("pe-backed") ||
    s.includes("late")
  )
    return "Late Stage";
  return "Seed";
}

const LS_KEY = "cadence:companyFilters";
const LS_PRESETS_KEY = "cadence:companyFilterPresets";
const SS_SCROLL_KEY = "cadence:companiesScrollY";

type StoredFilters = {
  q: string;
  industry: string;
  headcount: HeadcountBucket;
  funding: FundingBucket;
  sort: SortOption;
};

type FilterPreset = {
  id: string;
  name: string;
  filters: StoredFilters;
};

function normalizePresetFilters(raw: unknown): StoredFilters | null {
  if (!raw || typeof raw !== "object") return null;
  const f = raw as Record<string, unknown>;
  const headcount = (HEADCOUNT_BUCKETS as readonly string[]).includes(f.headcount as string)
    ? (f.headcount as HeadcountBucket)
    : "All";
  const funding = (FUNDING_BUCKETS as readonly string[]).includes(f.funding as string)
    ? (f.funding as FundingBucket)
    : "All";
  const sort = SORT_OPTIONS.some((o) => o.value === f.sort)
    ? (f.sort as SortOption)
    : DEFAULT_SORT;
  return {
    q: typeof f.q === "string" ? f.q : "",
    industry: typeof f.industry === "string" ? f.industry : "All",
    headcount,
    funding,
    sort,
  };
}

function loadPresets(): FilterPreset[] {
  try {
    const raw = localStorage.getItem(LS_PRESETS_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed.flatMap((p): FilterPreset[] => {
      if (!p || typeof p.id !== "string" || typeof p.name !== "string") return [];
      const filters = normalizePresetFilters(p.filters);
      if (!filters) return [];
      return [{ id: p.id, name: p.name, filters }];
    });
  } catch {
    return [];
  }
}

function savePresets(presets: FilterPreset[]) {
  try {
    localStorage.setItem(LS_PRESETS_KEY, JSON.stringify(presets));
  } catch {}
}

function loadStoredFilters(): StoredFilters | null {
  try {
    const raw = localStorage.getItem(LS_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== "object") return null;
    const headcount = (HEADCOUNT_BUCKETS as readonly string[]).includes(parsed.headcount)
      ? (parsed.headcount as HeadcountBucket)
      : "All";
    const funding = (FUNDING_BUCKETS as readonly string[]).includes(parsed.funding)
      ? (parsed.funding as FundingBucket)
      : "All";
    const sort = SORT_OPTIONS.some((o) => o.value === parsed.sort)
      ? (parsed.sort as SortOption)
      : DEFAULT_SORT;
    return {
      q: typeof parsed.q === "string" ? parsed.q : "",
      industry: typeof parsed.industry === "string" ? parsed.industry : "All",
      headcount,
      funding,
      sort,
    };
  } catch {
    return null;
  }
}

function isDefaultFilters(filters: StoredFilters): boolean {
  return (
    filters.q === "" &&
    filters.industry === "All" &&
    filters.headcount === "All" &&
    filters.funding === "All" &&
    filters.sort === DEFAULT_SORT
  );
}

function saveFilters(filters: StoredFilters) {
  try {
    if (isDefaultFilters(filters)) {
      localStorage.removeItem(LS_KEY);
    } else {
      localStorage.setItem(LS_KEY, JSON.stringify(filters));
    }
  } catch {}
}

function clearStoredFilters() {
  try {
    localStorage.removeItem(LS_KEY);
  } catch {}
}

function buildSearch(params: Record<string, string>): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(params)) {
    if (v && v !== "All" && v !== "" && !(k === "sort" && v === DEFAULT_SORT)) sp.set(k, v);
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

function mergeWithStored(
  urlParams: URLSearchParams,
  stored: StoredFilters | null
): StoredFilters {
  const rawHeadcount = urlParams.get("headcount");
  const rawFunding = urlParams.get("funding");
  const rawSort = urlParams.get("sort");
  return {
    q: urlParams.get("q") ?? stored?.q ?? "",
    industry: urlParams.get("industry") ?? stored?.industry ?? "All",
    headcount:
      rawHeadcount && (HEADCOUNT_BUCKETS as readonly string[]).includes(rawHeadcount)
        ? (rawHeadcount as HeadcountBucket)
        : stored?.headcount ?? "All",
    funding:
      rawFunding && (FUNDING_BUCKETS as readonly string[]).includes(rawFunding)
        ? (rawFunding as FundingBucket)
        : stored?.funding ?? "All",
    sort:
      rawSort && SORT_OPTIONS.some((o) => o.value === rawSort)
        ? (rawSort as SortOption)
        : stored?.sort ?? DEFAULT_SORT,
  };
}

export default function Companies() {
  const [, navigate] = useLocation();
  const searchString = useSearch();

  const pendingScrollY = useRef<number | null>(null);

  useEffect(() => {
    const savedY = sessionStorage.getItem(SS_SCROLL_KEY);
    if (savedY !== null) {
      sessionStorage.removeItem(SS_SCROLL_KEY);
      const y = parseInt(savedY, 10);
      if (!isNaN(y)) pendingScrollY.current = y;
    }
  }, []);

  const initial = mergeWithStored(new URLSearchParams(searchString), loadStoredFilters());

  const [search, setSearch] = useState(initial.q);
  const [industryFilter, setIndustryFilter] = useState(initial.industry);
  const [headcountFilter, setHeadcountFilter] = useState<HeadcountBucket>(initial.headcount);
  const [fundingFilter, setFundingFilter] = useState<FundingBucket>(initial.funding);
  const [sortOption, setSortOption] = useState<SortOption>(initial.sort);
  const [headcountOpen, setHeadcountOpen] = useState(false);
  const [fundingOpen, setFundingOpen] = useState(false);
  const [sortOpen, setSortOpen] = useState(false);

  const [presets, setPresets] = useState<FilterPreset[]>(() => loadPresets());
  const [savingPreset, setSavingPreset] = useState(false);
  const [presetNameInput, setPresetNameInput] = useState("");
  const presetInputRef = useRef<HTMLInputElement>(null);

  const { data: companies, isLoading } = useListCompanies();

  useEffect(() => {
    if (!isLoading && companies && pendingScrollY.current !== null) {
      const y = pendingScrollY.current;
      pendingScrollY.current = null;
      requestAnimationFrame(() => window.scrollTo({ top: y, behavior: "instant" }));
    }
  }, [isLoading, companies]);

  const industries = ["All", ...Array.from(new Set(companies?.map((c) => c.industry) ?? []))].sort();

  useEffect(() => {
    const merged = mergeWithStored(new URLSearchParams(searchString), loadStoredFilters());
    setSearch(merged.q);
    setIndustryFilter(merged.industry);
    setHeadcountFilter(merged.headcount);
    setFundingFilter(merged.funding);
    setSortOption(merged.sort);
  }, [searchString]);

  useEffect(() => {
    saveFilters({ q: search, industry: industryFilter, headcount: headcountFilter, funding: fundingFilter, sort: sortOption });
    const qs = buildSearch({
      q: search,
      industry: industryFilter,
      headcount: headcountFilter,
      funding: fundingFilter,
      sort: sortOption,
    });
    const newPath = `${basePath}/companies${qs}`;
    navigate(newPath, { replace: true });
  }, [search, industryFilter, headcountFilter, fundingFilter, sortOption]);

  const filtered =
    companies?.filter((c) => {
      const matchesSearch =
        search.trim() === "" ||
        c.name.toLowerCase().includes(search.toLowerCase()) ||
        c.industry.toLowerCase().includes(search.toLowerCase());
      const matchesIndustry = industryFilter === "All" || c.industry === industryFilter;
      const matchesHeadcount =
        headcountFilter === "All" || getHeadcountBucket(c.headcount) === headcountFilter;
      const matchesFunding =
        fundingFilter === "All" || getFundingBucket(c.fundingStage) === fundingFilter;
      return matchesSearch && matchesIndustry && matchesHeadcount && matchesFunding;
    }) ?? [];

  const sorted = [...filtered].sort((a, b) => {
    if (sortOption === "name-asc") {
      return a.name.localeCompare(b.name);
    }
    if (sortOption === "headcount-desc") {
      return parseHeadcount(b.headcount) - parseHeadcount(a.headcount);
    }
    if (sortOption === "funding-asc") {
      return FUNDING_ORDER.indexOf(getFundingBucket(a.fundingStage)) - FUNDING_ORDER.indexOf(getFundingBucket(b.fundingStage));
    }
    if (sortOption === "funding-desc") {
      return FUNDING_ORDER.indexOf(getFundingBucket(b.fundingStage)) - FUNDING_ORDER.indexOf(getFundingBucket(a.fundingStage));
    }
    if (sortOption === "funding-headcount") {
      const fundingDiff =
        FUNDING_ORDER.indexOf(getFundingBucket(a.fundingStage)) -
        FUNDING_ORDER.indexOf(getFundingBucket(b.fundingStage));
      if (fundingDiff !== 0) return fundingDiff;
      return parseHeadcount(b.headcount) - parseHeadcount(a.headcount);
    }
    return 0;
  });

  const activeFilterCount = [
    industryFilter !== "All",
    headcountFilter !== "All",
    fundingFilter !== "All",
    sortOption !== DEFAULT_SORT,
  ].filter(Boolean).length;

  function resetToDefaults() {
    clearStoredFilters();
    setSearch("");
    setIndustryFilter("All");
    setHeadcountFilter("All");
    setFundingFilter("All");
    setSortOption(DEFAULT_SORT);
  }

  function applyPreset(preset: FilterPreset) {
    setSearch(preset.filters.q);
    setIndustryFilter(preset.filters.industry);
    setHeadcountFilter(preset.filters.headcount);
    setFundingFilter(preset.filters.funding);
    setSortOption(preset.filters.sort);
  }

  function deletePreset(id: string) {
    const updated = presets.filter((p) => p.id !== id);
    setPresets(updated);
    savePresets(updated);
  }

  function confirmSavePreset() {
    const name = presetNameInput.trim();
    if (!name) return;
    const newPreset: FilterPreset = {
      id: crypto.randomUUID(),
      name,
      filters: { q: search, industry: industryFilter, headcount: headcountFilter, funding: fundingFilter, sort: sortOption },
    };
    const updated = [...presets, newPreset];
    setPresets(updated);
    savePresets(updated);
    setPresetNameInput("");
    setSavingPreset(false);
  }

  function openSavePreset() {
    setSavingPreset(true);
    setTimeout(() => presetInputRef.current?.focus(), 0);
  }

  return (
    <div
      className="min-h-screen bg-[#14110e] text-white"
      onClick={() => {
        setHeadcountOpen(false);
        setFundingOpen(false);
        setSortOpen(false);
      }}
    >
      {/* Header */}
      <header className="sticky top-0 z-50 bg-[#14110e]/90 backdrop-blur border-b border-[#2b251f]">
        <div className="max-w-7xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button
              onClick={() => navigate(`${basePath}/`)}
              className="flex items-center gap-2 hover:opacity-80 transition-opacity"
            >
              <div className="w-7 h-7 rounded-full bg-[#ff5b33] flex items-center justify-center">
                <Mic className="w-3.5 h-3.5 text-black" />
              </div>
              <span className="font-bold text-base tracking-tight">Cadence</span>
            </button>
            <span className="text-[#75685b]">/</span>
            <span className="text-[#bfb2a2] text-sm font-medium">Companies</span>
          </div>
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[#75685b]" />
            <input
              type="text"
              placeholder="Search companies..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="bg-[#2b251f] text-white text-sm pl-9 pr-4 py-2 rounded-full border border-[#40372e] focus:border-[#ff5b33] outline-none w-56 transition-colors"
            />
          </div>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-8">
        {/* Hero */}
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} className="mb-8">
          <h1 className="text-3xl font-bold mb-2 flex items-center gap-2">
            <Building2 className="w-8 h-8 text-[#ff5b33]" />
            Company Arena
          </h1>
          <p className="text-[#bfb2a2]">
            {companies?.length ?? "—"} real B2B companies with detailed buyer personas. Pick one and
            practice your pitch.
          </p>
        </motion.div>

        {/* Filter bar */}
        <div className="mb-4 flex flex-col gap-3">
          {/* Saved presets row */}
          {(presets.length > 0 || activeFilterCount > 0 || search.trim() !== "") && (
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-[#75685b] text-xs flex items-center gap-1">
                <Bookmark className="w-3 h-3" />
                Presets
              </span>

              {/* Existing preset chips */}
              <AnimatePresence>
                {presets.map((preset) => (
                  <motion.div
                    key={preset.id}
                    initial={{ opacity: 0, scale: 0.85 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.85 }}
                    transition={{ duration: 0.15 }}
                    className="flex items-center gap-1 pl-3 pr-1.5 py-1 rounded-full bg-[#2b251f] border border-[#40372e] hover:border-[#75685b] text-xs text-[#bfb2a2] group"
                  >
                    <button
                      onClick={() => applyPreset(preset)}
                      className="hover:text-white transition-colors"
                    >
                      {preset.name}
                    </button>
                    <button
                      onClick={() => deletePreset(preset.id)}
                      className="w-4 h-4 flex items-center justify-center rounded-full text-[#75685b] hover:text-white hover:bg-[#75685b] transition-colors"
                      title="Delete preset"
                    >
                      <X className="w-2.5 h-2.5" />
                    </button>
                  </motion.div>
                ))}
              </AnimatePresence>

              {/* Save preset button / inline input */}
              {savingPreset ? (
                <motion.div
                  initial={{ opacity: 0, width: 0 }}
                  animate={{ opacity: 1, width: "auto" }}
                  className="flex items-center gap-1"
                  onClick={(e) => e.stopPropagation()}
                >
                  <input
                    ref={presetInputRef}
                    type="text"
                    value={presetNameInput}
                    onChange={(e) => setPresetNameInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") confirmSavePreset();
                      if (e.key === "Escape") { setSavingPreset(false); setPresetNameInput(""); }
                    }}
                    placeholder="Preset name…"
                    maxLength={32}
                    className="bg-[#2b251f] border border-[#ff5b33] text-white text-xs rounded-full px-3 py-1 outline-none w-36 placeholder:text-[#75685b]"
                  />
                  <button
                    onClick={confirmSavePreset}
                    disabled={!presetNameInput.trim()}
                    className="w-6 h-6 flex items-center justify-center rounded-full bg-[#ff5b33] text-black disabled:opacity-40 hover:bg-[#ff7a57] transition-colors"
                    title="Save preset"
                  >
                    <Check className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => { setSavingPreset(false); setPresetNameInput(""); }}
                    className="w-6 h-6 flex items-center justify-center rounded-full bg-[#2b251f] text-[#75685b] hover:text-white transition-colors"
                    title="Cancel"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </motion.div>
              ) : (
                (activeFilterCount > 0 || search.trim() !== "") && (
                  <button
                    onClick={openSavePreset}
                    className="flex items-center gap-1 px-2.5 py-1 rounded-full text-xs text-[#75685b] border border-dashed border-[#40372e] hover:border-[#75685b] hover:text-[#bfb2a2] transition-colors"
                  >
                    <Bookmark className="w-3 h-3" />
                    Save preset
                  </button>
                )
              )}
            </div>
          )}

          {/* Headcount + Funding dropdowns */}
          <div className="flex items-center gap-2 flex-wrap">
            {/* Headcount dropdown */}
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => {
                  setHeadcountOpen((o) => !o);
                  setFundingOpen(false);
                  setSortOpen(false);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  headcountFilter !== "All"
                    ? "bg-[#ff5b33] text-black"
                    : "bg-[#2b251f] text-[#bfb2a2] hover:bg-[#40372e] hover:text-white"
                }`}
              >
                <Users className="w-3 h-3" />
                {headcountFilter === "All" ? "Headcount" : headcountFilter}
                <ChevronDown className="w-3 h-3" />
              </button>
              {headcountOpen && (
                <div className="absolute top-full mt-1 left-0 z-40 bg-[#221d18] border border-[#40372e] rounded-xl shadow-xl overflow-hidden min-w-[180px]">
                  {HEADCOUNT_BUCKETS.map((bucket) => (
                    <button
                      key={bucket}
                      onClick={() => {
                        setHeadcountFilter(bucket);
                        setHeadcountOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2.5 text-xs transition-colors ${
                        headcountFilter === bucket
                          ? "text-[#ff5b33] bg-[#2b251f]"
                          : "text-[#bfb2a2] hover:bg-[#2b251f] hover:text-white"
                      }`}
                    >
                      {bucket}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Funding stage dropdown */}
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => {
                  setFundingOpen((o) => !o);
                  setHeadcountOpen(false);
                  setSortOpen(false);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  fundingFilter !== "All"
                    ? "bg-[#ff5b33] text-black"
                    : "bg-[#2b251f] text-[#bfb2a2] hover:bg-[#40372e] hover:text-white"
                }`}
              >
                <TrendingUp className="w-3 h-3" />
                {fundingFilter === "All" ? "Funding Stage" : fundingFilter}
                <ChevronDown className="w-3 h-3" />
              </button>
              {fundingOpen && (
                <div className="absolute top-full mt-1 left-0 z-40 bg-[#221d18] border border-[#40372e] rounded-xl shadow-xl overflow-hidden min-w-[160px]">
                  {FUNDING_BUCKETS.map((bucket) => (
                    <button
                      key={bucket}
                      onClick={() => {
                        setFundingFilter(bucket);
                        setFundingOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2.5 text-xs transition-colors ${
                        fundingFilter === bucket
                          ? "text-[#ff5b33] bg-[#2b251f]"
                          : "text-[#bfb2a2] hover:bg-[#2b251f] hover:text-white"
                      }`}
                    >
                      {bucket}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Sort dropdown */}
            <div className="relative" onClick={(e) => e.stopPropagation()}>
              <button
                onClick={() => {
                  setSortOpen((o) => !o);
                  setHeadcountOpen(false);
                  setFundingOpen(false);
                }}
                className={`flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium transition-colors ${
                  sortOption !== DEFAULT_SORT
                    ? "bg-[#ff5b33] text-black"
                    : "bg-[#2b251f] text-[#bfb2a2] hover:bg-[#40372e] hover:text-white"
                }`}
              >
                <ArrowUpDown className="w-3 h-3" />
                {SORT_OPTIONS.find((o) => o.value === sortOption)?.label ?? "Sort"}
                <ChevronDown className="w-3 h-3" />
              </button>
              {sortOpen && (
                <div className="absolute top-full mt-1 left-0 z-40 bg-[#221d18] border border-[#40372e] rounded-xl shadow-xl overflow-hidden min-w-[190px]">
                  {SORT_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      onClick={() => {
                        setSortOption(opt.value);
                        setSortOpen(false);
                      }}
                      className={`w-full text-left px-4 py-2.5 text-xs transition-colors ${
                        sortOption === opt.value
                          ? "text-[#ff5b33] bg-[#2b251f]"
                          : "text-[#bfb2a2] hover:bg-[#2b251f] hover:text-white"
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Reset to defaults */}
            {(activeFilterCount > 0 || search.trim() !== "") && (
              <button
                onClick={resetToDefaults}
                className="px-3 py-1.5 rounded-full text-xs font-medium text-[#75685b] hover:text-white transition-colors"
              >
                Reset to defaults
              </button>
            )}

            {/* Result count */}
            {!isLoading && (
              <span className="text-[#75685b] text-xs ml-auto">
                {filtered.length} of {companies?.length ?? 0} companies
              </span>
            )}
          </div>

          {/* Industry filter pills */}
          <div className="flex gap-2 overflow-x-auto pb-2 scrollbar-none">
            {industries.map((ind) => (
              <button
                key={ind}
                onClick={() => setIndustryFilter(ind)}
                className={`px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap transition-colors ${
                  industryFilter === ind
                    ? "bg-white text-black"
                    : "bg-[#2b251f] text-[#bfb2a2] hover:bg-[#40372e] hover:text-white"
                }`}
              >
                {ind}
              </button>
            ))}
          </div>
        </div>

        {/* Companies grid */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
            {Array.from({ length: 12 }).map((_, i) => (
              <div key={i} className="bg-[#1d1915] rounded-2xl h-44 animate-pulse border border-[#2b251f]" />
            ))}
          </div>
        ) : (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.1 }}
            className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4"
          >
            {sorted.map((company, i) => {
              const color = company.brandColor || INDUSTRY_COLORS[company.industry] || "#ff5b33";
              return (
                <motion.div
                  key={company.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.03 }}
                  onClick={() => {
                    sessionStorage.setItem(SS_SCROLL_KEY, String(window.scrollY));
                    navigate(`${basePath}/companies/${company.slug}`);
                  }}
                  className="group bg-[#1d1915] hover:bg-[#221d18] rounded-2xl p-5 border border-[#2b251f] hover:border-[#75685b] cursor-pointer transition-all"
                >
                  {/* Color bar */}
                  <div
                    className="w-10 h-10 rounded-xl mb-3 flex items-center justify-center text-lg font-bold"
                    style={{ backgroundColor: `${color}25`, color: color === "#000000" ? "#888" : color }}
                  >
                    {company.name.charAt(0)}
                  </div>

                  <div className="flex items-start justify-between mb-1">
                    <h3 className="font-semibold text-sm leading-tight">{company.name}</h3>
                    <ChevronRight className="w-4 h-4 text-[#75685b] group-hover:text-white flex-shrink-0 transition-colors ml-2" />
                  </div>

                  <p className="text-[#bfb2a2] text-xs mb-3">{company.industry}</p>

                  <div className="flex items-center gap-3 text-[10px] text-[#75685b]">
                    <span className="flex items-center gap-1">
                      <Users className="w-3 h-3" />
                      {company.headcount}
                    </span>
                    <span className="flex items-center gap-1">
                      <TrendingUp className="w-3 h-3" />
                      {company.fundingStage.split("(")[0].trim()}
                    </span>
                  </div>

                  <div className="mt-3 flex items-center gap-1">
                    {(company.buyerRoles as { title: string }[]).slice(0, 3).map((role, ri) => (
                      <span
                        key={ri}
                        className="px-2 py-0.5 rounded-full text-[9px] font-medium bg-[#2b251f] text-[#bfb2a2] truncate max-w-[80px]"
                        title={role.title}
                      >
                        {role.title.split(" ").slice(-1)[0]}
                      </span>
                    ))}
                  </div>
                </motion.div>
              );
            })}
          </motion.div>
        )}

        {!isLoading && filtered.length === 0 && (
          <div className="text-center py-20 text-[#75685b]">
            <Building2 className="w-12 h-12 mx-auto mb-4 opacity-30" />
            <p>No companies match your filters.</p>
            <button
              onClick={resetToDefaults}
              className="mt-4 text-xs text-[#ff5b33] hover:underline"
            >
              Reset to defaults
            </button>
          </div>
        )}
      </main>
    </div>
  );
}
