import { randomBytes } from "crypto";
import { prisma } from "../../config/prisma";
import { ConflictError, NotFoundError } from "../../utils/AppError";
import type {
  CreateGroupInput,
  JoinGroupInput,
  UpdateGroupInput,
} from "./groups.schema";

const DEFAULT_CRITERIA = [
  { name: "Monthly Rent", weight: 5 },
  { name: "Commute Time", weight: 4 },
  { name: "Sunlight & Ventilation", weight: 3 },
  { name: "Neighborhood Safety", weight: 4 },
];

function generateInviteCode(): string {
  return `NEST-${randomBytes(4).toString("hex").toUpperCase()}`;
}

export async function createGroup(userId: string, input: CreateGroupInput) {
  return prisma.searchGroup.create({
    data: {
      name: input.name,
      inviteCode: generateInviteCode(),
      maxBudget: input.maxBudget ?? null,
      currency: input.currency,
      members: {
        create: { userId, role: "OWNER" },
      },
      criteria: {
        create: DEFAULT_CRITERIA,
      },
    },
    include: {
      members: {
        select: { id: true, userId: true, role: true, joinedAt: true },
      },
      criteria: {
        select: { id: true, name: true, weight: true },
      },
    },
  });
}

export async function listUserGroups(userId: string) {
  const memberships = await prisma.groupMember.findMany({
    where: { userId },
    orderBy: { joinedAt: "desc" },
    select: {
      role: true,
      joinedAt: true,
      group: {
        select: {
          id: true,
          name: true,
          inviteCode: true,
          maxBudget: true,
          currency: true,
          createdAt: true,
          _count: { select: { members: true, properties: true } },
        },
      },
    },
  });

  return memberships.map((m) => ({
    ...m.group,
    myRole: m.role,
    joinedAt: m.joinedAt,
  }));
}

export async function getGroupById(groupId: string) {
  const group = await prisma.searchGroup.findUnique({
    where: { id: groupId },
    include: {
      members: {
        orderBy: { joinedAt: "asc" },
        select: {
          id: true,
          role: true,
          joinedAt: true,
          user: { select: { id: true, name: true, email: true, avatarUrl: true } },
        },
      },
      criteria: {
        orderBy: { createdAt: "asc" },
        select: { id: true, name: true, weight: true },
      },
      _count: { select: { properties: true, commuteDestinations: true } },
    },
  });

  if (!group) {
    throw new NotFoundError("Search group not found");
  }

  return group;
}

export async function joinGroupByInviteCode(
  userId: string,
  input: JoinGroupInput
) {
  const group = await prisma.searchGroup.findUnique({
    where: { inviteCode: input.inviteCode },
    select: { id: true },
  });

  if (!group) {
    throw new NotFoundError("Invalid invite code");
  }

  const existing = await prisma.groupMember.findUnique({
    where: { groupId_userId: { groupId: group.id, userId } },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError("You are already a member of this search group");
  }

  await prisma.groupMember.create({
    data: { groupId: group.id, userId, role: "MEMBER" },
  });

  return getGroupById(group.id);
}

export async function updateGroup(groupId: string, input: UpdateGroupInput) {
  return prisma.searchGroup.update({
    where: { id: groupId },
    data: {
      ...(input.name !== undefined ? { name: input.name } : {}),
      ...(input.maxBudget !== undefined ? { maxBudget: input.maxBudget } : {}),
      ...(input.currency !== undefined ? { currency: input.currency } : {}),
    },
    select: {
      id: true,
      name: true,
      inviteCode: true,
      maxBudget: true,
      currency: true,
      updatedAt: true,
    },
  });
}

export async function deleteGroup(groupId: string): Promise<void> {
  await prisma.searchGroup.delete({
    where: { id: groupId },
  });
}