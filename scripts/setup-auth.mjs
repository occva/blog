import { randomBytes, pbkdf2Sync } from "node:crypto";
import { spawnSync } from "node:child_process";
import { chmodSync, writeFileSync } from "node:fs";
import { createInterface } from "node:readline/promises";
import { stdin, stdout } from "node:process";

const encode = (value) => Buffer.from(value).toString("base64url");
const passwordFromEnvironment = process.env.BLOG_PASSWORD;
let password = passwordFromEnvironment;

if (!password) {
  if (!stdin.isTTY) throw new Error("Set BLOG_PASSWORD or run this command in a terminal.");
  const terminal = createInterface({ input: stdin, output: stdout });
  password = await terminal.question("Blog password: ");
  terminal.close();
}

if (!password) throw new Error("Password cannot be empty.");

const iterations = 210_000;
const salt = randomBytes(16);
const hash = pbkdf2Sync(password, salt, iterations, 32, "sha256");
const verifier = `pbkdf2-sha256$${iterations}$${encode(salt)}$${encode(hash)}`;
const sessionSecret = encode(randomBytes(32));
const secrets = {
  AUTH_PASSWORD_VERIFIER: verifier,
  AUTH_SESSION_SECRET: sessionSecret,
};

writeFileSync(
  ".dev.vars",
  Object.entries(secrets).map(([key, value]) => `${key}=${JSON.stringify(value)}`).join("\n") + "\n",
  { mode: 0o600 },
);
chmodSync(".dev.vars", 0o600);

if (!process.argv.includes("--local-only")) {
  for (const [key, value] of Object.entries(secrets)) {
    const result = spawnSync(
      "npx",
      ["wrangler", "pages", "secret", "put", key, "--project-name", process.env.CF_PAGES_PROJECT ?? "blog"],
      { input: `${value}\n`, stdio: ["pipe", "inherit", "inherit"] },
    );
    if (result.status !== 0) throw new Error(`Failed to upload ${key}.`);
  }
}

console.log("Authentication configured. Redeploy the Pages project to activate updated secrets.");
