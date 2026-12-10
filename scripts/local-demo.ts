import { type ChildProcess, spawn } from "node:child_process";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { demoMembers } from "../src/features/demo/members";
import { seedDemo } from "./demo-seed";

function waitForLoopbackServer(child: ChildProcess) {
  return new Promise<string>((resolve, reject) => {
    let logs = "";
    const timer = setTimeout(() => {
      reject(new Error("Timed out waiting for the local demo server."));
    }, 45_000);
    child.once("error", (error) => {
      clearTimeout(timer);
      reject(error);
    });
    child.once("close", (code) => {
      clearTimeout(timer);
      reject(
        new Error(`Demo server exited before becoming ready (status ${code}).`),
      );
    });
    child.stdout?.on("data", (chunk: Buffer) => {
      process.stdout.write(chunk);
      logs = (logs + chunk.toString()).slice(-4096);
      const origin = logs.match(
        /MySazz Community running at (http:\/\/127\.0\.0\.1:\d+)/,
      )?.[1];
      if (origin) {
        clearTimeout(timer);
        resolve(origin);
      }
    });
  });
}

async function runDemo() {
  const demoEnv = {
    ...process.env,
    NEXT_PUBLIC_API_URL: "",
    NEXT_TELEMETRY_DISABLED: "1",
  };
  const nextCli = fileURLToPath(
    new URL("../node_modules/next/dist/bin/next", import.meta.url),
  );
  const build = spawn(process.execPath, [nextCli, "build"], {
    env: { ...demoEnv, NODE_ENV: "production" },
    stdio: "inherit",
  });
  const [buildStatus] = await once(build, "close");
  if (buildStatus !== 0)
    throw new Error("Could not build the local demo frontend.");

  const folder = await mkdtemp(path.join(tmpdir(), "mysazz-local-demo-"));
  const password = `Demo-${randomBytes(12).toString("base64url")}`;
  const child = spawn(process.execPath, ["--import", "tsx", "src/server.ts"], {
    env: {
      ...demoEnv,
      NODE_ENV: "development",
      PORT: "0",
      BIND_HOST: "127.0.0.1",
      SERVE_NEXT: "true",
      MYSAZZ_LOCAL_DEMO: "1",
      JWT_SECRET: randomBytes(32).toString("hex"),
      DATA_ENCRYPTION_KEY: randomBytes(32).toString("hex"),
      DB_FILE: path.join(folder, "demo.sqlite"),
      UPLOAD_DIR: path.join(folder, "uploads"),
      DATABASE_URL: "",
      SMTP_HOST: "",
      SMTP_USER: "",
      SMTP_PASS: "",
      PUBLIC_URL: "http://127.0.0.1",
      BOOTSTRAP_FIRST_USER_ADMIN: "false",
      ADMIN_EMAILS: demoMembers.moderator.email,
      REQUIRE_EMAIL_VERIFICATION: "false",
      COOKIE_SECURE: "false",
    },
    stdio: ["ignore", "pipe", "inherit"],
  });
  const closed = new Promise<number | null>((resolve) =>
    child.once("close", resolve),
  );
  const stop = () => child.kill();
  process.once("SIGINT", stop);
  process.once("SIGTERM", stop);

  try {
    const origin = await waitForLoopbackServer(child);
    await seedDemo(origin, password);
    console.log(`\nOpen the local demo: ${origin}/demo`);
    for (const { email, role } of Object.values(demoMembers))
      console.log(`  ${email} · ${role}`);
    console.log(`Session password for the fictional accounts: ${password}`);
    console.log("Press Ctrl+C to stop the demo and discard its data.");
    const exitCode = await closed;
    if (exitCode) process.exitCode = exitCode;
  } finally {
    process.removeListener("SIGINT", stop);
    process.removeListener("SIGTERM", stop);
    if (child.exitCode === null && child.signalCode === null) child.kill();
    await closed;
    await rm(folder, { recursive: true, force: true });
  }
}

runDemo().catch((error: unknown) => {
  console.error(
    error instanceof Error ? error.message : "Could not start the local demo.",
  );
  process.exitCode = 1;
});
