import type { Analysis, Language, Memory, Review } from "./types.js";
import { analyzePrompt, extractMemoryPrompt, optimizePrompt, reviewPrompt, systemPrompt } from "./prompts.js";
import { BigModelClient } from "../llm/bigmodel-client.js";

export class ResumeAgent {
  constructor(private llm = new BigModelClient()) {}

  async extractMemory(inputContext: string) {
    const content = await this.llm.complete(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: extractMemoryPrompt + inputContext }
      ],
      { json: true, temperature: 0.1 }
    );
    return parseJson(content);
  }

  async analyze(resumeMarkdown: string, memory: Memory): Promise<Analysis> {
    const content = await this.llm.complete(
      [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `${analyzePrompt}\n\n已保存用户信息：\n${formatMemory(memory)}\n\n用户简历：\n${resumeMarkdown}`
        }
      ],
      { json: true, temperature: 0.2 }
    );
    return parseJson(content) as Analysis;
  }

  async generate(resumeMarkdown: string, memory: Memory, notes: string[], language: Language | string) {
    return this.llm.complete(
      [
        { role: "system", content: systemPrompt },
        {
          role: "user",
          content: `${optimizePrompt}\n\n目标输出语言：${language}\n\n已保存用户信息：\n${formatMemory(memory)}\n\n当前补充信息：\n${notes.map((note) => `- ${note}`).join("\n") || "无"}\n\n原始简历：\n${resumeMarkdown}`
        }
      ],
      { temperature: 0.28 }
    );
  }

  async review(markdown: string): Promise<Review> {
    const content = await this.llm.complete(
      [
        { role: "system", content: systemPrompt },
        { role: "user", content: `${reviewPrompt}\n\n优化后的简历：\n${markdown}` }
      ],
      { json: true, temperature: 0.15 }
    );
    return parseJson(content) as Review;
  }
}

function formatMemory(memory: Memory) {
  return JSON.stringify(
    {
      profile: memory.profile,
      verifiedFacts: memory.facts.facts.filter((fact) => fact.verified)
    },
    null,
    2
  );
}

function parseJson(content: string) {
  const trimmed = content.trim().replace(/^```json\s*/i, "").replace(/^```\s*/i, "").replace(/```$/i, "").trim();
  return JSON.parse(trimmed);
}
