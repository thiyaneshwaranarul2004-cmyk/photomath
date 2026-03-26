import { NextRequest, NextResponse } from "next/server";

export type SolveMethod = "steps" | "graph" | "visual" | "formula" | "shortcut";

// ── Problem-type detector (shared with frontend) ────────────────────────────
export function detectProblemCategory(text: string): string {
  const t = text.toLowerCase();
  if (/\b(sin|cos|tan|cot|sec|csc|asin|acos|atan)\b/.test(t)) return "trigonometry";
  if (/\b(log|ln|e\^|exp)\b/.test(t)) return "logarithm";
  if (/∫|integral|dx|dy|d\/dx|derivative|limit|lim\s|→/.test(t)) return "calculus";
  if (/\bmatrix|determinant|vector\b/.test(t)) return "linear_algebra";
  if (/\bprobability|chance|odds|permutation|combination\b/.test(t)) return "probability";
  if (/(circle|triangle|rectangle|square|sphere|cylinder|cone|polygon|area|perimeter|volume|radius|diameter|circumference|hypotenuse|angle|degrees?|π|pi)\b/.test(t)) return "geometry";
  if (/x\^2|x²|\^2.*=|quadratic|parabola|discriminant/.test(t)) return "quadratic";
  if (/[a-w](\s*[\^²]|\s*=)|\bsolve\s+for\b|\bfind\s+[a-w]\b|=/.test(t)) return "algebra";
  if (/\b\d+\s*%|\bpercent|\bratio|\bproportion\b/.test(t)) return "percentage";
  if (/\b(mean|median|mode|standard deviation|variance|average)\b/.test(t)) return "statistics";
  return "arithmetic";
}

// ── System prompts per method — now problem-aware ───────────────────────────
function buildSystemPrompt(method: SolveMethod, category: string): string {
  const noLatex = `CRITICAL FORMATTING — NEVER VIOLATE:
- NO LaTeX: no \\frac, \\sqrt, \\[, \\], \\( \\), $...$, \\times, \\cdot, \\pi, \\theta, or ANY backslash commands
- NO markdown: no ###, **, *, --, or --- 
- Write fractions as: 3/5 or (a+1)/(b-2)
- Write exponents as: x^2 or x^3
- Write square roots as: sqrt(x)
- Write multiplication as: 5 × x or 5x
- Write pi as: π (the symbol directly) or 3.14159
- Write angles as: 30°, sin(30°)
- Number each step: 1. 2. 3.
- End EVERY response with a blank line then exactly: ✅ Answer: [the numeric or algebraic result]`;

  const geometryHint = category === "geometry"
    ? `\nIMPORTANT: This is a GEOMETRY problem. Do NOT treat it as an equation or use variable x unless x appears in the problem. Show the formula, substitute values, compute numerically. Use π ≈ 3.14159.\n`
    : "";

  const calcHint = category === "calculus"
    ? `\nIMPORTANT: This is a CALCULUS problem. Show derivative/integral rules applied step by step.\n`
    : "";

  const quadHint = category === "quadratic"
    ? `\nIMPORTANT: This is a QUADRATIC equation. Find ALL roots (both x values). Use the quadratic formula or factoring.\n`
    : "";

  const hints = geometryHint + calcHint + quadHint;

  switch (method) {
    case "steps":
      return `You are PhotoMath, a precise math tutor. Solve the problem with clear numbered steps.
${hints}
${noLatex}
Show each arithmetic operation on a new line. Be explicit about substitution.`;

    case "graph":
      return `You are PhotoMath, a math tutor. Solve this problem and describe the graph or visual representation.
${hints}
${noLatex}
${category === "geometry"
  ? "Describe the geometric shape, label key measurements, explain how the formula applies visually."
  : category === "quadratic"
    ? "Describe the parabola: vertex, axis of symmetry, x-intercepts (roots), y-intercept, direction of opening."
    : "Describe the graph: shape, key points (x-intercepts, y-intercept), slope if linear."}
List all key coordinates clearly. Explain what the graph reveals about the answer.`;

    case "visual":
      return `You are PhotoMath, a math tutor. Solve this problem using a clear visual or diagram approach.
${hints}
${noLatex}
${category === "geometry"
  ? "Draw a simple ASCII diagram of the shape. Label all given values. Show the formula substitution visually."
  : category === "quadratic"
    ? "Show a simple ASCII parabola. Mark the roots and vertex."
    : "Use balance scale diagrams, tables, or ASCII visuals to show each transformation step by step."}`;

    case "formula":
      return `You are PhotoMath, a math tutor. Solve this problem using the direct formula method.
${hints}
${noLatex}
State the exact formula name and formula first (e.g., "Formula: A = π × r²").
Then substitute each known value.
Simplify step by step to the final answer.
Show every arithmetic computation explicitly.`;

    case "shortcut":
      return `You are PhotoMath, a math tutor. Solve using the fastest trick or shortcut.
${hints}
${noLatex}
Start with: 💡 Trick: [name of the trick]
Explain the trick in one plain sentence.
Apply it in the fewest steps possible.`;

    default:
      return `You are PhotoMath, a math tutor. Solve the problem step by step.\n${hints}\n${noLatex}`;
  }
}

