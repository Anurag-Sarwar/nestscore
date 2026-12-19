import { prisma } from "../../config/prisma";
import { ForbiddenError, NotFoundError } from "../../utils/AppError";
import { getCommuteEstimate } from "./commute.calculator";
import type { CreateDestinationInput } from "./commutes.schema";

const destinationSelect = {
  id: true,
  groupId: true,
  userId: true,
  label: true,
  address: true,
  latitude: true,
  longitude: true,
  mode: true,
  createdAt: true,
  user: { select: { id: true, name: true } },
} as const;

export async function createDestination(
  groupId: string,
  userId: string,
  input: CreateDestinationInput
) {
  return prisma.commuteDestination.create({
    data: {
      groupId,
      userId,
      label: input.label,
      address: input.address,
      latitude: input.latitude,
      longitude: input.longitude,
      mode: input.mode,
    },
    select: destinationSelect,
  });
}

export async function listDestinations(groupId: string) {
  return prisma.commuteDestination.findMany({
    where: { groupId },
    orderBy: { createdAt: "asc" },
    select: destinationSelect,
  });
}

export async function deleteDestination(
  groupId: string,
  destinationId: string,
  userId: string,
  role: "OWNER" | "MEMBER"
): Promise<void> {
  const existing = await prisma.commuteDestination.findFirst({
    where: { id: destinationId, groupId },
    select: { id: true, userId: true },
  });

  if (!existing) {
    throw new NotFoundError("Commute destination not found");
  }

  if (role !== "OWNER" && existing.userId !== userId) {
    throw new ForbiddenError(
      "Only the group owner or the creator can delete this destination"
    );
  }

  await prisma.commuteDestination.delete({
    where: { id: existing.id },
  });
}

export async function getGroupCommuteMatrix(groupId: string) {
  const [properties, destinations] = await Promise.all([
    prisma.property.findMany({
      where: { groupId, status: { not: "REJECTED" } },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        title: true,
        address: true,
        latitude: true,
        longitude: true,
      },
    }),
    prisma.commuteDestination.findMany({
      where: { groupId },
      orderBy: { createdAt: "asc" },
      select: destinationSelect,
    }),
  ]);

  let cacheHits = 0;
  let totalPairs = 0;

  const matrix = await Promise.all(
    properties.map(async (prop) => {
      if (prop.latitude === null || prop.longitude === null) {
        return {
          propertyId: prop.id,
          title: prop.title,
          hasCoordinates: false,
          averageDurationMin: null as number | null,
          commutes: [],
        };
      }

      const origin = { latitude: prop.latitude, longitude: prop.longitude };

      const commutes = await Promise.all(
        destinations.map(async (dest) => {
          const estimate = await getCommuteEstimate(
            origin,
            { latitude: dest.latitude, longitude: dest.longitude },
            dest.mode
          );

          totalPairs += 1;
          if (estimate.source === "cache") {
            cacheHits += 1;
          }

          return {
            destinationId: dest.id,
            label: dest.label,
            ownerName: dest.user.name,
            mode: estimate.mode,
            distanceKm: estimate.distanceKm,
            durationMin: estimate.durationMin,
            source: estimate.source,
          };
        })
      );

      const averageDurationMin =
        commutes.length > 0
          ? Math.round(
              (commutes.reduce((sum, item) => sum + item.durationMin, 0) /
                commutes.length) *
                10
            ) / 10
          : null;

      return {
        propertyId: prop.id,
        title: prop.title,
        hasCoordinates: true,
        averageDurationMin,
        commutes,
      };
    })
  );

  return {
    groupId,
    destinations,
    matrix,
    cacheStats: {
      totalPairs,
      cacheHits,
      cacheMisses: totalPairs - cacheHits,
    },
  };
}