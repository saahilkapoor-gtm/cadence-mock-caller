import { useLocation, Switch, Route, Router as WouterRouter } from "wouter";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { ClerkProvider, SignIn, SignUp, useAuth } from "@clerk/react";
import { publishableKeyFromHost } from "@clerk/react/internal";
import { shadcn } from "@clerk/themes";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import NotFound from "@/pages/not-found";
import Home from "@/pages/Home";
import Simulate from "@/pages/Simulate";
import Results, { ResultsList } from "@/pages/Results";
import SharePage from "@/pages/Share";
import Profile from "@/pages/Profile";
import Companies from "@/pages/Companies";
import CompanyProfile from "@/pages/CompanyProfile";

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 1000 * 60 * 5,
      retry: 1,
    },
  },
});

const basePath = import.meta.env.BASE_URL.replace(/\/$/, "");

const clerkPubKey = publishableKeyFromHost(
  window.location.hostname,
  import.meta.env.VITE_CLERK_PUBLISHABLE_KEY,
);

const clerkProxyUrl = import.meta.env.VITE_CLERK_PROXY_URL;

function stripBase(path: string): string {
  return basePath && path.startsWith(basePath)
    ? path.slice(basePath.length) || "/"
    : path;
}

const clerkAppearance = {
  theme: shadcn,
  cssLayerName: "clerk",
  variables: {
    colorPrimary: "#1db954",
    colorForeground: "#ffffff",
    colorMutedForeground: "#a7a7a7",
    colorDanger: "#e84c4c",
    colorBackground: "#121212",
    colorInput: "#282828",
    colorInputForeground: "#ffffff",
    colorNeutral: "#535353",
    fontFamily: "'Inter', system-ui, sans-serif",
    borderRadius: "8px",
  },
  elements: {
    rootBox: "w-full flex justify-center",
    cardBox: "rounded-2xl w-[440px] max-w-full overflow-hidden shadow-2xl",
    card: "!bg-[#181818] !border-0 !shadow-none !rounded-none",
    footer: "!bg-[#181818] !border-0 !shadow-none !rounded-none",
    headerTitle: "text-white font-bold",
    headerSubtitle: "text-[#a7a7a7]",
    socialButtonsBlockButton:
      "!bg-[#282828] !border-[#535353] text-white hover:!bg-[#3e3e3e]",
    socialButtonsBlockButtonText: "text-white",
    formFieldLabel: "text-[#a7a7a7] text-sm",
    formFieldInput: "!bg-[#282828] !border-[#535353] text-white",
    formButtonPrimary:
      "!bg-[#1db954] hover:!bg-[#1ed760] !text-black font-semibold",
    footerActionLink: "!text-[#1db954] hover:!text-[#1ed760]",
    footerActionText: "text-[#a7a7a7]",
    dividerText: "text-[#535353]",
    dividerLine: "bg-[#535353]",
    identityPreviewText: "text-white",
    identityPreviewEditButton: "text-[#1db954]",
    alternativeMethodsBlockButton:
      "!bg-[#282828] !border-[#535353] text-white",
  },
};

function AuthPage({ mode }: { mode: "sign-in" | "sign-up" }) {
  return (
    <div className="min-h-screen bg-[#121212] flex flex-col items-center justify-center p-4">
      <div className="mb-8 text-center">
        <div className="flex items-center justify-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-full bg-[#1db954] flex items-center justify-center">
            <svg viewBox="0 0 24 24" className="w-4 h-4 fill-black">
              <path d="M12 3a9 9 0 100 18A9 9 0 0012 3zm-.75 12.75v-7.5l6 3.75-6 3.75z" />
            </svg>
          </div>
          <span className="text-white text-xl font-bold tracking-tight">
            Cadence
          </span>
        </div>
        <p className="text-[#a7a7a7] text-sm">
          Voice-native sales call simulator
        </p>
      </div>
      {mode === "sign-in" ? (
        <SignIn
          signUpUrl={`${basePath}/sign-up`}
          afterSignInUrl={`${basePath}/`}
          appearance={clerkAppearance}
        />
      ) : (
        <SignUp
          signInUrl={`${basePath}/sign-in`}
          afterSignUpUrl={`${basePath}/`}
          appearance={clerkAppearance}
        />
      )}
    </div>
  );
}

function AuthGate({ children }: { children: React.ReactNode }) {
  const { isSignedIn, isLoaded } = useAuth();

  if (!isLoaded) {
    return (
      <div className="min-h-screen bg-[#121212] flex items-center justify-center">
        <div className="w-8 h-8 border-2 border-[#1db954] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!isSignedIn) {
    return <AuthPage mode="sign-in" />;
  }

  return <>{children}</>;
}

function Router() {
  return (
    <Switch>
      <Route path="/c/:shareId" component={SharePage} />
      <Route
        path="/sign-in/*?"
        component={() => <AuthPage mode="sign-in" />}
      />
      <Route
        path="/sign-up/*?"
        component={() => <AuthPage mode="sign-up" />}
      />
      <Route
        path="/simulate/:scenarioSlug"
        component={() => (
          <AuthGate>
            <Simulate />
          </AuthGate>
        )}
      />
      <Route
        path="/results/:callId"
        component={() => (
          <AuthGate>
            <Results />
          </AuthGate>
        )}
      />
      <Route
        path="/results"
        component={() => (
          <AuthGate>
            <ResultsList />
          </AuthGate>
        )}
      />
      <Route
        path="/profile"
        component={() => (
          <AuthGate>
            <Profile />
          </AuthGate>
        )}
      />
      <Route path="/companies/:slug" component={CompanyProfile} />
      <Route
        path="/companies"
        component={() => (
          <AuthGate>
            <Companies />
          </AuthGate>
        )}
      />
      <Route
        path="/"
        component={() => (
          <AuthGate>
            <Home />
          </AuthGate>
        )}
      />
      <Route component={NotFound} />
    </Switch>
  );
}

function ClerkProviderWithRoutes() {
  const [, setLocation] = useLocation();

  return (
    <ClerkProvider
      publishableKey={clerkPubKey ?? ""}
      proxyUrl={clerkProxyUrl}
      appearance={clerkAppearance}
      signInUrl={`${basePath}/sign-in`}
      signUpUrl={`${basePath}/sign-up`}
      localization={{
        signIn: {
          start: {
            title: "Sign in to Cadence",
            subtitle: "Practice your sales calls",
          },
        },
        signUp: {
          start: {
            title: "Join Cadence",
            subtitle: "Start improving your sales today",
          },
        },
      }}
      routerPush={(to) => setLocation(stripBase(to))}
      routerReplace={(to) => setLocation(stripBase(to), { replace: true })}
    >
      <QueryClientProvider client={queryClient}>
        <TooltipProvider>
          <Router />
          <Toaster />
        </TooltipProvider>
      </QueryClientProvider>
    </ClerkProvider>
  );
}

function App() {
  return (
    <WouterRouter base={basePath}>
      <ClerkProviderWithRoutes />
    </WouterRouter>
  );
}

export default App;
