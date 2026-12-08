import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { healthz } from "../controllers/health.controller";
import { securityTxt } from "../middleware/security";

const router = Router();

router.get("/healthz", asyncHandler(healthz));
router.get("/.well-known/security.txt", securityTxt);
router.get("/robots.txt", (_req, res) => {
  res.type("text/plain").send("User-agent: *\nDisallow: /\n");
});

export default router;
