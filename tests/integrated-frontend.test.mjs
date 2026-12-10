import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import test from "node:test";
import { setTimeout as delay } from "node:timers/promises";

async function getPort() {
  const server = createServer();
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const { port } = server.address();
  await new Promise((resolve, reject) => {
    server.close((error) => (error ? reject(error) : resolve()));
  });
  return port;
}

test(
  "production server serves the home page with a per-response script nonce",
  { timeout: 20_000 },
  async (t) => {
    const tempDir = await mkdtemp(path.join(tmpdir(), "mysazz-frontend-"));
    const port = await getPort();
    const baseUrl = `http://127.0.0.1:${port}`;
    const server = spawn(
      process.execPath,
      ["--import", "tsx", "src/server.ts"],
      {
        env: {
          ...process.env,
          NODE_ENV: "production",
          PORT: String(port),
          BIND_HOST: "127.0.0.1",
          MYSAZZ_LOCAL_DEMO: "0",
          SERVE_NEXT: "true",
          DATABASE_URL: "",
          DB_FILE: path.join(tempDir, "test.sqlite"),
          UPLOAD_DIR: path.join(tempDir, "uploads"),
          JWT_SECRET: randomBytes(32).toString("hex"),
          DATA_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
          PUBLIC_URL: "https://mysazz.example",
        },
        stdio: ["ignore", "pipe", "pipe"],
      },
    );
    let logs = "";
    server.stdout.on("data", (chunk) => {
      logs += chunk;
    });
    server.stderr.on("data", (chunk) => {
      logs += chunk;
    });
    const closed = once(server, "close");
    t.after(async () => {
      server.kill();
      await closed;
      await rm(tempDir, { recursive: true, force: true });
    });

    let health;
    for (let i = 0; i < 100; i++) {
      assert.equal(server.exitCode, null, logs);
      health = await fetch(`${baseUrl}/api/health`).catch(() => null);
      if (health?.ok) break;
      await delay(100);
    }
    assert.ok(health?.ok, logs);
    assert.equal((await health.json()).ok, true);
    assert.equal((await fetch(`${baseUrl}/demo`)).status, 404);

    let previousNonce;
    for (const page of ["/", "/resources", "/resources/directory"]) {
      const response = await fetch(`${baseUrl}${page}`);
      assert.equal(response.status, 200, `GET ${page} must serve Next.js`);
      const csp = response.headers.get("content-security-policy");
      const scriptPolicy = csp
        ?.split(";")
        .find((rule) => rule.startsWith("script-src "));
      const nonce = scriptPolicy?.match(/'nonce-([^']+)'/)?.[1];
      assert.ok(nonce, "the script policy must allow the response nonce");
      assert.doesNotMatch(scriptPolicy, /'unsafe-inline'|'unsafe-eval'/);
      assert.notEqual(nonce, previousNonce);
      const html = await response.text();
      const inlineScripts = [
        ...html.matchAll(/<script\b([^>]*)>[^<]+<\/script>/g),
      ];
      assert.ok(
        inlineScripts.length > 0,
        "Next.js must emit inline bootstrap scripts",
      );
      for (const [, attrs] of inlineScripts) {
        assert.ok(
          attrs.includes(`nonce="${nonce}"`),
          "each bootstrap script must use the response nonce",
        );
      }
      previousNonce = nonce;
    }
  },
);
