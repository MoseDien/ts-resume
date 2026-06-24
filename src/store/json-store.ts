import { createHash } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, readdirSync, statSync, writeFileSync } from "node:fs";
import { basename, dirname, extname, join, relative } from "node:path";
import type { Fact, Memory, Profile } from "../core/types.js";

const supportedInput = new Set([".md", ".txt", ".json"]);
const versionedResume = /^.+-v\d+-\d{4}(?:-(?:zh|en))?\.md$/;

export class JsonStore {
  constructor(private root = process.cwd()) {}

  inputDir = () => join(this.root, "input");
  resumeDir = () => join(this.root, "resume");
  dataDir = () => join(this.root, "data");
  sessionsDir = () => join(this.dataDir(), "sessions");

  ensureDirs() {
    for (const dir of [this.inputDir(), this.resumeDir(), this.dataDir(), this.sessionsDir()]) {
      mkdirSync(dir, { recursive: true });
    }
  }

  listInputFiles(): string[] {
    this.ensureDirs();
    return walk(this.inputDir()).filter((file) => isUserFile(file) && supportedInput.has(extname(file).toLowerCase()));
  }

  listOriginalResumes(): string[] {
    this.ensureDirs();
    return readdirSync(this.resumeDir())
      .filter((file) => file.endsWith(".md") && isUserFile(file) && !versionedResume.test(file))
      .map((file) => join(this.resumeDir(), file));
  }

  listVersions(): string[] {
    this.ensureDirs();
    return readdirSync(this.resumeDir())
      .filter((file) => versionedResume.test(file))
      .sort()
      .map((file) => join(this.resumeDir(), file));
  }

  readText(path: string) {
    return readFileSync(path, "utf8");
  }

  readMemory(): Memory {
    this.ensureDirs();
    return {
      profile: readJson<Profile>(join(this.dataDir(), "profile.json"), {
        defaultLanguage: "same as source resume",
        targetRoles: [],
        preferences: [],
        notes: []
      }),
      facts: readJson<{ facts: Fact[] }>(join(this.dataDir(), "facts.json"), { facts: [] })
    };
  }

  inputManifest() {
    return {
      files: this.listInputFiles().map((path) => ({
        path: relative(this.root, path),
        sha256: sha256(readFileSync(path))
      }))
    };
  }

  needsInputSync() {
    const manifestPath = join(this.dataDir(), "input_manifest.json");
    const profilePath = join(this.dataDir(), "profile.json");
    const factsPath = join(this.dataDir(), "facts.json");
    if (!existsSync(manifestPath) || !existsSync(profilePath) || !existsSync(factsPath)) return true;
    return JSON.stringify(readJson(manifestPath, { files: [] })) !== JSON.stringify(this.inputManifest());
  }

  inputContext(): string {
    return this.listInputFiles()
      .map((path) => `\n\n--- FILE: ${relative(this.root, path)} ---\n${this.readText(path)}`)
      .join("")
      .trim();
  }

  saveInputMemory(extracted: any) {
    const profile = {
      ...this.readMemory().profile,
      ...(extracted.profile || {})
    };
    const inputFacts = Array.isArray(extracted.facts)
      ? extracted.facts
          .filter((fact: any) => fact && typeof fact.content === "string" && fact.content.trim())
          .map((fact: any) => ({
            kind: String(fact.kind || "other"),
            content: fact.content.trim(),
            source: "input",
            inputSource: String(fact.source || ""),
            verified: fact.verified !== false,
            createdAt: new Date().toISOString()
          }))
      : [];
    const existingFacts = this.readMemory().facts.facts.filter((fact) => fact.source !== "input");
    writeJson(join(this.dataDir(), "profile.json"), profile);
    writeJson(join(this.dataDir(), "facts.json"), { facts: [...existingFacts, ...inputFacts] });
    writeJson(join(this.dataDir(), "input_manifest.json"), this.inputManifest());
  }

  addFact(content: string, kind = "user_note") {
    const trimmed = content.trim();
    if (!trimmed || looksLikeCommand(trimmed)) return;
    const memory = this.readMemory();
    if (memory.facts.facts.some((fact) => fact.content === trimmed)) return;
    memory.facts.facts.push({
      kind,
      content: trimmed,
      source: "ui",
      verified: true,
      createdAt: new Date().toISOString()
    });
    writeJson(join(this.dataDir(), "facts.json"), memory.facts);
  }

  nextVersionPath(resumePath: string, language: string, resumeMarkdown: string) {
    const stem = basename(resumePath, ".md");
    const date = new Date();
    const suffix = `${String(date.getMonth() + 1).padStart(2, "0")}${String(date.getDate()).padStart(2, "0")}`;
    const lang = languageSuffix(language, resumeMarkdown);
    let version = 1;
    while (true) {
      const candidate = join(this.resumeDir(), `${stem}-v${version}-${suffix}-${lang}.md`);
      if (!existsSync(candidate)) return candidate;
      version += 1;
    }
  }

  saveResumeVersion(path: string, markdown: string) {
    writeFileSync(path, markdown.endsWith("\n") ? markdown : `${markdown}\n`, "utf8");
  }
}

function walk(dir: string): string[] {
  if (!existsSync(dir)) return [];
  const entries = readdirSync(dir).filter((entry) => !entry.startsWith("."));
  return entries.flatMap((entry) => {
    const path = join(dir, entry);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });
}

function isUserFile(path: string) {
  return basename(path).toLowerCase() !== "readme.md";
}

function readJson<T>(path: string, fallback: T): T {
  if (!existsSync(path)) return fallback;
  return JSON.parse(readFileSync(path, "utf8")) as T;
}

function writeJson(path: string, value: unknown) {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, `${JSON.stringify(value, null, 2)}\n`, "utf8");
}

function sha256(buffer: Buffer) {
  return createHash("sha256").update(buffer).digest("hex");
}

function languageSuffix(language: string, resumeMarkdown: string) {
  const normalized = language.toLowerCase();
  if (normalized === "chinese" || normalized === "zh") return "zh";
  if (normalized === "english" || normalized === "en") return "en";
  const chinese = [...resumeMarkdown].filter((char) => /[\u4e00-\u9fff]/.test(char)).length;
  const ascii = [...resumeMarkdown].filter((char) => /[a-z]/i.test(char)).length;
  return chinese > ascii * 0.1 ? "zh" : "en";
}

function looksLikeCommand(text: string) {
  const normalized = text.replace(/^[:：]\s*/, "").trim();
  return normalized.startsWith("/") || ["generate", "review", "done", "help"].includes(normalized) || normalized.startsWith("language ");
}
