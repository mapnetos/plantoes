import type { Role } from "@prisma/client";
import type { FlashMessage } from "../lib/flash";

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  role: Role;
  mustChangePassword: boolean;
}

declare global {
  namespace Express {
    interface Request {
      currentUser?: SessionUser;
    }
  }
}

declare module "express-session" {
  interface SessionData {
    userId?: string;
    csrfToken?: string;
    flash?: FlashMessage;
    returnTo?: string;
  }
}

export {};
