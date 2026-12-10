import { randomBytes } from "node:crypto";
import http from "node:http";
import next from "next";
import { createApp } from "./app";
import { createTables } from "./db";
import { createDatabase } from "./lib/database";
import { getRuntimeConfig } from "./lib/env";
import { attachRealtimeServer } from "./lib/realtime";

const config = getRuntimeConfig();

// Create database — auto-detects SQLite vs PostgreSQL from connection string
const db = createDatabase(config.databaseUrl || config.dbFile);
await createTables(db);

const app = createApp({ db, config });
const server = http.createServer(app);
const io = await attachRealtimeServer(server, {
  db,
  jwtSecret: config.jwtSecret,
  config,
});
app.locals.context.io = io;

async function registerNextFrontend() {
  if (process.env.SERVE_NEXT === "false") return;
  const dev = !config.isProduction && process.env.MYSAZZ_LOCAL_DEMO !== "1";
  const nextApp = next({ dev });
  const handle = nextApp.getRequestHandler();
  await nextApp.prepare();
  // Express 5: '*' is no longer a valid route path — '*splat' is the named form.
  app.all("*splat", (req, res) => {
    const nonce = randomBytes(16).toString("base64");
    const devEval = dev ? " 'unsafe-eval'" : "";
    const policy = String(res.getHeader("Content-Security-Policy")).replace(
      "script-src 'self'",
      `script-src 'self' 'nonce-${nonce}'${devEval}`,
    );

    // Next reads the request policy to apply the same nonce to its scripts.
    req.headers["content-security-policy"] = policy;
    res.setHeader("Content-Security-Policy", policy);
    return handle(req, res);
  });
}

await registerNextFrontend();

server.listen({ port: config.port, host: config.bindHost }, () => {
  const address = server.address();
  const port =
    typeof address === "object" && address ? address.port : config.port;
  const host = config.bindHost === "127.0.0.1" ? config.bindHost : "localhost";
  console.log(`MySazz Community running at http://${host}:${port}`);
  console.log(`Database: ${db._type === "postgres" ? "PostgreSQL" : "SQLite"}`);
  console.log(
    `Frontend: ${process.env.SERVE_NEXT === "false" ? "disabled" : "Next.js served by Express"}`,
  );
  console.log(
    `Email sending: ${app.locals.context.email.enabled ? "configured" : "dev-token fallback"}`,
  );
});
