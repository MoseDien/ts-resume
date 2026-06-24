import { basename } from "node:path";
import { ApiServer } from "./http.js";
import { ResumeAgent } from "../core/agent.js";
import { JsonStore } from "../store/json-store.js";

const store = new JsonStore();
const api = new ApiServer();

api.get("/api/status", async () => {
  store.ensureDirs();
  return {
    inputFiles: store.listInputFiles().map((path) => basename(path)),
    originalResumes: store.listOriginalResumes().map((path) => basename(path)),
    versions: store.listVersions().map((path) => basename(path)),
    needsInputSync: store.needsInputSync(),
    memory: store.readMemory()
  };
});

api.post("/api/input/sync", async () => {
  const inputFiles = store.listInputFiles();
  if (inputFiles.length === 0) {
    return { ok: false, message: "Put .md, .txt, or .json files into input/ first." };
  }
  if (!store.needsInputSync()) {
    return { ok: true, synced: false, memory: store.readMemory() };
  }
  const agent = new ResumeAgent();
  const extracted = await agent.extractMemory(store.inputContext());
  store.saveInputMemory(extracted);
  return { ok: true, synced: true, memory: store.readMemory() };
});

api.post("/api/facts", async ({ body }) => {
  const content = typeof (body as any)?.content === "string" ? (body as any).content : "";
  store.addFact(content);
  return { ok: true, memory: store.readMemory() };
});

api.get("/api/resume/original", async () => {
  const originals = store.listOriginalResumes();
  if (originals.length === 0) return { ok: false, message: "Put one original .md resume into resume/." };
  const path = originals[0];
  return { ok: true, path: basename(path), markdown: store.readText(path) };
});

api.get("/api/resume/versions", async () => {
  return {
    versions: store.listVersions().map((path) => ({
      path: basename(path),
      markdown: store.readText(path)
    }))
  };
});

api.post("/api/analyze", async () => {
  const originals = store.listOriginalResumes();
  if (originals.length === 0) throw new Error("Put one original .md resume into resume/.");
  const agent = new ResumeAgent();
  return agent.analyze(store.readText(originals[0]), store.readMemory());
});

api.post("/api/generate", async ({ body }) => {
  const originals = store.listOriginalResumes();
  if (originals.length === 0) throw new Error("Put one original .md resume into resume/.");
  const language = typeof (body as any)?.language === "string" ? (body as any).language : "same as source resume";
  const notes = Array.isArray((body as any)?.notes) ? (body as any).notes.map(String) : [];
  const agent = new ResumeAgent();
  const resumePath = originals[0];
  const resumeMarkdown = store.readText(resumePath);
  const markdown = await agent.generate(resumeMarkdown, store.readMemory(), notes, language);
  const outputPath = store.nextVersionPath(resumePath, language, resumeMarkdown);
  store.saveResumeVersion(outputPath, markdown);
  return { ok: true, path: basename(outputPath), markdown };
});

api.post("/api/review", async ({ body }) => {
  const markdown = typeof (body as any)?.markdown === "string" ? (body as any).markdown : "";
  if (!markdown.trim()) throw new Error("Missing markdown to review.");
  const agent = new ResumeAgent();
  return agent.review(markdown);
});

const port = Number(process.env.PORT || "8787");
api.listen(port);
console.log(`ts-resume API listening on http://127.0.0.1:${port}`);
