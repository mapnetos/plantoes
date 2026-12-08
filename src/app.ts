import path from "node:path";
import express from "express";
import compression from "compression";
import expressLayouts from "express-ejs-layouts";
import pinoHttp from "pino-http";
import { env, isProduction } from "./config/env";
import { logger } from "./lib/logger";
import { attachCurrentUser, requireAuth, requirePasswordChanged } from "./middleware/auth";
import { attachCommonLocals } from "./middleware/viewLocals";
import {
  csrfProtection,
  helmetMiddleware,
  noStore,
  permissionsPolicy,
  securityHeaders,
} from "./middleware/security";
import { globalLimiter } from "./middleware/rateLimit";
import { errorHandler, notFoundHandler } from "./middleware/errors";
import { sessionMiddleware } from "./middleware/session";
import publicRoutes from "./routes/public.routes";
import authRoutes from "./routes/auth.routes";
import appRoutes from "./routes/app.routes";

const app = express();

app.disable("x-powered-by");
app.set("view engine", "ejs");
app.set("views", path.resolve(process.cwd(), "views"));
app.set("layout", "layout");
app.set("layout extractScripts", false);
app.set("layout extractStyles", false);

const trustProxy = env.TRUST_PROXY;
if (/^\d+$/.test(trustProxy)) {
  app.set("trust proxy", Number.parseInt(trustProxy, 10));
} else if (trustProxy === "true") {
  app.set("trust proxy", true);
} else if (trustProxy === "false") {
  app.set("trust proxy", false);
} else {
  app.set("trust proxy", trustProxy);
}

app.use(securityHeaders);
app.use(helmetMiddleware);
app.use(permissionsPolicy);
app.use(compression());

app.use(
  express.static(path.resolve(process.cwd(), "public"), {
    index: false,
    dotfiles: "ignore",
    maxAge: isProduction ? "7d" : 0,
    etag: true,
  }),
);

app.use(
  pinoHttp({
    logger,
    autoLogging: {
      ignore: (req) => req.url === "/healthz",
    },
  }),
);

app.use(globalLimiter);
app.use(noStore);
// 1 MB permite o envio da logo em data URI (máx. 300 KB) sem abrir demais o parser.
app.use(express.urlencoded({ extended: false, limit: "1mb", parameterLimit: 100 }));
app.use(express.json({ limit: "64kb" }));
app.use(sessionMiddleware);
app.use(csrfProtection);
app.use(attachCurrentUser);
app.use(attachCommonLocals);

app.use(expressLayouts);
app.use("/", publicRoutes);
app.use("/", authRoutes);
app.use("/", requireAuth, requirePasswordChanged, appRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

export default app;
