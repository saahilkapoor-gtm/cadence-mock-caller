import { useState, useRef, useEffect, useCallback } from "react";
import { useRoute, useLocation } from "wouter";
import { useGetScenario, useCreateCall, useEndCall, useListCompanies } from "@workspace/api-client-react";
import { motion, AnimatePresence } from "framer-motion";
import { Mic, MicOff, Phone, PhoneOff, Loader2, BookOpen, ChevronRight, Zap, Target, DollarSign, Shield, X } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

type Turn = {
  role: "user" | "prospect";
  content: string;
  audioUrl?: string | null;
};

type CallPhase = "brief" | "intro" | "active" | "ending";

type SellSideData = {
  products: string[];
  valueProposition: string;
  targetCustomer: string;
  pricingModel: string;
  competitors: string[];
  deepQuestionsForProspect: string[];
};

function Orb({
  isListening,
  isSpeaking,
  colorPrimary,
  colorSecondary,
}: {
  isListening: boolean;
  isSpeaking: boolean;
  colorPrimary: string;
  colorSecondary: string;
}) {
  return (
    <div className="relative flex items-center justify-center">
      {(isListening || isSpeaking) && (
        <>
          <motion.div
            className="absolute rounded-full"
            style={{ width: 180, height: 180, background: `${colorPrimary}15` }}
            animate={{ scale: [1, 1.3, 1], opacity: [0.5, 0, 0.5] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
          />
          <motion.div
            className="absolute rounded-full"
            style={{ width: 140, height: 140, background: `${colorPrimary}25` }}
            animate={{ scale: [1, 1.2, 1], opacity: [0.7, 0, 0.7] }}
            transition={{ duration: 2, repeat: Infinity, ease: "easeInOut", delay: 0.3 }}
          />
        </>
      )}
      <motion.div
        className="relative w-28 h-28 rounded-full flex items-center justify-center cursor-pointer"
        style={{
          background: `radial-gradient(circle at 35% 35%, ${colorPrimary}, ${colorSecondary})`,
          boxShadow: `0 0 60px ${colorPrimary}60, 0 0 120px ${colorPrimary}20`,
        }}
        animate={
          isSpeaking
            ? { scale: [1, 1.05, 0.97, 1.03, 1] }
            : isListening
              ? { scale: [1, 1.04, 1] }
              : { scale: 1 }
        }
        transition={
          isSpeaking
            ? { duration: 0.4, repeat: Infinity }
            : isListening
              ? { duration: 1.2, repeat: Infinity }
              : {}
        }
      >
        {isListening ? (
          <Mic className="w-10 h-10 text-white drop-shadow" />
        ) : isSpeaking ? (
          <motion.div
            className="flex gap-1"
            animate={{ scaleY: [1, 1.5, 0.8, 1.2, 1] }}
            transition={{ duration: 0.5, repeat: Infinity }}
          >
            {[0, 1, 2].map((i) => (
              <motion.div
                key={i}
                className="w-1.5 h-6 bg-white rounded-full"
                animate={{ scaleY: [1, 1.5 + i * 0.3, 0.8, 1] }}
                transition={{ duration: 0.5, repeat: Infinity, delay: i * 0.1 }}
              />
            ))}
          </motion.div>
        ) : (
          <Mic className="w-10 h-10 text-white/70 drop-shadow" />
        )}
      </motion.div>
    </div>
  );
}

export default function Simulate() {
  const [, params] = useRoute("/simulate/:scenarioSlug");
  const [, navigate] = useLocation();
  const { toast } = useToast();

  const scenarioSlug = params?.scenarioSlug ?? "";

  const searchParams = new URLSearchParams(
    typeof window !== "undefined" ? window.location.search : ""
  );
  const companyId = searchParams.get("companyId");
  const productPitch = searchParams.get("productPitch");
  const buyerRoleTitle = searchParams.get("buyerRoleTitle");
  const sellSideCompanyId = searchParams.get("sellSideCompanyId");
  const sellSideSlug = searchParams.get("sellSideSlug");

  const { data: scenario, isLoading: scenarioLoading } = useGetScenario(scenarioSlug);
  const { data: allCompanies } = useListCompanies();

  const sellSideCompany = allCompanies?.find((c) =>
    sellSideCompanyId ? c.id === parseInt(sellSideCompanyId) : sellSideSlug ? c.slug === sellSideSlug : false
  );
  const sellSideData = (sellSideCompany?.sellSideData ?? null) as SellSideData | null;

  const [demoAi, setDemoAi] = useState(false);
  const [draft, setDraft] = useState("");
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}api/config`)
      .then((r) => r.json())
      .then((c) => setDemoAi(Boolean(c.demoAi)))
      .catch(() => {});
  }, []);

  const createCall = useCreateCall();
  const endCallMutation = useEndCall();

  const [callId, setCallId] = useState<number | null>(null);
  const [phase, setPhase] = useState<CallPhase>("intro");
  const [briefInitialized, setBriefInitialized] = useState(false);
  const [turns, setTurns] = useState<Turn[]>([]);
  const [isRecording, setIsRecording] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const chatBottomRef = useRef<HTMLDivElement>(null);

  const colorPrimary = scenario?.colorPalette?.primary ?? "#ff5b33";
  const colorSecondary = scenario?.colorPalette?.secondary ?? "#8a2a12";

  // Once companies load, decide whether to start with brief
  useEffect(() => {
    if (briefInitialized) return;
    if (allCompanies !== undefined) {
      setBriefInitialized(true);
      if (sellSideData) {
        setPhase("brief");
      }
    }
  }, [allCompanies, sellSideData, briefInitialized]);

  useEffect(() => {
    chatBottomRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [turns]);

  const startCall = async () => {
    if (!scenario) return;
    try {
      const call = await createCall.mutateAsync({
        data: {
          scenarioId: scenario.id,
          ...(companyId ? { companyId: parseInt(companyId) } : {}),
          ...(sellSideCompanyId ? { sellSideCompanyId: parseInt(sellSideCompanyId) } : {}),
          ...(productPitch ? { productPitch } : {}),
          ...(buyerRoleTitle ? { buyerRoleTitle } : {}),
        },
      });
      setCallId(call.id);
      setPhase("active");
    } catch {
      toast({
        title: "Failed to start call",
        description: "Please try again.",
        variant: "destructive",
      });
    }
  };

  const startRecording = useCallback(async () => {
    if (isProcessing || isSpeaking) return;
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = new MediaRecorder(stream, {
        mimeType: MediaRecorder.isTypeSupported("audio/webm;codecs=opus")
          ? "audio/webm;codecs=opus"
          : "audio/webm",
      });
      chunksRef.current = [];
      mediaRecorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunksRef.current.push(e.data);
      };
      mediaRecorder.start(100);
      mediaRecorderRef.current = mediaRecorder;
      setIsRecording(true);
      setError(null);
    } catch {
      toast({
        title: "Microphone access denied",
        description: "Please allow microphone access to practice calls.",
        variant: "destructive",
      });
    }
  }, [isProcessing, isSpeaking, toast]);

  const stopRecordingAndSend = useCallback(async () => {
    if (!mediaRecorderRef.current || !callId) return;

    setIsRecording(false);
    setIsProcessing(true);

    const recorder = mediaRecorderRef.current;
    mediaRecorderRef.current = null;

    await new Promise<void>((resolve) => {
      recorder.onstop = () => resolve();
      recorder.stop();
      recorder.stream.getTracks().forEach((t) => t.stop());
    });

    const audioBlob = new Blob(chunksRef.current, { type: "audio/webm" });

    if (audioBlob.size < 1000) {
      setIsProcessing(false);
      setError("Recording too short. Hold the button and speak.");
      return;
    }

    try {
      const formData = new FormData();
      formData.append("audio", audioBlob, "recording.webm");

      const res = await fetch(
        `${import.meta.env.BASE_URL}api/calls/${callId}/speak`,
        { method: "POST", body: formData },
      );

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error ?? "Server error");
      }

      const data = await res.json();

      setTurns((prev) => [
        ...prev,
        { role: "user", content: data.userTurn.content },
        { role: "prospect", content: data.prospectTurn.content, audioUrl: data.audioUrl },
      ]);

      if (data.audioUrl) {
        setIsSpeaking(true);
        const audio = new Audio(data.audioUrl);
        audioRef.current = audio;
        audio.onended = () => setIsSpeaking(false);
        audio.onerror = () => setIsSpeaking(false);
        audio.play().catch(() => setIsSpeaking(false));
      }

      if (data.callEnded) {
        setPhase("ending");
        setTimeout(() => handleEndCall(true), 2000);
      }
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : "Unknown error";
      setError(`Failed to process response: ${msg}`);
    } finally {
      setIsProcessing(false);
    }
  }, [callId]);

  const sendTyped = async (text: string) => {
    const line = text.trim();
    if (!line || !callId || isProcessing) return;
    setDraft("");
    setError(null);
    setIsProcessing(true);
    try {
      const res = await fetch(`${import.meta.env.BASE_URL}api/calls/${callId}/say`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: line }),
      });
      if (!res.ok) throw new Error((await res.json().catch(() => ({}))).error ?? "Server error");
      const data = await res.json();
      setTurns((prev) => [
        ...prev,
        { role: "user", content: data.userTurn.content },
        { role: "prospect", content: data.prospectTurn.content },
      ]);
      if (data.callEnded) {
        setPhase("ending");
        setTimeout(() => handleEndCall(true), 2000);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unknown error");
    } finally {
      setIsProcessing(false);
    }
  };

  const handleEndCall = async (auto = false) => {
    if (!callId) return;
    if (!auto) setPhase("ending");
    try {
      await endCallMutation.mutateAsync({ id: callId });
      navigate(`${basePath}/results/${callId}`);
    } catch {
      navigate(`${basePath}/results/${callId}`);
    }
  };

  if (scenarioLoading) {
    return (
      <div className="min-h-screen bg-[#14110e] flex items-center justify-center">
        <Loader2 className="w-8 h-8 text-[#ff5b33] animate-spin" />
      </div>
    );
  }

  if (!scenario) {
    return (
      <div className="min-h-screen bg-[#14110e] flex items-center justify-center">
        <div className="text-center">
          <p className="text-[#bfb2a2] mb-4">Scenario not found.</p>
          <button onClick={() => navigate(`${basePath}/`)} className="text-[#ff5b33] hover:underline">
            Go home
          </button>
        </div>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen flex flex-col"
      style={{ background: `linear-gradient(180deg, ${colorPrimary}18 0%, #14110e 30%)` }}
    >
      {/* Pre-call brief overlay */}
      <AnimatePresence>
        {phase === "brief" && sellSideData && (
          <motion.div
            className="fixed inset-0 z-50 bg-[#0f0c0a] flex flex-col"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.97 }}
            transition={{ duration: 0.35 }}
          >
            <div className="flex items-center justify-between px-6 py-4 border-b border-[#2b251f] flex-shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-full flex items-center justify-center" style={{ backgroundColor: `${colorPrimary}25` }}>
                  <BookOpen className="w-4 h-4" style={{ color: colorPrimary }} />
                </div>
                <div>
                  <p className="font-bold text-sm">Pre-Call Brief</p>
                  <p className="text-[10px] text-[#75685b]">Study before you dial — {sellSideCompany?.name}</p>
                </div>
              </div>
              <button onClick={() => setPhase("intro")} className="text-[#75685b] hover:text-white transition-colors" title="Skip brief">
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-6 max-w-2xl mx-auto w-full space-y-4">
              <div className="bg-[#1d1915] rounded-2xl p-5 border border-[#2b251f]">
                <p className="text-[10px] font-semibold text-[#75685b] uppercase tracking-wide mb-3">Products / Solutions</p>
                <div className="flex flex-wrap gap-2">
                  {sellSideData.products.map((p, i) => (
                    <span key={i} className="text-xs px-3 py-1 rounded-full font-medium" style={{ backgroundColor: `${colorPrimary}20`, color: colorPrimary }}>
                      {p}
                    </span>
                  ))}
                </div>
              </div>

              <div className="bg-[#1d1915] rounded-2xl p-5 border border-[#2b251f]">
                <p className="text-[10px] font-semibold text-[#75685b] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <Zap className="w-3 h-3 text-amber-400" />Value Proposition
                </p>
                <p className="text-sm text-white leading-relaxed">{sellSideData.valueProposition}</p>
              </div>

              <div className="bg-[#1d1915] rounded-2xl p-5 border border-[#2b251f]">
                <p className="text-[10px] font-semibold text-[#75685b] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                  <Target className="w-3 h-3 text-blue-400" />Ideal Customer
                </p>
                <p className="text-sm text-[#bfb2a2] leading-relaxed">{sellSideData.targetCustomer}</p>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="bg-[#1d1915] rounded-2xl p-5 border border-[#2b251f]">
                  <p className="text-[10px] font-semibold text-[#75685b] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                    <DollarSign className="w-3 h-3 text-green-400" />Pricing
                  </p>
                  <p className="text-sm text-[#bfb2a2] leading-relaxed">{sellSideData.pricingModel}</p>
                </div>
                <div className="bg-[#1d1915] rounded-2xl p-5 border border-[#2b251f]">
                  <p className="text-[10px] font-semibold text-[#75685b] uppercase tracking-wide mb-2 flex items-center gap-1.5">
                    <Shield className="w-3 h-3 text-red-400" />Competitors
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {sellSideData.competitors.map((comp, i) => (
                      <span key={i} className="text-xs px-2 py-0.5 rounded-full bg-[#2b251f] text-[#bfb2a2] border border-[#40372e]">{comp}</span>
                    ))}
                  </div>
                </div>
              </div>

              <div className="bg-amber-500/10 rounded-2xl p-5 border border-amber-500/20">
                <p className="text-xs font-semibold text-amber-400 mb-1">Expect Tough Questions</p>
                <p className="text-[11px] text-amber-400/60 mb-3">The prospect will push hard on these. Be ready with specific answers.</p>
                <ul className="space-y-2">
                  {sellSideData.deepQuestionsForProspect.map((q, i) => (
                    <li key={i} className="text-xs text-amber-300 flex items-start gap-2">
                      <span className="flex-shrink-0 mt-0.5 text-amber-500 font-bold">{i + 1}.</span>
                      {q}
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="border-t border-[#2b251f] px-6 py-4 flex items-center justify-between max-w-2xl mx-auto w-full flex-shrink-0">
              <p className="text-xs text-[#75685b]">Know your stuff? Start the call when ready.</p>
              <button
                onClick={() => setPhase("intro")}
                className="flex items-center gap-2 px-6 py-3 rounded-full font-bold text-sm text-black hover:scale-105 active:scale-95 transition-transform"
                style={{ backgroundColor: colorPrimary }}
              >
                Ready to call
                <ChevronRight className="w-4 h-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Intro overlay */}
      <AnimatePresence>
        {phase === "intro" && (
          <motion.div
            className="fixed inset-0 z-50 bg-[#14110e] flex flex-col items-center justify-center p-6"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0, scale: 0.95 }}
            transition={{ duration: 0.4 }}
          >
            {sellSideCompany && (
              <div className="flex items-center gap-2 mb-6 px-4 py-2 rounded-full bg-[#2b251f] border border-[#40372e] text-xs text-[#bfb2a2]">
                <div
                  className="w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold"
                  style={{ backgroundColor: `${colorPrimary}30`, color: colorPrimary }}
                >
                  {sellSideCompany.name.charAt(0)}
                </div>
                Selling for <span className="font-semibold text-white">{sellSideCompany.name}</span>
                {sellSideData && (
                  <button
                    onClick={() => setPhase("brief")}
                    className="ml-1 text-[#75685b] hover:text-white transition-colors"
                    title="View brief again"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            )}

            <div
              className="w-24 h-24 rounded-full mb-6 flex items-center justify-center"
              style={{
                background: `radial-gradient(circle at 35% 35%, ${colorPrimary}, ${colorSecondary})`,
                boxShadow: `0 0 60px ${colorPrimary}60`,
              }}
            >
              <Mic className="w-10 h-10 text-white" />
            </div>

            <h1 className="text-2xl font-bold text-white mb-1 text-center">{scenario.title}</h1>
            <p className="text-[#bfb2a2] text-sm mb-2 text-center">
              {scenario.personaName} · {scenario.personaTitle} · {scenario.company}
            </p>
            <p className="text-[#bfb2a2] text-sm text-center max-w-sm mb-6 leading-relaxed">
              {scenario.scenarioSetup}
            </p>

            <div className="bg-[#1d1915] rounded-xl p-4 max-w-sm w-full mb-6 border border-[#2b251f]">
              <p className="text-xs text-[#bfb2a2] font-medium mb-2 uppercase tracking-wide">Your goal</p>
              <ul className="space-y-1">
                {scenario.successCriteria?.map((c: string, i: number) => (
                  <li key={i} className="text-sm text-white flex gap-2">
                    <span className="text-[#ff5b33] mt-0.5">✓</span>
                    <span>{c}</span>
                  </li>
                ))}
              </ul>
            </div>

            <button
              onClick={startCall}
              disabled={createCall.isPending}
              className="flex items-center gap-2 px-8 py-3 rounded-full font-semibold text-black text-sm transition-all hover:scale-105 active:scale-95"
              style={{ backgroundColor: colorPrimary }}
            >
              {createCall.isPending ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : (
                <Phone className="w-4 h-4" />
              )}
              Start Call
            </button>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Call UI */}
      {phase !== "intro" && phase !== "brief" && (
        <>
          <div className="flex items-center justify-between px-4 pt-6 pb-2">
            <div className="flex items-center gap-2">
              <div className="w-2 h-2 rounded-full animate-pulse" style={{ backgroundColor: colorPrimary }} />
              <span className="text-sm text-[#bfb2a2]">{phase === "ending" ? "Ending call…" : "Live Call"}</span>
            </div>
            <button
              onClick={() => handleEndCall()}
              disabled={phase === "ending"}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-red-500/20 text-red-400 text-xs font-medium hover:bg-red-500/30 transition-colors"
            >
              <PhoneOff className="w-3.5 h-3.5" />
              End Call
            </button>
          </div>

          <div className="flex flex-col items-center py-8">
            <Orb
              isListening={isRecording}
              isSpeaking={isSpeaking}
              colorPrimary={colorPrimary}
              colorSecondary={colorSecondary}
            />
            <div className="mt-4 text-center h-6">
              {isRecording && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm text-[#bfb2a2]">
                  Listening… release to send
                </motion.p>
              )}
              {isProcessing && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm text-[#bfb2a2]">
                  Processing…
                </motion.p>
              )}
              {isSpeaking && !isProcessing && (
                <motion.p initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="text-sm" style={{ color: colorPrimary }}>
                  {scenario.personaName} is speaking…
                </motion.p>
              )}
              {!isRecording && !isProcessing && !isSpeaking && turns.length === 0 && (
                <p className="text-sm text-[#75685b]">{demoAi ? "Demo mode: type your opener" : "Hold the button to speak"}</p>
              )}
            </div>
            {error && (
              <p className="text-red-400 text-xs mt-2 max-w-xs text-center">{error}</p>
            )}
          </div>

          <div className="flex-1 overflow-y-auto px-4 space-y-3 pb-4 max-h-[24rem]">
            <AnimatePresence initial={false}>
              {turns.map((turn, i) => (
                <motion.div
                  key={i}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  className={`flex ${turn.role === "user" ? "justify-end" : "justify-start"}`}
                >
                  <div
                    className={`max-w-[80%] rounded-2xl px-4 py-2.5 text-sm ${
                      turn.role === "user"
                        ? "bg-[#ff5b33] text-black rounded-br-sm"
                        : "bg-[#2b251f] text-white rounded-bl-sm"
                    }`}
                  >
                    {turn.content}
                  </div>
                </motion.div>
              ))}
            </AnimatePresence>
            <div ref={chatBottomRef} />
          </div>

          {demoAi ? (
            <div className="w-full max-w-xl mx-auto px-4 pb-8 pt-3">
              <div className="flex flex-wrap gap-2 mb-3">
                {[
                  "Hi, this is Sam. Do you have 30 seconds for why I called?",
                  "How is your team handling that today?",
                  "Makes sense. What does that cost you each quarter?",
                  "Could we do 20 minutes Tuesday to walk through it?",
                ].map((s) => (
                  <button key={s} onClick={() => sendTyped(s)} disabled={isProcessing || phase === "ending"}
                    className="text-xs px-3 py-1.5 rounded-full border border-[#40372e] text-[#bfb2a2] hover:text-white text-left">
                    {s}
                  </button>
                ))}
              </div>
              <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); sendTyped(draft); }}>
                <input value={draft} onChange={(e) => setDraft(e.target.value)} placeholder="Type your line" aria-label="Your line"
                  className="flex-1 bg-[#2b251f] border border-[#40372e] rounded-full px-4 py-2.5 text-sm outline-none focus:border-[#ff5b33]" />
                <button type="submit" disabled={isProcessing || !draft.trim() || phase === "ending"}
                  className="rounded-full bg-[#ff5b33] text-black font-semibold text-sm px-5 disabled:opacity-40">Say it</button>
              </form>
              <p className="text-[11px] text-[#75685b] mt-2 text-center">Scripted prospect and rule-based scoring. No AI calls.</p>
            </div>
          ) : (
            <div className="flex justify-center pb-10 pt-4">
              <motion.button
                onPointerDown={startRecording}
                onPointerUp={stopRecordingAndSend}
                onPointerLeave={stopRecordingAndSend}
                disabled={isProcessing || isSpeaking || phase === "ending"}
                className="w-16 h-16 rounded-full flex items-center justify-center select-none touch-none focus:outline-none"
                style={{
                  backgroundColor: isRecording ? colorPrimary : "#2b251f",
                  boxShadow: isRecording ? `0 0 30px ${colorPrimary}80` : "none",
                }}
                animate={{ scale: isRecording ? 1.1 : 1 }}
                transition={{ type: "spring", stiffness: 300, damping: 20 }}
              >
                {isProcessing ? (
                  <Loader2 className="w-6 h-6 text-white animate-spin" />
                ) : isRecording ? (
                  <MicOff className="w-6 h-6 text-black" />
                ) : (
                  <Mic className="w-6 h-6 text-[#bfb2a2]" />
                )}
              </motion.button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
