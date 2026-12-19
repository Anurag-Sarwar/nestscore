import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/config/prisma";
import { redis } from "../src/config/redis";

jest.setTimeout(15000);

describe("API Integration: Auth, RBAC, Validation & Live Rankings", () => {
  let ownerToken = "";
  let memberToken = "";
  let demoGroupId = "";

  beforeAll(async () => {
    const demoRes = await request(app).post("/api/v1/auth/demo-login");
    expect(demoRes.status).toBe(200);
    ownerToken = demoRes.body.accessToken;

    const rohanRes = await request(app).post("/api/v1/auth/login").send({
      email: "rohan.demo@nestscore.app",
      password: "DemoPassword123!",
    });
    expect(rohanRes.status).toBe(200);
    memberToken = rohanRes.body.accessToken;

    const groupsRes = await request(app)
      .get("/api/v1/groups")
      .set("Authorization", `Bearer ${ownerToken}`);
    expect(groupsRes.status).toBe(200);
    demoGroupId = groupsRes.body.groups[0].id;
  });

 afterAll(async () => {
    await Promise.allSettled([prisma.$disconnect(), redis.quit()]);
  });

  it("returns 200 OK from GET /healthz", async () => {
    const res = await request(app).get("/healthz");

    expect(res.status).toBe(200);
    expect(res.body.status).toBe("ok");
  });

  it("rejects unauthenticated requests to protected routes with 401 RFC 7807", async () => {
    const res = await request(app).get("/api/v1/groups");

    expect(res.status).toBe(401);
    expect(res.body).toMatchObject({
      status: 401,
      title: "Unauthorized",
    });
    expect(res.body.requestId).toBeDefined();
  });

  it("blocks a MEMBER from updating group settings with 403 Forbidden", async () => {
    const res = await request(app)
      .patch(`/api/v1/groups/${demoGroupId}`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({ maxBudget: 99999 });

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({
      status: 403,
      title: "Forbidden",
    });
  });

  it("returns 400 Bad Request when an invalid ranking strategy is requested", async () => {
    const res = await request(app)
      .get(`/api/v1/groups/${demoGroupId}/rankings?strategy=invalid`)
      .set("Authorization", `Bearer ${ownerToken}`);

    expect(res.status).toBe(400);
    expect(res.body.status).toBe(400);
  });

  it("ranks the 5 seeded demo flats via TOPSIS in descending score order", async () => {
    const res = await request(app)
      .get(`/api/v1/groups/${demoGroupId}/rankings?strategy=topsis`)
      .set("Authorization", `Bearer ${memberToken}`);

    expect(res.status).toBe(200);
    expect(res.body.strategy).toBe("topsis");
    expect(res.body.rankings.length).toBeGreaterThanOrEqual(5);
    expect(res.body.rankings[0].rank).toBe(1);
    expect(res.body.rankings[0].score).toBeGreaterThanOrEqual(
      res.body.rankings[1].score
    );
  });
});