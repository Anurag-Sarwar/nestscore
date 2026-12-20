import { apiRequest } from "./api";

export type PropertyStatus = "SHORTLISTED" | "VISITED" | "APPLIED" | "REJECTED" | "SIGNED";

export interface SearchGroupSummary {
  id: string;
  name: string;
  inviteCode: string;
  maxBudget: number | null;
  currency: string;
  role?: "OWNER" | "MEMBER";
}

export interface PropertyItem {
  id: string;
  groupId: string;
  title: string;
  address: string;
  rent: number;
  deposit: number | null;
  bedrooms: number | null;
  bathrooms: number | null;
  areaSqft: number | null;
  notes: string | null;
  status: PropertyStatus;
}

function unwrapList<T>(payload: unknown, key: string): T[] {
  if (Array.isArray(payload)) return payload as T[];
  if (payload && typeof payload === "object") {
    const obj = payload as Record<string, unknown>;
    const list = obj[key] ?? obj.items ?? obj.data;
    if (Array.isArray(list)) return list as T[];
  }
  return [];
}

export async function listMyGroups(): Promise<SearchGroupSummary[]> {
  const data = await apiRequest<unknown>("/api/v1/groups");
  return unwrapList<Record<string, unknown>>(data, "groups").map((item) =>
    item.group && typeof item.group === "object"
      ? ({ ...(item.group as Record<string, unknown>), role: item.role } as SearchGroupSummary)
      : (item as unknown as SearchGroupSummary)
  );
}

export async function listGroupProperties(groupId: string): Promise<PropertyItem[]> {
  const data = await apiRequest<unknown>(`/api/v1/groups/${groupId}/properties`);
  return unwrapList<PropertyItem>(data, "properties");
}