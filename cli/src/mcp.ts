/**
 * The same commands for an AI that works through the Model Context Protocol: `app-store-screenshots mcp`, JSON-RPC lines on
 * stdin and stdout. What it adds to a shell is sight: the previews come back as pictures, so the AI judges what it made.
 */
import { createInterface } from "node:readline";
import { readFileSync } from "node:fs";

export interface Answer { text: string; pictures?: Buffer[]; failed?: boolean }
export interface Tool { name: string; title: string; description: string; readOnly?: boolean; input: Record<string, unknown>; required: string[]; run(args: Record<string, unknown>): Promise<Answer> }

const VERSIONS = ["2025-11-25", "2025-06-18", "2025-03-26", "2024-11-05"];

export async function serve(tools: Tool[], about: { version: string; instructions: string }) {
  const send = (message: Record<string, unknown>) => process.stdout.write(`${JSON.stringify({ jsonrpc: "2.0", ...message })}\n`);
  const answer = async (method: string, params: Record<string, unknown>): Promise<Record<string, unknown> | null> => {
    if (method === "initialize") { const asked = String(params.protocolVersion ?? ""); return { protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0], capabilities: { tools: {} }, serverInfo: { name: "app-store-screenshots", title: "App Store screenshots", version: about.version }, instructions: about.instructions }; }
    if (method === "ping") return {};
    if (method === "tools/list") return { tools: tools.map((t) => ({ name: t.name, title: t.title, description: t.description, inputSchema: { type: "object", properties: t.input, required: t.required }, annotations: { title: t.title, readOnlyHint: Boolean(t.readOnly), destructiveHint: false, openWorldHint: t.name === "buy" || t.name === "unlock" } })) };
    if (method === "tools/call") {
      const tool = tools.find((t) => t.name === params.name);
      if (!tool) return { isError: true, content: [{ type: "text", text: `There is no tool ${String(params.name)}.` }] };
      const { text, pictures, failed } = await tool.run((params.arguments ?? {}) as Record<string, unknown>).catch((error: unknown) => ({ text: error instanceof Error ? error.message : String(error), pictures: undefined, failed: true }));
      return { isError: Boolean(failed), content: [{ type: "text", text }, ...(pictures ?? []).map((p) => ({ type: "image", data: p.toString("base64"), mimeType: "image/jpeg" }))] };
    }
    return null;
  };
  // One at a time: a tool works in its project's folder, and only one folder can be the current one.
  let turn: Promise<void> = Promise.resolve();
  const lines = createInterface({ input: process.stdin });
  lines.on("line", (line) => {
    if (!line.trim()) return;
    let message: { id?: string | number; method?: string; params?: Record<string, unknown> };
    try { message = JSON.parse(line) as typeof message; } catch { send({ id: null, error: { code: -32700, message: "Not JSON" } }); return; }
    if (message.id === undefined || !message.method) return;
    const { id, method, params = {} } = message;
    turn = turn.then(async () => { const result = await answer(method, params); send(result ? { id, result } : { id, error: { code: -32601, message: `Unknown method ${method}` } }); });
  });
  await new Promise<void>((done) => lines.on("close", () => void turn.then(done)));
}

/** The part of the skill an AI needs in the chat: how the project file is written and what makes a good headline. */
export function guideFrom(skill: string): string {
  const text = readFileSync(skill, "utf8").replace(/^---[\s\S]*?---\s*/, ""), from = text.indexOf("```json"), to = text.indexOf("## 5.");
  return text.slice(from, to).replace(/```sh[\s\S]*?```\s*/g, "").trim();
}
