import { loadEnv } from "../store/env.js";

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  content: string;
};

export class BigModelClient {
  private apiKey: string;
  private model: string;
  private baseUrl: string;
  private temperature: number;
  private timeoutMs: number;

  constructor() {
    const env = loadEnv();
    this.apiKey = env.BIGMODEL_API_KEY || env.ZHIPUAI_API_KEY || "";
    this.model = env.BIGMODEL_MODEL || "glm-4.5";
    this.baseUrl = (env.BIGMODEL_BASE_URL || "https://open.bigmodel.cn/api/paas/v4").replace(/\/$/, "");
    this.temperature = Number(env.BIGMODEL_TEMPERATURE || "0.35");
    this.timeoutMs = Number(env.BIGMODEL_TIMEOUT_SECONDS || "90") * 1000;

    if (!this.apiKey) {
      throw new Error("Missing BIGMODEL_API_KEY. Add it to .env.");
    }
  }

  async complete(messages: ChatMessage[], options: { json?: boolean; temperature?: number } = {}): Promise<string> {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await fetch(`${this.baseUrl}/chat/completions`, {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${this.apiKey}`,
          "Content-Type": "application/json",
          Accept: "application/json"
        },
        body: JSON.stringify({
          model: this.model,
          messages,
          temperature: options.temperature ?? this.temperature,
          ...(options.json ? { response_format: { type: "json_object" } } : {})
        })
      });

      const text = await response.text();
      if (!response.ok) {
        throw new Error(`BigModel HTTP ${response.status}: ${text}`);
      }

      const data = JSON.parse(text);
      const content = data?.choices?.[0]?.message?.content;
      if (typeof content !== "string") {
        throw new Error(`Unexpected BigModel response: ${text}`);
      }
      return content;
    } finally {
      clearTimeout(timeout);
    }
  }
}
