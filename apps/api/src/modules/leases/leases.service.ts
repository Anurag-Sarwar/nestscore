import crypto from "crypto";
import { prisma } from "../../config/prisma";
import { ForbiddenError, NotFoundError } from "../../utils/AppError";
import { analyzeLeaseText } from "./lease.analyzer";
import type { AnalyzeLeaseTextInput } from "./lease.schema";

const leaseSummarySelect = {
  id: true,
  propertyId: true,
  uploadedById: true,
  fileName: true,
  mimeType: true,
  fileSize: true,
  status: true,
  summary: true,
  riskScore: true,
  errorMessage: true,
  analyzedAt: true,
  createdAt: true,
  uploadedBy: { select: { id: true, name: true } },
  clauses: {
    orderBy: { createdAt: "asc" as const },
    select: {
      id: true,
      category: true,
      severity: true,
      title: true,
      excerpt: true,
      explanation: true,
      pageNumber: true,
    },
  },
  _count: { select: { chunks: true } },
} as const;

export function chunkLeaseText(
  text: string,
  chunkSize = 600,
  overlap = 100
): string[] {
  const cleaned = text.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];
  if (cleaned.length <= chunkSize) return [cleaned];

  const step = Math.max(1, chunkSize - overlap);
  const chunks: string[] = [];

  for (let start = 0; start < cleaned.length; start += step) {
    const slice = cleaned.slice(start, start + chunkSize).trim();
    if (slice) chunks.push(slice);
    if (start + chunkSize >= cleaned.length) break;
  }

  return chunks;
}

function inferClauseCategory(clauseTitle: string): string {
  const lower = clauseTitle.toLowerCase();
  if (lower.includes("deposit")) return "DEPOSIT";
  if (lower.includes("escalation") || lower.includes("rent")) return "RENT";
  if (lower.includes("lock-in") || lower.includes("lock in")) return "LOCK_IN";
  if (lower.includes("terminat") || lower.includes("notice")) return "TERMINATION";
  if (lower.includes("entry") || lower.includes("privacy")) return "PRIVACY";
  if (lower.includes("repair") || lower.includes("mainten") || lower.includes("paint")) {
    return "MAINTENANCE";
  }
  return "GENERAL";
}

async function assertPropertyInGroup(groupId: string, propertyId: string) {
  const property = await prisma.property.findFirst({
    where: { id: propertyId, groupId },
    select: { id: true, title: true },
  });

  if (!property) {
    throw new NotFoundError("Property not found in this group");
  }

  return property;
}

export async function analyzeAndSavePropertyLease(
  groupId: string,
  propertyId: string,
  userId: string,
  input: AnalyzeLeaseTextInput
) {
  await assertPropertyInGroup(groupId, propertyId);

  const safeName = input.fileName.replace(/[^a-zA-Z0-9._-]/g, "_").slice(0, 80);
  const s3Key = `leases/${groupId}/${propertyId}/${crypto.randomUUID()}-${safeName}`;
  const fileSize = Buffer.byteLength(input.leaseText, "utf8");

  const doc = await prisma.leaseDocument.create({
    data: {
      propertyId,
      uploadedById: userId,
      fileName: input.fileName,
      s3Key,
      mimeType: "text/plain",
      fileSize,
      status: "PROCESSING",
    },
    select: { id: true },
  });

  try {
    const { analysis, engine } = await analyzeLeaseText(input.leaseText);
    const chunks = chunkLeaseText(input.leaseText);

    const savedDocument = await prisma.$transaction(async (tx) => {
      if (analysis.redFlags.length > 0) {
        await tx.leaseClause.createMany({
          data: analysis.redFlags.map((flag) => ({
            documentId: doc.id,
            category: inferClauseCategory(flag.clauseTitle),
            severity: flag.severity,
            title: flag.clauseTitle,
            excerpt: flag.excerpt,
            explanation: `${flag.explanation} Negotiation tip: ${flag.negotiationTip}`,
          })),
        });
      }

      if (chunks.length > 0) {
        await tx.leaseChunk.createMany({
          data: chunks.map((content, chunkIndex) => ({
            documentId: doc.id,
            chunkIndex,
            content,
          })),
        });
      }

      return tx.leaseDocument.update({
        where: { id: doc.id },
        data: {
          status: "COMPLETED",
          summary: analysis.summary,
          riskScore: analysis.riskScore,
          analyzedAt: new Date(),
        },
        select: leaseSummarySelect,
      });
    });

    return {
      document: savedDocument,
      analysis,
      engine,
    };
  } catch (err) {
    const message =
      err instanceof Error ? err.message.slice(0, 500) : "Lease analysis failed";

    await prisma.leaseDocument.update({
      where: { id: doc.id },
      data: { status: "FAILED", errorMessage: message },
    });

    throw err;
  }
}

export async function listPropertyLeases(groupId: string, propertyId: string) {
  await assertPropertyInGroup(groupId, propertyId);

  return prisma.leaseDocument.findMany({
    where: { propertyId },
    orderBy: { createdAt: "desc" },
    select: leaseSummarySelect,
  });
}

export async function getPropertyLeaseById(
  groupId: string,
  propertyId: string,
  documentId: string
) {
  await assertPropertyInGroup(groupId, propertyId);

  const document = await prisma.leaseDocument.findFirst({
    where: { id: documentId, propertyId },
    select: {
      ...leaseSummarySelect,
      chunks: {
        orderBy: { chunkIndex: "asc" },
        select: { id: true, chunkIndex: true, content: true, pageNumber: true },
      },
    },
  });

  if (!document) {
    throw new NotFoundError("Lease document not found");
  }

  return document;
}

export async function deletePropertyLease(
  groupId: string,
  propertyId: string,
  documentId: string,
  userId: string,
  role: "OWNER" | "MEMBER"
): Promise<void> {
  await assertPropertyInGroup(groupId, propertyId);

  const existing = await prisma.leaseDocument.findFirst({
    where: { id: documentId, propertyId },
    select: { id: true, uploadedById: true },
  });

  if (!existing) {
    throw new NotFoundError("Lease document not found");
  }

  if (role !== "OWNER" && existing.uploadedById !== userId) {
    throw new ForbiddenError(
      "Only the group owner or the uploader can delete this lease document"
    );
  }

  await prisma.leaseDocument.delete({ where: { id: existing.id } });
}