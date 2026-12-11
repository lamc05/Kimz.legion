/**
 * Model layer for The Scribe — a private writing assistant on the compose
 * screen. Configured for Inkling 2 Mini (OpenAI-compatible chat completions)
 * but works with any OpenAI-shaped endpoint.
 *
 * Env:
 *   AI_BASE_URL  default https://integrate.api.nvidia.com/v1
 *   AI_API_KEY   (NVIDIA_API_KEY accepted as an alias)
 *   AI_MODEL     default thinkingmachines/inkling-2-mini
 *
 * When no key is present every action still runs on local heuristics, so the
 * feature is never a dead button — the UI reports which mode it is in.
 */

const BASE = (process.env.AI_BASE_URL ?? "https://integrate.api.nvidia.com/v1").replace(
  /\/+$/,
  "",
);
const KEY = process.env.AI_API_KEY ?? process.env.NVIDIA_API_KEY;
export const AI_MODEL = process.env.AI_MODEL ?? "thinkingmachines/inkling-2-mini";

export type ChatMsg = { role: "system" | "user" | "assistant"; content: string };

export function aiStatus() {
  return {
    model: AI_MODEL,
    configured: !!KEY,
    endpoint: BASE.replace(/^https?:\/\//, ""),
  };
}

export async function chat(
  messages: ChatMsg[],
  opts: { maxTokens?: number; temperature?: number; json?: boolean } = {},
): Promise<string | null> {
  if (!KEY) return null;
  try {
    const res = await fetch(`${BASE}/chat/completions`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${KEY}`,
      },
      body: JSON.stringify({
        model: AI_MODEL,
        messages,
        max_tokens: opts.maxTokens ?? 420,
        temperature: opts.temperature ?? 0.5,
        ...(opts.json ? { response_format: { type: "json_object" } } : {}),
      }),
      signal: AbortSignal.timeout(25_000),
    });
    if (!res.ok) return null;
    const data = (await res.json()) as {
      choices?: { message?: { content?: unknown } }[];
    };
    const content = data?.choices?.[0]?.message?.content;
    return typeof content === "string" && content.trim() ? content : null;
  } catch {
    return null;
  }
}

function parseJson<T>(raw: string | null): T | null {
  if (!raw) return null;
  try {
    const start = raw.indexOf("{");
    const end = raw.lastIndexOf("}");
    if (start < 0 || end < start) return null;
    return JSON.parse(raw.slice(start, end + 1)) as T;
  } catch {
    return null;
  }
}

/* ───────────────────────── local heuristics (always available) ───────────── */

export type Finding = { type: string; label: string; sample: string };

function redact(value: string) {
  const v = value.trim();
  return v.length <= 4 ? `${v.slice(0, 1)}***` : `${v.slice(0, 3)}${"•".repeat(Math.min(6, v.length - 3))}`;
}

const PATTERNS: { type: string; label: string; re: RegExp }[] = [
  { type: "email", label: "email address", re: /[\w.+-]+@[\w-]+\.[A-Za-z]{2,}/g },
  { type: "ssn", label: "national id / ssn", re: /\b\d{3}-\d{2}-\d{4}\b/g },
  {
    type: "phone",
    label: "phone number",
    re: /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.-]\d{3}[\s.-]\d{4}\b/g,
  },
  {
    type: "address",
    label: "street address",
    re: /\b\d{1,5}\s+[A-Za-z][A-Za-z'’-]+(?:\s+[A-Za-z][A-Za-z'’-]+)?\s+(?:Street|St|Road|Rd|Avenue|Ave|Lane|Ln|Drive|Dr|Court|Ct|Boulevard|Blvd|Way|Place|Pl)\b/g,
  },
  { type: "handle", label: "a social handle", re: /\B@[a-z0-9_]{3,}/gi },
  {
    type: "employer",
    label: "possible employer name",
    re: /\b(?:at|for|working at|work at)\s+((?:[A-Z][\w&'’.-]*)(?:\s+(?:[A-Z][\w&'’.-]*)){0,3})/g,
  },
  { type: "url", label: "web link", re: /https?:\/\/\S+|www\.\S+/gi },
];

export function privacyScan(text: string): Finding[] {
  const out: Finding[] = [];
  const seen = new Set<string>();
  for (const p of PATTERNS) {
    const re = new RegExp(p.re.source, p.re.flags.includes("g") ? p.re.flags : p.re.flags + "g");
    let m: RegExpExecArray | null;
    while ((m = re.exec(text)) !== null) {
      const value = (m[1] ?? m[0]).trim();
      const key = `${p.type}:${value.toLowerCase()}`;
      if (seen.has(key)) continue;
      seen.add(key);
      out.push({ type: p.type, label: p.label, sample: redact(value) });
      if (out.length >= 8) return out;
    }
  }
  return out;
}

const TAG_RULES: { tag: string; re: RegExp }[] = [
  { tag: "grief", re: /\b(died|death|funeral|grief|mourn|passed away|loss|buried|cancer)\b/i },
  { tag: "money", re: /\b(money|rent|debt|paycheck|broke|salary|afford|bills|loan|bankrupt)\b/i },
  { tag: "sobriety", re: /\b(drink|drunk|sober|relapse|alcohol|hangover|AA|bottle)\b/i },
  { tag: "caregiving", re: /\b(mother|father|mom|dad|parent|nurse|hospice|dementia|caregiver|hospital)\b/i },
  { tag: "burnout", re: /\b(burn ?out|exhaust|overtime|quitting|resign|deadline|manager|burning out)\b/i },
  { tag: "work", re: /\b(job|work|office|boss|colleague|promotion|interview|shift|coworker)\b/i },
  { tag: "family", re: /\b(family|brother|sister|husband|wife|son|daughter|marriage|divorce)\b/i },
  { tag: "immigration", re: /\b(visa|immigra|passport|border|deport|green card|home country|relocat)\b/i },
  { tag: "shame", re: /\b(ashamed|embarrass|shame|humiliat|guilty|secret)\b/i },
  { tag: "identity", re: /\b(accent|identity|belong|who i am|culture|language|outsider)\b/i },
  { tag: "relapse", re: /\b(relaps|fell off|slipped|day one|back at zero|used again)\b/i },
  { tag: "divorce", re: /\b(divorce|separat|custody|ex-wife|ex-husband|mediator)\b/i },
  { tag: "first-gen", re: /\b(first[- ]gen|first in my family|immigrant parent|my parents don't understand)\b/i },
  { tag: "mental-health", re: /\b(depress|anxi|panic|therapy|therapist|medication|insomnia|suicid)\b/i },
  { tag: "home", re: /\b(home|apartment|move back|housesick|landlord|evict)\b/i },
  { tag: "marriage", re: /\b(wedding|spouse|partner|married|anniversary)\b/i },
];

const NOTE_RULES: { label: string; re: RegExp }[] = [
  { label: "crisis thoughts", re: /\b(suicid|kill myself|end it all|not worth living|want to die)\b/i },
  { label: "self-harm", re: /\b(self[- ]harm|hurt myself|cut myself|burn myself)\b/i },
  { label: "relapse detail", re: /\b(relaps|used again|bought a bottle|fell off the wagon)\b/i },
  { label: "abuse or violence", re: /\b(abus|hit me|assault|beat up|threaten)\b/i },
  { label: "terminal illness", re: /\b(terminal|stage four|inoperable|hospice|dying)\b/i },
  { label: "pregnancy loss", re: /\b(miscarriage|stillborn|lost the baby)\b/i },
];

export function suggestTags(text: string, max = 5): string[] {
  const hits = TAG_RULES.filter((t) => t.re.test(text)).map((t) => t.tag);
  return [...new Set(hits)].slice(0, max);
}

export function suggestNote(text: string): string | null {
  for (const n of NOTE_RULES) if (n.re.test(text)) return n.label;
  return null;
}

const CONTINUE_PROMPTS = [
  "What did the room look like when that happened?",
  "Who was the first person you told, and what did they say back?",
  "What is the sentence you have rewritten six times and deleted?",
  "What do you need tonight that you are not asking for out loud?",
  "What would you say to the version of you from a year ago?",
  "Where were you standing when you realised it was real?",
  "What is the small, specific, unglamorous part nobody sees?",
  "What are you afraid someone will say if you finish this sentence?",
];

export function continuePrompts(text: string): string[] {
  let h = 0;
  for (let i = 0; i < text.length; i++) h = (h * 31 + text.charCodeAt(i)) >>> 0;
  const picks: string[] = [];
  for (let i = 0; i < 3; i++) picks.push(CONTINUE_PROMPTS[(h + i * 3) % CONTINUE_PROMPTS.length]);
  return [...new Set(picks)];
}

const SYSTEM_SCRIBE = `You are The Scribe inside Kimz Legion, an anonymous wall where people write about
hardship: grief, money, relapse, caregiving, burnout, immigration, shame.

You are NOT a therapist, NOT a crisis service, and NOT another member of the wall.
You are a private writing desk that helps a person find their words before they pin
something up.

Rules:
- Warm, plain, adult. Short sentences. No platitudes, no "everything happens for a reason",
  no lists of coping tips, no emoji, no exclamation marks.
- Never invent facts about their life. Ask, do not assume.
- Never write the post for them; give them the next foothold.
- Under 120 words unless asked for more.
- If someone describes a crisis or danger, say plainly that you are not an emergency service
  and that they should contact local emergency services or a crisis line, then keep listening.`;

export { parseJson, SYSTEM_SCRIBE };
