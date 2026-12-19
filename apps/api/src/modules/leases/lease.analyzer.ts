import { env } from "../../config/env";
import { logger } from "../../utils/logger";
import {
  leaseAnalysisOutputSchema,
  type LeaseAnalysisOutput,
  type LeaseRedFlag,
} from "./lease.schema";

export interface LeaseAnalysisResult {
  analysis: LeaseAnalysisOutput;
  engine: "gemini" | "deterministic";
}

interface HeuristicRule {
  pattern: RegExp;
  clauseTitle: string;
  severity: LeaseRedFlag["severity"];
  explanation: string;
  negotiationTip: string;
}

const RED_FLAG_RULES: HeuristicRule[] = [
  {
    pattern: /non[- ]?refundable.{0,40}deposit|forfeit.{0,50}deposit/i,
    clauseTitle: "Deposit Forfeiture / Non-Refundable Clause",
    severity: "HIGH",
    explanation:
      "The lease allows the landlord to withhold or forfeit the entire security deposit, exposing tenants to heavy financial loss.",
    negotiationTip:
      "Request that deductions be strictly itemized against documented unpaid rent or verified damage beyond normal wear and tear.",
  },
  {
    pattern: /(?:deposit|security).{0,40}(?:6|7|8|9|10|11|12)\s*months?/i,
    clauseTitle: "Excessive Security Deposit",
    severity: "HIGH",
    explanation:
      "A security deposit of 6 or more months locks up disproportionate tenant capital compared to standard 2–3 month norms.",
    negotiationTip:
      "Negotiate the deposit down to 2–3 months of rent and specify a refund timeline of 15–30 days after handover.",
  },
  {
    pattern: /(?:increase|escalation|hike).{0,35}(?:1[1-9]|[2-9]\d)\s*%/i,
    clauseTitle: "Steep Annual Rent Escalation",
    severity: "HIGH",
    explanation:
      "An annual rent increase above 10% is well above standard residential inflation adjustments.",
    negotiationTip:
      "Propose capping annual rent escalation at 5% to 7% upon mutual renewal.",
  },
  {
    pattern: /lock[- ]?in.{0,35}(?:1[1-9]|2\d)\s*months?/i,
    clauseTitle: "Long Lock-In Period",
    severity: "HIGH",
    explanation:
      "A lock-in period of 11 months or longer penalizes you heavily if job or academic plans change unexpectedly.",
    negotiationTip:
      "Ask to cap the lock-in period at 3–6 months or allow penalty-free exit with 60 days' notice.",
  },
  {
    pattern: /terminat\w*.{0,40}(?:without notice|immediate|sole discretion|(?:7|10|15)\s*days?)/i,
    clauseTitle: "One-Sided / Short Termination Notice",
    severity: "HIGH",
    explanation:
      "Allows abrupt eviction without adequate time to arrange alternative housing.",
    negotiationTip:
      "Require mutual written notice of at least 30 days (1 month) from both landlord and tenant.",
  },
  {
    pattern: /enter.{0,40}(?:without prior notice|any time|unannounced)/i,
    clauseTitle: "Unrestricted Landlord Entry",
    severity: "MEDIUM",
    explanation:
      "Grants entry without advance warning, infringing on tenants' right to quiet enjoyment and privacy.",
    negotiationTip:
      "Add a requirement for at least 24 hours' prior written notice except during genuine emergencies.",
  },
  {
    pattern: /tenant.{0,50}(?:structural repairs?|major repairs?|all repairs?)/i,
    clauseTitle: "Tenant Liable for Major / Structural Repairs",
    severity: "MEDIUM",
    explanation:
      "Shifts expensive plumbing, electrical, or structural maintenance costs from the owner onto the tenant.",
    negotiationTip:
      "Limit tenant responsibility to minor wear-and-tear consumables; keep structural and major appliance repairs with the landlord.",
  },
  {
    pattern: /(?:mandatory|automatic).{0,35}(?:painting|cleaning)\s*(?:charge|deduction|fee)/i,
    clauseTitle: "Automatic Painting / Move-Out Deduction",
    severity: "LOW",
    explanation:
      "Automatically deducts painting or cleaning charges from the deposit regardless of how cleanly the flat is returned.",
    negotiationTip:
      "Replace flat deductions with a joint move-in/move-out inspection checklist.",
  },
];

function extractSnippet(text: string, match: RegExpExecArray): string {
  const start = Math.max(0, match.index - 40);
  const end = Math.min(text.length, match.index + match[0].length + 80);
  return text.slice(start, end).replace(/\s+/g, " ").trim().slice(0, 480);
}

function matchFirst(text: string, regex: RegExp): string | null {
  const m = regex.exec(text);
  const value = m?.[1] ?? m?.[0];
  return value ? value.replace(/\s+/g, " ").trim().slice(0, 120) : null;
}

