import { z } from "zod";

export const redFlagSeveritySchema = z.enum(["HIGH", "MEDIUM", "LOW"]);

export const leaseRedFlagSchema = z.object({
  clauseTitle: z.string().min(2).max(120),
  severity: redFlagSeveritySchema,
  excerpt: z.string().min(2).max(500),
  explanation: z.string().min(5).max(600),
  negotiationTip: z.string().min(5).max(400),
});

export const leaseKeyTermsSchema = z.object({
  monthlyRent: z.string().nullable(),
  securityDeposit: z.string().nullable(),
  lockInPeriod: z.string().nullable(),
  noticePeriod: z.string().nullable(),
  annualEscalation: z.string().nullable(),
  maintenanceResponsibility: z.string().nullable(),
});

export const leaseAnalysisOutputSchema = z.object({
  riskScore: z.number().int().min(0).max(100),
  riskLevel: z.enum(["LOW", "MODERATE", "HIGH"]),
  summary: z.string().min(10).max(1000),
  keyTerms: leaseKeyTermsSchema,
  redFlags: z.array(leaseRedFlagSchema),
  positives: z.array(z.string().min(3).max(300)),
});

export const analyzeLeaseTextSchema = z.object({
  fileName: z
    .string()
    .trim()
    .min(1)
    .max(180)
    .default("rental-agreement.txt"),
  leaseText: z
    .string()
    .trim()
    .min(50, "Lease text must be at least 50 characters")
    .max(40000, "Lease text cannot exceed 40,000 characters"),
});

export type RedFlagSeverity = z.infer<typeof redFlagSeveritySchema>;
export type LeaseRedFlag = z.infer<typeof leaseRedFlagSchema>;
export type LeaseKeyTerms = z.infer<typeof leaseKeyTermsSchema>;
export type LeaseAnalysisOutput = z.infer<typeof leaseAnalysisOutputSchema>;
export type AnalyzeLeaseTextInput = z.infer<typeof analyzeLeaseTextSchema>;