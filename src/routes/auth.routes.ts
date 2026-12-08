import { Router } from "express";
import {
  changePasswordHandler,
  loginHandler,
  logoutHandler,
  showChangePassword,
  showLogin,
} from "../controllers/auth.controller";
import { asyncHandler } from "../lib/asyncHandler";
import { guestOnly, requireAuth } from "../middleware/auth";
import { loginLimiter } from "../middleware/rateLimit";

const router = Router();

router.get("/login", guestOnly, asyncHandler(showLogin));
router.post("/login", loginLimiter, guestOnly, asyncHandler(loginHandler));
router.post("/logout", requireAuth, asyncHandler(logoutHandler));

router.get("/conta/senha", requireAuth, asyncHandler(showChangePassword));
router.post("/conta/senha", requireAuth, asyncHandler(changePasswordHandler));

export default router;
