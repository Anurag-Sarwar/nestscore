import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/config/prisma";
import { redis } from "../src/config/redis";
import {
  buildCommuteCacheKey,
  calculateHaversineCommute,
} from "../src/modules/commutes/commute.calculator";

jest.setTimeout(15000);

const ANANYA_DESTINATION_ID = "22222222-2222-4222-8222-222222222201";

describe("Commute Calculator (Unit Tests)", () => {
  const garia = { latitude: 22.46601, longitude: 88.39312 };
  const gariaTinyOffset = { latitude: 22.46604, longitude: 88.39314 };
  const sectorV = { latitude: 22.5726, longitude: 88.431 };

  it("quantizes coordinates to 4 decimals so nearby GPS noise shares one Redis key", () => {
    const key1 = buildCommuteCacheKey(garia, sectorV, "DRIVING");
    const key2 = buildCommuteCacheKey(gariaTinyOffset, sectorV, "DRIVING");

    expect(key1).toBe("commute:v1:DRIVING:22.4660,88.3931:22.5726,88.4310");
    expect(key1).toBe(key2);
  });

  it("computes realistic Haversine estimates where WALKING takes longer than DRIVING", () => {
    const driving = calculateHaversineCommute(garia, sectorV, "DRIVING");
    const walking = calculateHaversineCommute(garia, sectorV, "WALKING");

    expect(driving.distanceKm).toBeGreaterThan(10);
    expect(driving.distanceKm).toBe(walking.distanceKm);
    expect(walking.durationMin).toBeGreaterThan(driving.durationMin);
    expect(driving.source).toBe("haversine");
  });
});

describe("Commutes API Integration (RBAC & Redis Matrix Caching)", () => {
  let memberToken = "";
  let demoGroupId = "";

  beforeAll(async () => {
    const rohanRes = await request(app).post("/api/v1/auth/login").send({
      email: "rohan.demo@nestscore.app",
      password: "DemoPassword123!",
    });
    expect(rohanRes.status).toBe(200);
    memberToken = rohanRes.body.accessToken;

    const groupsRes = await request(app)
      .get("/api/v1/groups")
      .set("Authorization", `Bearer ${memberToken}`);
    expect(groupsRes.status).toBe(200);
    demoGroupId = groupsRes.body.groups[0].id;
  });

  afterAll(async () => {
    await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
  });

  it("blocks a MEMBER from deleting another roommate's commute destination (403)", async () => {
    const res = await request(app)
      .delete(`/api/v1/groups/${demoGroupId}/commutes/${ANANYA_DESTINATION_ID}`)
      .set("Authorization", `Bearer ${memberToken}`);

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({
      status: 403,
      title: "Forbidden",
    });
  });

  it("serves GET /matrix with 100% Upstash Redis cache hits on repeat requests", async () => {
    const endpoint = `/api/v1/groups/${demoGroupId}/commutes/matrix`;

    const firstRes = await request(app)
      .get(endpoint)
      .set("Authorization", `Bearer ${memberToken}`);
    expect(firstRes.status).toBe(200);
    expect(firstRes.body.destinations.length).toBeGreaterThanOrEqual(2);
    expect(firstRes.body.matrix.length).toBeGreaterThanOrEqual(5);
    expect(firstRes.body.cacheStats.totalPairs).toBeGreaterThanOrEqual(10);

    const secondRes = await request(app)
      .get(endpoint)
      .set("Authorization", `Bearer ${memberToken}`);
    expect(secondRes.status).toBe(200);
    expect(secondRes.body.cacheStats.cacheHits).toBe(
      secondRes.body.cacheStats.totalPairs
    );
    expect(secondRes.body.cacheStats.cacheMisses).toBe(0);
  });
});