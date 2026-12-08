import app from "./app";
import { env } from "./config/env";
import { logger } from "./lib/logger";
import { prisma } from "./lib/prisma";
import { sessionPool } from "./middleware/session";

async function main(): Promise<void> {
  await prisma.$connect();

  const server = app.listen(env.PORT, "0.0.0.0", () => {
    logger.info(
      {
        port: env.PORT,
        environment: env.NODE_ENV,
        timezone: env.APP_TIMEZONE,
        url: env.APP_URL,
      },
      "Servidor iniciado",
    );
  });

  let shuttingDown = false;

  const shutdown = (signal: string) => {
    if (shuttingDown) return;
    shuttingDown = true;
    logger.info({ signal }, "Encerrando servidor...");

    const forceExit = setTimeout(() => {
      logger.error("Tempo limite de encerramento excedido. Forçando saída.");
      process.exit(1);
    }, 15_000);
    forceExit.unref();

    server.close(async (error) => {
      if (error) {
        logger.error({ err: error }, "Erro ao fechar o servidor HTTP");
      }
      try {
        await prisma.$disconnect();
        await sessionPool.end();
      } catch (closeError) {
        logger.error({ err: closeError }, "Erro ao fechar conexões");
      }
      process.exit(error ? 1 : 0);
    });
  };

  process.on("SIGTERM", () => shutdown("SIGTERM"));
  process.on("SIGINT", () => shutdown("SIGINT"));

  process.on("unhandledRejection", (reason) => {
    logger.error({ err: reason }, "Promise rejeitada sem tratamento");
  });

  process.on("uncaughtException", (error) => {
    logger.fatal({ err: error }, "Exceção não capturada");
    shutdown("uncaughtException");
  });
}

main().catch((error) => {
  logger.fatal({ err: error }, "Falha ao iniciar a aplicação");
  process.exit(1);
});