export function analyzeLeaseDeterministic(
  leaseText: string
): LeaseAnalysisOutput {
  const redFlags: LeaseRedFlag[] = [];

  for (const rule of RED_FLAG_RULES) {
    const match = rule.pattern.exec(leaseText);
    if (match) {
      redFlags.push({
        clauseTitle: rule.clauseTitle,
        severity: rule.severity,
        excerpt: extractSnippet(leaseText, match),
        explanation: rule.explanation,
        negotiationTip: rule.negotiationTip,
      });
    }
  }

  const positives: string[] = [];
  if (/(?:30\s*days?|1\s*month|one\s*month).{0,30}notice/i.test(leaseText)) {
    positives.push("Includes a reasonable 30-day / 1-month notice period.");
  }
  if (/refund.{0,40}(?:15|30)\s*days?/i.test(leaseText)) {
    positives.push("Specifies a clear timeline for returning the security deposit.");
  }
  if (/landlord.{0,40}structural/i.test(leaseText)) {
    positives.push("Landlord retains responsibility for structural maintenance.");
  }
  if (positives.length === 0 && redFlags.length === 0) {
    positives.push("No high-risk red flags detected in the provided clauses.");
  }

  const keyTerms = {
    monthlyRent: matchFirst(
      leaseText,
      /(?:monthly\s*rent|rent\s*(?:of|is|:))[^\n.;]{0,40}/i
    ),
    securityDeposit: matchFirst(
      leaseText,
      /(?:security\s*deposit|deposit\s*(?:of|is|:))[^\n.;]{0,45}/i
    ),
    lockInPeriod: matchFirst(
      leaseText,
      /lock[- ]?in(?:\s*period)?[^\n.;]{0,40}/i
    ),
    noticePeriod: matchFirst(
      leaseText,
      /notice(?:\s*period)?[^\n.;]{0,40}/i
    ),
    annualEscalation: matchFirst(
      leaseText,
      /(?:escalation|rent\s*increase|hike)[^\n.;]{0,40}/i
    ),
    maintenanceResponsibility: matchFirst(
      leaseText,
      /(?:maintenance|repairs?)[^\n.;]{0,55}/i
    ),
  };

  const severityPoints: Record<LeaseRedFlag["severity"], number> = {
    HIGH: 28,
    MEDIUM: 15,
    LOW: 7,
  };

  const rawScore = redFlags.reduce(
    (sum, flag) => sum + severityPoints[flag.severity],
    0
  );
  const riskScore = Math.max(0, Math.min(100, rawScore));
  const riskLevel =
    riskScore >= 60 ? "HIGH" : riskScore >= 25 ? "MODERATE" : "LOW";

  const summary =
    redFlags.length === 0
      ? "The reviewed lease text appears balanced with no major red-flag clauses detected."
      : `Detected ${redFlags.length} potential risk clause(s) (${
          redFlags.filter((f) => f.severity === "HIGH").length
        } high severity). Review the flagged terms and negotiation tips before signing.`;

  return leaseAnalysisOutputSchema.parse({
    riskScore,
    riskLevel,
    summary,
    keyTerms,
    redFlags,
    positives,
  });
}

async function analyzeWithGemini(
  leaseText: string
): Promise<LeaseAnalysisOutput | null> {
  if (!env.GEMINI_API_KEY) return null;

  const prompt = [
    "You are an expert residential tenant lease reviewer.",
    "Analyze the rental agreement below and return ONLY valid JSON matching this exact shape:",
    '{ "riskScore": 0-100 integer, "riskLevel": "LOW"|"MODERATE"|"HIGH", "summary": string,',
    '  "keyTerms": { "monthlyRent": string|null, "securityDeposit": string|null, "lockInPeriod": string|null, "noticePeriod": string|null, "annualEscalation": string|null, "maintenanceResponsibility": string|null },',
    '  "redFlags": [{ "clauseTitle": string, "severity": "HIGH"|"MEDIUM"|"LOW", "excerpt": string, "explanation": string, "negotiationTip": string }],',
    '  "positives": [string] }',
    "Do not invent facts not present in the lease. Lease text:",
    leaseText,
  ].join("\n");

  try {
    const baseUrl = "https://generativelanguage.googleapis.com/v1beta/models";
    const url = `${baseUrl}/${encodeURIComponent(
      env.GEMINI_MODEL
    )}:generateContent?key=${encodeURIComponent(env.GEMINI_API_KEY)}`;

    const response = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        contents: [{ role: "user", parts: [{ text: prompt }] }],
        generationConfig: {
          responseMimeType: "application/json",
          temperature: 0.2,
        },
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) {
      logger.warn(
        { status: response.status },
        "Gemini API returned non-OK status; falling back to deterministic analyzer"
      );
      return null;
    }

    const data = (await response.json()) as {
      candidates?: Array<{
        content?: { parts?: Array<{ text?: string }> };
      }>;
    };

    const rawText = data.candidates?.[0]?.content?.parts?.[0]?.text;
    if (!rawText) return null;

    const parsedJson: unknown = JSON.parse(rawText);
    const validated = leaseAnalysisOutputSchema.safeParse(parsedJson);

    if (!validated.success) {
      logger.warn(
        { issues: validated.error.issues },
        "Gemini JSON failed Zod validation; falling back to deterministic analyzer"
      );
      return null;
    }

    return validated.data;
  } catch (err) {
    logger.warn(
      { err },
      "Gemini lease analysis failed; falling back to deterministic analyzer"
    );
    return null;
  }
}

export async function analyzeLeaseText(
  leaseText: string
): Promise<LeaseAnalysisResult> {
  const geminiResult = await analyzeWithGemini(leaseText);
  if (geminiResult) {
    return { analysis: geminiResult, engine: "gemini" };
  }

  return {
    analysis: analyzeLeaseDeterministic(leaseText),
    engine: "deterministic",
  };
}