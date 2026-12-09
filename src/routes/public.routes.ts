import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler";
import { healthz } from "../controllers/health.controller";
import { publicMonth, publicYear } from "../controllers/public.controller";
import { securityTxt } from "../middleware/security";
import { getLogo } from "../services/settings.service";

const router = Router();

router.get("/healthz", asyncHandler(healthz));
router.get("/publico/plantoes/:token/ano", asyncHandler(publicYear));
router.get("/publico/plantoes/:token", asyncHandler(publicMonth));

router.get(
  "/branding/logo",
  asyncHandler(async (_req, res) => {
    const logo = await getLogo();
    if (!logo) {
      res.status(404).type("text/plain").send("Logo não configurada.");
      return;
    }
    res.setHeader("Content-Type", logo.mime);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.send(Buffer.from(logo.base64, "base64"));
  }),
);

router.get("/.well-known/security.txt", securityTxt);
router.get("/robots.txt", (_req, res) => {
  res.type("text/plain").send("User-agent: *\nDisallow: /\n");
});

export default router;