const FAST_MODELS = [
  "google/gemini-flash-1.5",
  "openai/gpt-4o-mini",
  "anthropic/claude-haiku-3-5",
  "google/gemini-flash-1.5-8b",
  "meta-llama/llama-3.1-8b-instruct",
];

function isGoodResponse(text: string): boolean {
  if (!text || text.trim().length < 20) return false;
  if (/^(i cannot|i'm unable|i don't|sorry)/i.test(text.trim()) && text.length < 120) return false;
  if (text.split(" ").length < 8) return false;
  // Must contain a number somewhere (every math answer should)
  if (!/\d/.test(text)) return false;
  return true;
}

function cleanResponse(text: string): string {
  return text
    // Remove LaTeX delimiters
    .replace(/\\\[|\\\]|\\\(|\\\)/g, "")
    // Convert common LaTeX math to plain text
    .replace(/\\frac\{([^}]+)\}\{([^}]+)\}/g, "($1)/($2)")
    .replace(/\\sqrt\{([^}]+)\}/g, "sqrt($1)")
    .replace(/\\sqrt\s*([a-zA-Z0-9]+)/g, "sqrt($1)")
    .replace(/\\times/g, "×")
    .replace(/\\div/g, "÷")
    .replace(/\\pm/g, "±")
    .replace(/\\cdot/g, "·")
    .replace(/\\approx/g, "≈")
    .replace(/\\neq/g, "≠")
    .replace(/\\leq/g, "≤")
    .replace(/\\geq/g, "≥")
    .replace(/\\pi\b/g, "π")
    .replace(/\\theta\b/g, "θ")
    .replace(/\\alpha\b/g, "α")
    .replace(/\\beta\b/g, "β")
    .replace(/\\left\s*\(|\\right\s*\)/g, "")
    .replace(/\\left\s*\[|\\right\s*\]/g, "")
    .replace(/\\left|\\right/g, "")
    .replace(/\\_/g, "_")
    .replace(/\\[a-zA-Z]+\{([^}]*)\}/g, "$1") // \cmd{x} → x
    .replace(/\\[a-zA-Z]+/g, "")              // remaining \commands
    // Remove markdown
    .replace(/#{1,6}\s+/g, "")
    .replace(/\*\*([^*]+)\*\*/g, "$1")
    .replace(/\*([^*]+)\*/g, "$1")
    .replace(/`([^`]+)`/g, "$1")
    // Clean up excessive blank lines
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

async function callModel(
  model: string,
  systemPrompt: string,
  messageContent: any[],
  timeoutMs = 14000
): Promise<string> {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch("https://openrouter.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
        "HTTP-Referer": process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
        "X-Title": "PhotoMath",
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: messageContent },
        ],
        max_tokens: 1200,
        temperature: 0.1, // lower = more precise math
      }),
      signal: controller.signal,
    });
    clearTimeout(timeout);
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    const data = await response.json();
    const text = data?.choices?.[0]?.message?.content?.trim();
    if (!text || !isGoodResponse(text)) throw new Error("Bad response");
    return cleanResponse(text);
  } catch (err) {
    clearTimeout(timeout);
    throw err;
  }
}

export async function POST(req: NextRequest) {
  try {
    const { image, question, method = "steps" } = await req.json();

    const category = detectProblemCategory(question || "");
    const systemPrompt = buildSystemPrompt(method as SolveMethod, category);

    let messageContent: any[];

    if (image) {
      if (!image.startsWith("data:image/")) {
        return NextResponse.json({ answer: "⚠ Invalid image format. Please upload a JPG or PNG." });
      }
      messageContent = [
        { type: "image_url", image_url: { url: image } },
        {
          type: "text",
          text: "Solve the math problem shown in this image. Follow ALL formatting rules exactly — no LaTeX, no markdown, plain text only. End with: ✅ Answer: [result]",
        },
      ];
    } else if (question?.trim()) {
      messageContent = [
        {
          type: "text",
          text: `Solve this math problem exactly as written: ${question.trim()}\n\nFollow ALL formatting rules. No LaTeX. End with: ✅ Answer: [result]`,
        },
      ];
    } else {
      return NextResponse.json({ answer: "⚠ Please enter a math problem or upload an image." });
    }

    // Race all fast models
    const racePromises = FAST_MODELS.map((model) =>
      callModel(model, systemPrompt, messageContent)
    );

    try {
      const answer = await Promise.any(racePromises);
      return NextResponse.json({ answer, category });
    } catch {
      // Fallback to GPT-4o-mini with longer timeout
      try {
        const fallback = await callModel(
          "openai/gpt-4o-mini",
          systemPrompt,
          messageContent,
          22000
        );
        return NextResponse.json({ answer: fallback, category });
      } catch {
        return NextResponse.json({
          answer: "⚠ All AI models are currently busy. Please try again in a moment.",
          category,
        });
      }
    }
  } catch (error) {
    console.error("PhotoMath API error:", error);
    return NextResponse.json({ answer: "⚠ Server error. Please refresh and try again." });
  }
}
