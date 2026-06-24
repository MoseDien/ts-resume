import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { parse } from "node:url";

export type HandlerContext = {
  params: Record<string, string>;
  body: unknown;
};

export type Handler = (context: HandlerContext) => Promise<unknown> | unknown;

type Route = {
  method: string;
  pattern: RegExp;
  keys: string[];
  handler: Handler;
};

export class ApiServer {
  private routes: Route[] = [];

  get(path: string, handler: Handler) {
    this.add("GET", path, handler);
  }

  post(path: string, handler: Handler) {
    this.add("POST", path, handler);
  }

  listen(port: number) {
    return createServer((request, response) => this.handle(request, response)).listen(port, "127.0.0.1");
  }

  private add(method: string, path: string, handler: Handler) {
    const { pattern, keys } = compilePath(path);
    this.routes.push({ method, pattern, keys, handler });
  }

  private async handle(request: IncomingMessage, response: ServerResponse) {
    try {
      const url = parse(request.url || "/");
      const route = this.routes.find((candidate) => candidate.method === request.method && candidate.pattern.test(url.pathname || ""));
      if (!route) {
        return send(response, 404, { error: "Not found" });
      }
      const match = route.pattern.exec(url.pathname || "");
      const params = Object.fromEntries(route.keys.map((key, index) => [key, decodeURIComponent(match?.[index + 1] || "")]));
      const body = request.method === "POST" ? await readJsonBody(request) : undefined;
      const result = await route.handler({ params, body });
      send(response, 200, result);
    } catch (error) {
      send(response, 500, { error: error instanceof Error ? error.message : String(error) });
    }
  }
}

function compilePath(path: string) {
  const keys: string[] = [];
  const pattern = new RegExp(
    `^${path
      .split("/")
      .map((part) => {
        if (part.startsWith(":")) {
          keys.push(part.slice(1));
          return "([^/]+)";
        }
        return part;
      })
      .join("/")}$`
  );
  return { pattern, keys };
}

async function readJsonBody(request: IncomingMessage) {
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
  }
  const raw = Buffer.concat(chunks).toString("utf8");
  return raw ? JSON.parse(raw) : {};
}

function send(response: ServerResponse, status: number, body: unknown) {
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Access-Control-Allow-Origin", "http://127.0.0.1:5173");
  response.end(JSON.stringify(body));
}
