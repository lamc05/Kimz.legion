import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import {
  AI_MODEL,
  aiStatus,
  chat,
  continuePrompts,
  privacyScan,
  suggestNote,
  suggestTags,
  SYSTEM_SCRIBE,
  type ChatMsg,
  type Finding,
} from "@/lib/ai";

export const dynamic = "force-dynamic";

type Action = "guard" | "tags" | "note" | "continue" | "talk";

const ACTION_LABEL: Record<Action, string> = {
  guard: "privacy guard",
  tags: "suggest tags",
  note: "suggest a content note",
  continue: "help me continue",
  talk: "talk it through",
};

/** Which model (if any) is wired up. Contains no secret — only the name. */
export async function GET() {
  return NextResponse.json(aiStatus());
}

/**
 * The Scribe — a private writing desk that never touches the wall.
 * Every action runs locally; Inkling 2 Mini is used when a key is present,
 * and the response always reports which mode produced it.
 */
export async function POST(req: Request) {
  const user = await getCurrentUser(req);
  if (!user) return NextResponse.json({ error: "Not signed in." }, { status: 401 });

  const body = await req.json().catch(() => null);
  const action = String(body?.action ?? "") as Action;
  const text = String(body?.body ?? "").slice(0, 6000);
  const history: { role: "assistant" | "user"; content: string }[] = Array.isArray(body?.history)
    ? body.history.slice(-6).map((m: { role?: string; content?: string }) => ({
        role: (m.role === "assistant" ? "assistant" : "user") as "assistant" | "user",
        content: String(m.content ?? "").slice(0, 1200),
      }))
    : [];

  if (!ACTION_LABEL[action])
    return NextResponse.json({ error: "Unknown action." }, { status: 400 });
  if (!text.trim() && action !== "talk")
    return NextResponse.json({ error: "Write something first." }, { status: 400 });

  const status = aiStatus();

  // ── always-on local layer ────────────────────────────────────────────────
  const findings: Finding[] = privacyScan(text);
  const localTags = suggestTags(text);
  const localNote = suggestNote(text);

  if (action === "guard") {
    return NextResponse.json({
      ...status,
      mode: "local" as const,
      action,
      label: ACTION_LABEL[action],
      findings,
      note: findings.length
        ? `${findings.length} thing${findings.length === 1 ? "" : "s"} that could point at a real person.`
        : "Nothing in this draft looks like it could find a real person.",
    });
  }

  if (action === "tags") {
    let tags = localTags;
    let mode: "model" | "local" = "local";
    if (status.configured) {
      const raw = await chat(
        [
          {
            role: "system",
            content:
              "You tag anonymous hardship stories. Reply with ONLY a JSON object {\"tags\": [\"...\"]} using at most 5 tags from: grief, money, sobriety, caregiving, burnout, work, family, immigration, shame, identity, relapse, divorce, first-gen, mental-health, home, marriage. No other keys.",
          },
          { role: "user", content: text.slice(0, 2500) },
        ],
        { maxTokens: 120, temperature: 0.2, json: true },
      );
      const parsed = raw ? (JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] ?? "{}") as { tags?: string[] }) : null;
      if (parsed?.tags?.length) {
        tags = [...new Set(parsed.tags.map((t) => String(t).toLowerCase().trim()))]
          .filter(Boolean)
          .slice(0, 5);
        mode = "model";
      }
    }
    return NextResponse.json({ ...status, mode, action, label: ACTION_LABEL[action], tags });
  }

  if (action === "note") {
    let label = localNote;
    let mode: "model" | "local" = "local";
    if (status.configured) {
      const raw = await chat(
        [
          {
            role: "system",
            content:
              'Suggest ONE short content note (max 5 words) for a story that may be hard to read, or "none". Reply with ONLY JSON {"note":"..."} — the note in lowercase, or "none" if a note would be unnecessary.',
          },
          { role: "user", content: text.slice(0, 2500) },
        ],
        { maxTokens: 60, temperature: 0.2, json: true },
      );
      const parsed = raw
        ? (JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] ?? "{}") as { note?: string })
        : null;
      if (parsed?.note && parsed.note.toLowerCase() !== "none") {
        label = String(parsed.note).toLowerCase().trim().slice(0, 60);
        mode = "model";
      }
    }
    return NextResponse.json({ ...status, mode, action, label: ACTION_LABEL[action], note: label });
  }

  if (action === "continue") {
    let prompts = continuePrompts(text);
    let mode: "model" | "local" = "local";
    if (status.configured) {
      const raw = await chat(
        [
          {
            role: "system",
            content:
              "You help someone keep writing about a hard thing. Give exactly three short, plain, concrete questions they could answer next. Reply with ONLY JSON {\"prompts\": [\"...\",\"...\",\"...\"]}. No preamble, no advice.",
          },
          { role: "user", content: text.slice(0, 2500) },
        ],
        { maxTokens: 220, temperature: 0.7, json: true },
      );
      const parsed = raw
        ? (JSON.parse(raw.match(/\{[\s\S]*\}/)?.[0] ?? "{}") as { prompts?: string[] })
        : null;
      if (parsed?.prompts?.length) {
        prompts = parsed.prompts.map((p) => String(p).trim()).filter(Boolean).slice(0, 3);
        mode = "model";
      }
    }
    return NextResponse.json({ ...status, mode, action, label: ACTION_LABEL[action], prompts });
  }

  // ── talk: a private conversation, never posted ───────────────────────────
  const messages: ChatMsg[] = [
    { role: "system", content: SYSTEM_SCRIBE },
    ...history.map((m) => ({ role: m.role, content: m.content })),
    { role: "user", content: text.slice(0, 3000) },
  ];

  let reply: string | null = null;
  let mode: "model" | "local" = "local";

  if (status.configured) {
    reply = await chat(messages, { maxTokens: 500, temperature: 0.7 });
    if (reply) mode = "model";
  }

  if (!reply) {
    const prompts = continuePrompts(text);
    reply = findings.length
      ? `I read that. Before you pin anything up: ${findings
          .map((f) => `you have a ${f.label} in there`)
          .join(", ")}. Take those out — the wall does not need them. Then tell me: ${prompts[0].toLowerCase()}`
      : `That reads like something you have been carrying for a while. I am not a person on this wall, so I will not pretend I have stood where you have. I can help you find the words, or you can keep going. What is the part you keep editing out? ${prompts[1] ?? ""}`.trim();
  }

  return NextResponse.json({
    ...status,
    mode,
    action,
    label: ACTION_LABEL[action],
    reply,
    crisis:
      /\b(suicid|kill myself|end it all|want to die|not worth living)\b/i.test(text),
    model: mode === "model" ? AI_MODEL : null,
  });
}
