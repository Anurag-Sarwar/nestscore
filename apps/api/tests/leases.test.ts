import request from "supertest";
import { app } from "../src/app";
import { prisma } from "../src/config/prisma";
import { redis } from "../src/config/redis";
import { analyzeLeaseDeterministic } from "../src/modules/leases/lease.analyzer";
import { chunkLeaseText } from "../src/modules/leases/leases.service";

jest.setTimeout(20000);

const BALLYGUNGE_PROPERTY_ID = "11111111-1111-4111-8111-111111111103";
const SEEDED_LEASE_ID = "33333333-3333-4333-8333-333333333301";

describe("Lease Analyzer & RAG Chunker (Unit Tests)", () => {
  it("flags high-risk clauses and caps riskScore at 100 for a predatory lease", () => {
    const riskyText = [
      "Monthly rent is INR 30,000.",
      "Tenant pays a security deposit of 6 months rent as a non-refundable deposit.",
      "A strict lock-in period of 12 months applies.",
      "Annual rent increase of 15% applies on renewal.",
    ].join(" ");

    const result = analyzeLeaseDeterministic(riskyText);

    expect(result.riskScore).toBe(100);
    expect(result.riskLevel).toBe("HIGH");
    expect(result.redFlags.length).toBeGreaterThanOrEqual(4);
    expect(result.keyTerms.monthlyRent).toBeTruthy();
  });

  it("returns LOW risk and tenant positives for a balanced agreement", () => {
    const balancedText = [
      "Monthly rent is INR 20,000 payable on the 5th.",
      "Security deposit is 2 months rent, refundable within 30 days of handover.",
      "Either party may end the agreement with 30 days written notice.",
      "Landlord remains responsible for all structural maintenance.",
    ].join(" ");

    const result = analyzeLeaseDeterministic(balancedText);

    expect(result.riskScore).toBe(0);
    expect(result.riskLevel).toBe("LOW");
    expect(result.redFlags).toHaveLength(0);
    expect(result.positives.length).toBeGreaterThanOrEqual(2);
  });

  it("splits long lease text into overlapping RAG chunks without losing boundary context", () => {
    const text = Array.from(
      { length: 30 },
      (_, i) => `CLAUSE_${String(i).padStart(2, "0")}_`
    ).join("");

    const chunks = chunkLeaseText(text, 100, 20);

    expect(chunks).toHaveLength(4);
    expect(chunks[0]).toHaveLength(100);
    expect(chunks[1].slice(0, 20)).toBe(chunks[0].slice(-20));
    expect(chunks[2].slice(0, 20)).toBe(chunks[1].slice(-20));
  });
});

describe("Leases API Integration (Seeded Data, RBAC, Validation & Persistence)", () => {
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

  it("reads the seeded Ballygunge lease with its 4 clauses and 2 RAG chunks", async () => {
    const res = await request(app)
      .get(
        `/api/v1/groups/${demoGroupId}/properties/${BALLYGUNGE_PROPERTY_ID}/leases/${SEEDED_LEASE_ID}`
      )
      .set("Authorization", `Bearer ${memberToken}`);

    expect(res.status).toBe(200);
    expect(res.body.document.status).toBe("COMPLETED");
    expect(res.body.document.riskScore).toBe(78);
    expect(res.body.document.clauses).toHaveLength(4);
    expect(res.body.document.chunks).toHaveLength(2);
  });

  it("blocks a MEMBER from deleting another roommate's uploaded lease (403)", async () => {
    const res = await request(app)
      .delete(
        `/api/v1/groups/${demoGroupId}/properties/${BALLYGUNGE_PROPERTY_ID}/leases/${SEEDED_LEASE_ID}`
      )
      .set("Authorization", `Bearer ${memberToken}`);

    expect(res.status).toBe(403);
    expect(res.body).toMatchObject({
      status: 403,
      title: "Forbidden",
    });
  });

  it("rejects lease text shorter than 50 characters with 400 Bad Request", async () => {
    const res = await request(app)
      .post(
        `/api/v1/groups/${demoGroupId}/properties/${BALLYGUNGE_PROPERTY_ID}/leases/analyze`
      )
      .set("Authorization", `Bearer ${memberToken}`)
      .send({
        fileName: "too-short.txt",
        leaseText: "Too short to be a lease.",
      });

    expect(res.status).toBe(400);
  });

  it("analyzes, persists, and allows the uploader MEMBER to delete their own lease", async () => {
    const base = `/api/v1/groups/${demoGroupId}/properties/${BALLYGUNGE_PROPERTY_ID}/leases`;

    const createRes = await request(app)
      .post(`${base}/analyze`)
      .set("Authorization", `Bearer ${memberToken}`)
      .send({
        fileName: "jest-temp-lease.txt",
        leaseText:
          "RESIDENTIAL AGREEMENT: Monthly rent is INR 25,000. Tenant pays a security deposit of 6 months rent. A strict lock-in period of 12 months applies and landlord may enter without prior notice.",
      });

    expect(createRes.status).toBe(201);
    expect(["gemini", "deterministic"]).toContain(createRes.body.engine);
    expect(createRes.body.document.status).toBe("COMPLETED");
    expect(createRes.body.analysis.riskScore).toBeGreaterThan(0);
    expect(createRes.body.document.clauses.length).toBeGreaterThanOrEqual(1);
    expect(createRes.body.document._count.chunks).toBeGreaterThanOrEqual(1);

    const createdId: string = createRes.body.document.id;

    const deleteRes = await request(app)
      .delete(`${base}/${createdId}`)
      .set("Authorization", `Bearer ${memberToken}`);

    expect(deleteRes.status).toBe(204);
  });
});