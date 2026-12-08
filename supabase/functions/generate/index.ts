// Supabase Edge Function "generate": photos of today's lesson → a review set for one kid.
// The parent's app uploads the photos to the private "lessons" bucket, then calls this function with
// { kid_id, subject, date, note, paths }. It reads the photos, asks Claude for questions, saves the set.
// Secrets: ANTHROPIC_API_KEY (set with `supabase secrets set`). SUPABASE_URL / SUPABASE_ANON_KEY are provided.

import Anthropic from "npm:@anthropic-ai/sdk";
import { createClient } from "npm:@supabase/supabase-js@2";
import { encodeBase64 } from "jsr:@std/encoding/base64";

const DAILY_LIMIT = 20;          // sets per family per day (cost guard)
const MAX_FILES = 6;
const SUBJECTS = ["math", "arabic", "english"] as const;
const SUBJECT_NAME: Record<string, string> = { math: "الرياضيات", arabic: "اللغة العربية", english: "English" };

const cors = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, "Content-Type": "application/json" } });

// One flat question shape keeps the JSON schema simple; unused fields are left empty and dropped later.
const SCHEMA = {
  type: "object",
  additionalProperties: false,
  required: ["usable", "title", "questions"],
  properties: {
    usable: { type: "boolean", description: "false if the pages are not school lesson or activity material" },
    title: { type: "string", description: "short lesson title in the subject's language" },
    questions: {
      type: "array",
      items: {
        type: "object",
        additionalProperties: false,
        required: ["type", "question", "pic", "options", "answer_index", "answer_bool", "answers", "items", "why", "equation"],
        properties: {
          type: { type: "string", enum: ["mc", "tf", "fill", "order"] },
          question: { type: "string" },
          pic: { type: "string", description: "optional emoji or short text shown big under the question, else empty" },
          options: { type: "array", items: { type: "string" }, description: "mc only: 2-4 options" },
          answer_index: { type: "integer", description: "mc only: index of the right option, else -1" },
          answer_bool: { type: "boolean", description: "tf only: true if the statement is right" },
          answers: { type: "array", items: { type: "string" }, description: "fill only: every accepted spelling of the answer" },
          items: { type: "array", items: { type: "string" }, description: "order only: words or steps in the correct order" },
          why: { type: "string", description: "one short, kind sentence explaining the answer" },
          equation: { type: "boolean", description: "true when the question text is a left-to-right equation like 7 + 5 = ?" },
        },
      },
    },
  },
};

function systemPrompt(grade: number, subject: string, name: string) {
  const young = grade <= 2;
  const lang = subject === "english" ? "English (simple, at the child's level)" : "Modern Standard Arabic, easy words";
  return `You write daily review questions for a child in Oman who follows the Omani Ministry of Education curriculum.
Child: ${name}, grade ${grade}. Subject: ${SUBJECT_NAME[subject]}.
Usually the parent photographed today's lesson pages or activity sheet. Write NEW practice questions that review exactly the skills on these pages, using similar but different examples. Do not copy the book's exercises word for word.

Rules:
- ${young ? "6 to 8 questions. Very short questions, mostly multiple choice and true/false, use emoji in \"pic\" for counting and pictures." : "9 to 11 questions. Mix the four types, include at least two word problems or sentence questions where the lesson allows."}
- Language of questions, options and explanations: ${lang}.${subject === "math" ? " Write numbers with Western digits (0-9)." : ""}
- Start easy and get a little harder. Every question must have exactly one right answer.
- "why" is one short encouraging sentence a child understands.
- For "fill", list every reasonable spelling in "answers" (with and without hamza or taa marbuta for Arabic).
- For "order", give 3 to 6 items in the correct order (words of a sentence, numbers smallest to largest, or steps).
- If the pages are not school material, set usable to false and return no questions.`;
}

type Raw = {
  type: string; question: string; pic: string; options: string[]; answer_index: number;
  answer_bool: boolean; answers: string[]; items: string[]; why: string; equation: boolean;
};

