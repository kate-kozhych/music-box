import { execFileSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const REPO_ROOT = fileURLToPath(new URL("../../..", import.meta.url));
const PROTECTED = new Set(["", "musicbox"]);

export const composeProject = process.env.E2E_COMPOSE_PROJECT ?? "";
export const canControlStack = !PROTECTED.has(composeProject);

export function compose(...args: string[]): string {
  if (!canControlStack) {
    throw new Error("Set E2E_COMPOSE_PROJECT to a disposable Compose project.");
  }
  return execFileSync("docker", ["compose", "-p", composeProject, ...args], {
    cwd: REPO_ROOT,
    encoding: "utf8",
    stdio: ["ignore", "pipe", "pipe"],
  });
}
