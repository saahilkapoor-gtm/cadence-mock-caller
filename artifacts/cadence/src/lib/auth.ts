import { useClerk as useClerkReal, useUser as useUserReal } from "@clerk/react";

// Without a Clerk key the app runs as a single demo user.
export const DEMO_AUTH = !import.meta.env.VITE_CLERK_PUBLISHABLE_KEY;

export const useUser: () => { user?: { firstName?: string | null; lastName?: string | null; [k: string]: any } | null } =
  DEMO_AUTH ? () => ({ user: { firstName: "Demo", lastName: "Rep" } }) : (useUserReal as any);

export const useClerk: () => { signOut: (...args: any[]) => unknown; [k: string]: any } =
  DEMO_AUTH ? () => ({ signOut: () => {} }) : (useClerkReal as any);
