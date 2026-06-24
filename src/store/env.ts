import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";

export function loadEnv(path = ".env"): Record<string, string> {
  const env: Record<string, string> = { ...process.env } as Record<string, string>;
  const resolved = resolve(path);
  if (!existsSync(resolved)) {
    return env;
  }

  for (const rawLine of readFileSync(resolved, "utf8").split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#") || !line.includes("=")) continue;
    const [key, ...rest] = line.split("=");
    const value = rest.join("=").trim().replace(/^['"]|['"]$/g, "");
    if (!env[key.trim()]) {
      env[key.trim()] = value;
    }
  }
  return env;
}
