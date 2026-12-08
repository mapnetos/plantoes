/* Espera o PostgreSQL aceitar conexões antes de aplicar as migrações. */
const { Client } = require("pg");

const attempts = Number.parseInt(process.env.DB_WAIT_ATTEMPTS || "60", 10);
const intervalMs = Number.parseInt(process.env.DB_WAIT_INTERVAL_MS || "2000", 10);

function connectionString() {
  const raw = process.env.DATABASE_URL;
  if (!raw) throw new Error("DATABASE_URL não definida.");

  try {
    const url = new URL(raw);
    url.searchParams.delete("schema");
    return url.toString();
  } catch {
    return raw;
  }
}

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function main() {
  const connection = connectionString();

  for (let attempt = 1; attempt <= attempts; attempt += 1) {
    const client = new Client({
      connectionString: connection,
      connectionTimeoutMillis: 5000,
    });

    try {
      await client.connect();
      await client.query("SELECT 1");
      await client.end();
      console.log("Banco de dados disponível.");
      return;
    } catch (error) {
      try {
        await client.end();
      } catch {
        /* conexão já encerrada */
      }

      if (attempt === attempts) {
        console.error(`Banco indisponível após ${attempts} tentativas: ${error.message}`);
        process.exit(1);
      }

      console.log(`Aguardando banco de dados (${attempt}/${attempts})...`);
      await sleep(intervalMs);
    }
  }
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
