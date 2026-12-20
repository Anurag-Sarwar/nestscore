import { apiRequest } from "./api";

export type LeaseStatus = "PENDING" | "PROCESSING" | "COMPLETED" | "FAILED";
export type ClauseSeverity = "LOW" | "MEDIUM" | "HIGH";

export interface LeaseClauseItem {
  id: string;
  category: string;
  severity: ClauseSeverity;
  title: string;
  excerpt: string;
  explanation: string;
}

export interface LeaseDocumentItem {
  id: string;
  propertyId: string;
  fileName: string;
  status: LeaseStatus;
  summary: string | null;
  riskScore: number | null;
  analyzedAt: string | null;
  clauses?: LeaseClauseItem[];
  chunks?: { id: string; chunkIndex: number; content: string }[];
}

const base = (groupId: string, propertyId: string) =>
  `/api/v1/groups/${groupId}/properties/${propertyId}/leases`;

function unwrapLease(data: unknown): LeaseDocumentItem {
  const obj = (data ?? {}) as Record<string, unknown>;
  return (obj.lease ?? obj.document ?? obj) as LeaseDocumentItem;
}

export async function listPropertyLeases(groupId: string, propertyId: string): Promise<LeaseDocumentItem[]> {
  const data = await apiRequest<unknown>(base(groupId, propertyId));
  if (Array.isArray(data)) return data as LeaseDocumentItem[];
  const obj = (data ?? {}) as Record<string, unknown>;
  const list = obj.leases ?? obj.documents ?? obj.items ?? [];
  return Array.isArray(list) ? (list as LeaseDocumentItem[]) : [];
}

export async function getPropertyLease(groupId: string, propertyId: string, documentId: string) {
  return unwrapLease(await apiRequest<unknown>(`${base(groupId, propertyId)}/${documentId}`));
}

export async function analyzePropertyLease(
  groupId: string,
  propertyId: string,
  payload: { fileName: string; leaseText: string }
) {
  return unwrapLease(
    await apiRequest<unknown>(`${base(groupId, propertyId)}/analyze`, {
      method: "POST",
      body: JSON.stringify(payload),
    })
  );
}

export async function deletePropertyLease(groupId: string, propertyId: string, documentId: string) {
  await apiRequest<void>(`${base(groupId, propertyId)}/${documentId}`, { method: "DELETE" });
}