import { getAuth } from "@clerk/express";
import type { Request, Response, NextFunction } from "express";
import { DEMO_AUTH } from "../lib/demo";

export interface AuthenticatedRequest extends Request {
  userId: string;
}

export const requireAuth = (req: Request, res: Response, next: NextFunction) => {
  if (DEMO_AUTH) {
    (req as AuthenticatedRequest).userId = "demo-user";
    next();
    return;
  }
  const auth = getAuth(req);
  const userId = auth?.userId;
  if (!userId) {
    res.status(401).json({ error: "Unauthorized" });
    return;
  }
  (req as AuthenticatedRequest).userId = userId;
  next();
};