// Convert to the app's question format and drop anything malformed.
function toAppQuestion(r: Raw) {
  const base: Record<string, unknown> = { q: String(r.question || "").trim(), why: String(r.why || "").trim() };
  if (!base.q) return null;
  if (r.pic && r.pic.trim()) base.pic = r.pic.trim();
  if (r.equation) base.ltr = true;
  const clean = (a: string[]) => (Array.isArray(a) ? a.map((x) => String(x).trim()).filter(Boolean) : []);
  if (r.type === "mc") {
    const options = clean(r.options);
    if (options.length < 2 || options.length > 4 || !(r.answer_index >= 0 && r.answer_index < options.length)) return null;
    if (new Set(options).size !== options.length) return null;
    return { t: "mc", ...base, options, a: r.answer_index };
  }
  if (r.type === "tf") return { t: "tf", ...base, a: !!r.answer_bool };
  if (r.type === "fill") {
    const a = clean(r.answers);
    return a.length ? { t: "fill", ...base, a } : null;
  }
  if (r.type === "order") {
    const items = clean(r.items);
    return items.length >= 2 && items.length <= 8 && new Set(items).size === items.length ? { t: "order", ...base, items } : null;
  }
  return null;
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  if (req.method !== "POST") return reply(405, { error: "method" });

  const auth = req.headers.get("Authorization") || "";
  const anon = Deno.env.get("SUPABASE_ANON_KEY") || Deno.env.get("SUPABASE_PUBLISHABLE_KEY")!;
  const sb = createClient(Deno.env.get("SUPABASE_URL")!, anon, {
    global: { headers: { Authorization: auth } },
  });
  const { data: { user } } = await sb.auth.getUser();
  if (!user) return reply(401, { error: "login" });

  let body: { kid_id?: string; subject?: string; date?: string; note?: string; paths?: string[]; mode?: string };
  try { body = await req.json(); } catch { return reply(400, { error: "bad json" }); }
  const { kid_id, subject, date } = body;
  const note = String(body.note || "").slice(0, 500);
  const paths = Array.isArray(body.paths) ? body.paths.slice(0, MAX_FILES) : [];
  const suggest = body.mode === "suggest";
  if (!kid_id || !SUBJECTS.includes(subject as typeof SUBJECTS[number]) || (!suggest && !paths.length)) return reply(400, { error: "missing" });
  if (date && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return reply(400, { error: "date" });
  if (paths.some((p) => !p.startsWith(user.id + "/"))) return reply(403, { error: "path" });

  // RLS makes this return nothing unless the kid belongs to this family
  const { data: kid } = await sb.from("kids").select("id,name,grade").eq("id", kid_id).maybeSingle();
  if (!kid) return reply(404, { error: "kid" });

  const since = new Date(); since.setUTCHours(0, 0, 0, 0);
  const { count } = await sb.from("sets").select("id", { count: "exact", head: true })
    .in("source", ["upload", "suggest"]).gte("created_at", since.toISOString());
  if ((count ?? 0) >= DAILY_LIMIT) return reply(429, { error: "limit", limit: DAILY_LIMIT });

  // suggested lessons: one per kid and subject per day (a kid can ask from their own page)
  let recent: string[] = [];
  if (suggest) {
    const { data: today } = await sb.from("sets").select("*").eq("kid_id", kid_id).eq("subject", subject)
      .eq("source", "suggest").gte("created_at", since.toISOString()).limit(1);
    if (today && today.length) return reply(200, { set: today[0], reused: true });
    const { data: past } = await sb.from("sets").select("title").eq("kid_id", kid_id).eq("subject", subject)
      .order("created_at", { ascending: false }).limit(15);
    recent = (past || []).map((r) => String(r.title || "")).filter(Boolean);
  }

  const content: Anthropic.Beta.BetaContentBlockParam[] = [];
  for (const p of paths) {
    const { data: blob, error } = await sb.storage.from("lessons").download(p);
    if (error || !blob) return reply(400, { error: "file", path: p });
    const data = encodeBase64(new Uint8Array(await blob.arrayBuffer()));
    const type = blob.type || (p.endsWith(".pdf") ? "application/pdf" : "image/jpeg");
    if (type === "application/pdf") {
      content.push({ type: "document", source: { type: "base64", media_type: "application/pdf", data } });
    } else if (["image/jpeg", "image/png", "image/webp", "image/gif"].includes(type)) {
      content.push({ type: "image", source: { type: "base64", media_type: type as "image/jpeg", data } });
    } else return reply(400, { error: "type", path: p });
  }
  if (suggest) {
    const month = new Date().toLocaleString("en", { month: "long", timeZone: "Asia/Muscat" });
    content.push({
      type: "text",
      text: `There are no photos today: choose the lesson yourself.
Pick one lesson that a grade ${kid.grade} child following the Omani Ministry of Education curriculum typically studies in ${SUBJECT_NAME[subject]} around ${month}.
${recent.length ? `Do not repeat these recent lessons: ${recent.join(" | ")}.` : ""}
${note ? `The parent asked for this topic: ${note}` : "If unsure, choose a core skill for this grade that needs regular practice."}
Write the review questions for that lesson. Set usable to true.`,
    });
  } else {
    content.push({
      type: "text",
      text: note ? `Note from the parent: ${note}` : "Write the review questions for these pages.",
    });
  }

  const client = new Anthropic(); // reads ANTHROPIC_API_KEY
  let msg;
  try {
    msg = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 16000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: { effort: "medium", format: { type: "json_schema", schema: SCHEMA } },
      system: systemPrompt(kid.grade, subject!, kid.name),
      messages: [{ role: "user", content }],
    });
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) return reply(503, { error: "busy" });
    if (e instanceof Anthropic.APIError) return reply(502, { error: "ai", status: e.status });
    throw e;
  }
  if (msg.stop_reason === "refusal") return reply(422, { error: "refused" });
  if (msg.stop_reason === "max_tokens") return reply(502, { error: "too long" });

  const text = msg.content.flatMap((b) => (b.type === "text" ? [b.text] : [])).join("");
  let out: { usable: boolean; title: string; questions: Raw[] };
  try { out = JSON.parse(text); } catch { return reply(502, { error: "parse" }); }
  if (!out.usable) return reply(422, { error: "not lesson" });
  const questions = (out.questions || []).map(toAppQuestion).filter(Boolean);
  if (questions.length < 3) return reply(502, { error: "few questions" });

  const { data: set, error } = await sb.from("sets").insert({
    kid_id, subject, date: date || undefined, title: String(out.title || "").slice(0, 80), questions, source: suggest ? "suggest" : "upload",
  }).select().single();
  if (error) return reply(500, { error: "save" });

  return reply(200, { set, usage: msg.usage });
});
