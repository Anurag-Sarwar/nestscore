import { prisma } from "../../config/prisma";
import type { Prisma } from "../../generated/prisma/client";
import { NotFoundError } from "../../utils/AppError";
import type {
  CreatePropertyInput,
  ListPropertiesQuery,
  UpdatePropertyInput,
} from "./properties.schema";

const propertyInclude = {
  addedBy: { select: { id: true, name: true, avatarUrl: true } },
  _count: { select: { scores: true, leaseDocuments: true } },
} as const;

export async function createProperty(
  groupId: string,
  userId: string,
  input: CreatePropertyInput
) {
  return prisma.property.create({
    data: {
      groupId,
      addedById: userId,
      title: input.title,
      address: input.address,
      rent: input.rent,
      status: input.status,
      latitude: input.latitude ?? null,
      longitude: input.longitude ?? null,
      deposit: input.deposit ?? null,
      bedrooms: input.bedrooms ?? null,
      bathrooms: input.bathrooms ?? null,
      areaSqft: input.areaSqft ?? null,
      listingUrl: input.listingUrl ?? null,
      notes: input.notes ?? null,
    },
    include: propertyInclude,
  });
}

export async function listProperties(
  groupId: string,
  query: ListPropertiesQuery
) {
  const where: Prisma.PropertyWhereInput = { groupId };

  if (query.status) {
    where.status = query.status;
  }

  if (query.minRent !== undefined || query.maxRent !== undefined) {
    where.rent = {
      ...(query.minRent !== undefined ? { gte: query.minRent } : {}),
      ...(query.maxRent !== undefined ? { lte: query.maxRent } : {}),
    };
  }

  if (query.search) {
    where.OR = [
      { title: { contains: query.search, mode: "insensitive" } },
      { address: { contains: query.search, mode: "insensitive" } },
    ];
  }

  const orderBy: Prisma.PropertyOrderByWithRelationInput =
    query.sortBy === "rent"
      ? { rent: query.sortOrder }
      : query.sortBy === "areaSqft"
        ? { areaSqft: query.sortOrder }
        : { createdAt: query.sortOrder };

  const skip = (query.page - 1) * query.limit;

  const [items, total] = await Promise.all([
    prisma.property.findMany({
      where,
      orderBy,
      skip,
      take: query.limit,
      include: propertyInclude,
    }),
    prisma.property.count({ where }),
  ]);

  return {
    items,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.ceil(total / query.limit),
    },
  };
}
export async function getPropertyById(groupId: string, propertyId: string) {
  const property = await prisma.property.findFirst({
    where: { id: propertyId, groupId },
    include: {
      addedBy: { select: { id: true, name: true, avatarUrl: true } },
      scores: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          score: true,
          comment: true,
          criteria: { select: { id: true, name: true, weight: true } },
          user: { select: { id: true, name: true } },
        },
      },
      leaseDocuments: {
        orderBy: { createdAt: "desc" },
        select: {
          id: true,
          fileName: true,
          status: true,
          riskScore: true,
          analyzedAt: true,
          createdAt: true,
        },
      },
    },
  });

  if (!property) {
    throw new NotFoundError("Property not found");
  }

  return property;
}

export async function updateProperty(
  groupId: string,
  propertyId: string,
  input: UpdatePropertyInput
) {
  const existing = await prisma.property.findFirst({
    where: { id: propertyId, groupId },
    select: { id: true },
  });

  if (!existing) {
    throw new NotFoundError("Property not found");
  }

  const data: Prisma.PropertyUpdateInput = {
    ...(input.title !== undefined ? { title: input.title } : {}),
    ...(input.address !== undefined ? { address: input.address } : {}),
    ...(input.rent !== undefined ? { rent: input.rent } : {}),
    ...(input.status !== undefined ? { status: input.status } : {}),
    ...(input.latitude !== undefined ? { latitude: input.latitude } : {}),
    ...(input.longitude !== undefined ? { longitude: input.longitude } : {}),
    ...(input.deposit !== undefined ? { deposit: input.deposit } : {}),
    ...(input.bedrooms !== undefined ? { bedrooms: input.bedrooms } : {}),
    ...(input.bathrooms !== undefined ? { bathrooms: input.bathrooms } : {}),
    ...(input.areaSqft !== undefined ? { areaSqft: input.areaSqft } : {}),
    ...(input.listingUrl !== undefined ? { listingUrl: input.listingUrl } : {}),
    ...(input.notes !== undefined ? { notes: input.notes } : {}),
  };

  return prisma.property.update({
    where: { id: existing.id },
    data,
    include: propertyInclude,
  });
}

export async function deleteProperty(
  groupId: string,
  propertyId: string
): Promise<void> {
  const result = await prisma.property.deleteMany({
    where: { id: propertyId, groupId },
  });

  if (result.count === 0) {
    throw new NotFoundError("Property not found");
  }
}