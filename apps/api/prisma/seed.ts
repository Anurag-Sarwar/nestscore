import { prisma } from "../src/config/prisma";
import type { CommuteMode, PropertyStatus } from "../src/generated/prisma/client";
import { hashPassword } from "../src/utils/auth";
import { analyzeLeaseDeterministic } from "../src/modules/leases/lease.analyzer";
import { chunkLeaseText } from "../src/modules/leases/leases.service";

const DEMO_PASSWORD = "DemoPassword123!";

interface DemoFlatSeed {
  id: string;
  title: string;
  address: string;
  latitude: number;
  longitude: number;
  rent: number;
  deposit: number;
  bedrooms: number;
  bathrooms: number;
  areaSqft: number;
  status: PropertyStatus;
  notes: string;
  ananyaRatings: Record<string, number>;
  rohanRatings: Record<string, number>;
}

const DEMO_FLATS: DemoFlatSeed[] = [
  {
    id: "11111111-1111-4111-8111-111111111101",
    title: "Greenview 2BHK near Garia Metro",
    address: "N.S.C. Bose Rd, Garia, Kolkata 700084",
    latitude: 22.466,
    longitude: 88.3931,
    rent: 19500,
    deposit: 39000,
    bedrooms: 2,
    bathrooms: 2,
    areaSqft: 960,
    status: "VISITED",
    notes: "5 min walk to Kavi Nazrul Metro, bright east-facing balcony.",
    ananyaRatings: { "Commute Time": 4, "Sunlight & Ventilation": 5, "Neighborhood Safety": 4 },
    rohanRatings: { "Commute Time": 4, "Sunlight & Ventilation": 4, "Neighborhood Safety": 4 },
  },
  {
    id: "11111111-1111-4111-8111-111111111102",
    title: "Jadavpur Central Corner Flat",
    address: "Central Rd, Jadavpur, Kolkata 700032",
    latitude: 22.4989,
    longitude: 88.3714,
    rent: 23500,
    deposit: 47000,
    bedrooms: 2,
    bathrooms: 2,
    areaSqft: 1050,
    status: "APPLIED",
    notes: "Great cafes nearby, quiet lane, slightly strict society rules.",
    ananyaRatings: { "Commute Time": 5, "Sunlight & Ventilation": 4, "Neighborhood Safety": 5 },
    rohanRatings: { "Commute Time": 4, "Sunlight & Ventilation": 4, "Neighborhood Safety": 5 },
  },
  {
    id: "11111111-1111-4111-8111-111111111103",
    title: "Ballygunge Garden Terrace 3BHK",
    address: "Ballygunge Circular Rd, Kolkata 700019",
    latitude: 22.528,
    longitude: 88.3659,
    rent: 34000,
    deposit: 102000,
    bedrooms: 3,
    bathrooms: 2.5,
    areaSqft: 1420,
    status: "VISITED",
    notes: "Spacious and prime area, but high deposit and near budget cap.",
    ananyaRatings: { "Commute Time": 5, "Sunlight & Ventilation": 5, "Neighborhood Safety": 5 },
    rohanRatings: { "Commute Time": 5, "Sunlight & Ventilation": 4, "Neighborhood Safety": 5 },
  },
  {
    id: "11111111-1111-4111-8111-111111111104",
    title: "Tollygunge Budget Starter 2BHK",
    address: "Prince Anwar Shah Rd, Tollygunge, Kolkata 700033",
    latitude: 22.5015,
    longitude: 88.3489,
    rent: 17500,
    deposit: 35000,
    bedrooms: 2,
    bathrooms: 1,
    areaSqft: 780,
    status: "SHORTLISTED",
    notes: "Lowest rent on shortlist, ground floor so less afternoon light.",
    ananyaRatings: { "Commute Time": 3, "Sunlight & Ventilation": 2, "Neighborhood Safety": 4 },
    rohanRatings: { "Commute Time": 4, "Sunlight & Ventilation": 2, "Neighborhood Safety": 3 },
  },
  {
    id: "11111111-1111-4111-8111-111111111105",
    title: "Salt Lake Sector II Parkside",
    address: "CJ Block, Sector II, Salt Lake, Kolkata 700091",
    latitude: 22.5867,
    longitude: 88.4171,
    rent: 26000,
    deposit: 52000,
    bedrooms: 2,
    bathrooms: 2,
    areaSqft: 1120,
    status: "VISITED",
    notes: "Very close to Sector V IT hub, calm residential block.",
    ananyaRatings: { "Commute Time": 5, "Sunlight & Ventilation": 4, "Neighborhood Safety": 5 },
    rohanRatings: { "Commute Time": 3, "Sunlight & Ventilation": 5, "Neighborhood Safety": 5 },
  },
];

interface DemoDestinationSeed {
  id: string;
  label: string;
  address: string;
  latitude: number;
  longitude: number;
  mode: CommuteMode;
  owner: "demo" | "roommate";
}

const DEMO_DESTINATIONS: DemoDestinationSeed[] = [
  {
    id: "22222222-2222-4222-8222-222222222201",
    label: "Ananya's Office (Sector V)",
    address: "Salt Lake Sector V, Kolkata 700091",
    latitude: 22.5726,
    longitude: 88.431,
    mode: "DRIVING",
    owner: "demo",
  },
  {
    id: "22222222-2222-4222-8222-222222222202",
    label: "Rohan's Studio (Park Street)",
    address: "Park Street, Kolkata 700016",
    latitude: 22.5529,
    longitude: 88.3532,
    mode: "CYCLING",
    owner: "roommate",
  },
];

const DEMO_LEASE_ID = "33333333-3333-4333-8333-333333333301";
const DEMO_LEASE_PROPERTY_ID = "11111111-1111-4111-8111-111111111103";
const DEMO_LEASE_TEXT = [
  "RESIDENTIAL LEAVE AND LICENSE AGREEMENT — Ballygunge Garden Terrace 3BHK, Ballygunge Circular Rd, Kolkata 700019.",
  "1. Monthly rent is INR 34,000 payable via bank transfer on or before the 5th day of each calendar month.",
  "2. Tenant shall maintain a refundable security deposit of INR 1,02,000 (3 months rent), refundable within 30 days of handover.",
  "3. Lock-in period: A strict lock-in period of 12 months applies to the Tenant from the commencement date.",
  "4. Rent escalation: Upon renewal after 11 months, an annual rent escalation of 15% shall apply automatically.",
  "5. Inspection access: The Landlord reserves the right to enter the flat without prior notice for periodic inspections.",
  "6. Notice & move-out: Either party may issue 30 days written notice after the lock-in period, subject to a mandatory painting charge deducted from the deposit.",
].join(" ");

async function main() {
  const passwordHash = await hashPassword(DEMO_PASSWORD);

  const demoUser = await prisma.user.upsert({
    where: { email: "demo@nestscore.app" },
    update: { name: "Ananya Demo", passwordHash },
    create: { email: "demo@nestscore.app", name: "Ananya Demo", passwordHash },
  });

  const roommate = await prisma.user.upsert({
    where: { email: "rohan.demo@nestscore.app" },
    update: { name: "Rohan Verma", passwordHash },
    create: { email: "rohan.demo@nestscore.app", name: "Rohan Verma", passwordHash },
  });

  const group = await prisma.searchGroup.upsert({
    where: { inviteCode: "NEST-DEMO-2027" },
    update: { name: "South Kolkata Flat Hunt", maxBudget: 35000, currency: "INR" },
    create: {
      name: "South Kolkata Flat Hunt",
      inviteCode: "NEST-DEMO-2027",
      maxBudget: 35000,
      currency: "INR",
    },
  });

  await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: group.id, userId: demoUser.id } },
    update: { role: "OWNER" },
    create: { groupId: group.id, userId: demoUser.id, role: "OWNER" },
  });

  await prisma.groupMember.upsert({
    where: { groupId_userId: { groupId: group.id, userId: roommate.id } },
    update: { role: "MEMBER" },
    create: { groupId: group.id, userId: roommate.id, role: "MEMBER" },
  });

  const defaultCriteria = [
    { name: "Monthly Rent", weight: 5 },
    { name: "Commute Time", weight: 4 },
    { name: "Sunlight & Ventilation", weight: 3 },
    { name: "Neighborhood Safety", weight: 4 },
  ];

  const criteriaByName = new Map<string, string>();
  for (const item of defaultCriteria) {
    const row = await prisma.criteria.upsert({
      where: { groupId_name: { groupId: group.id, name: item.name } },
      update: { weight: item.weight },
      create: { groupId: group.id, name: item.name, weight: item.weight },
    });
    criteriaByName.set(item.name, row.id);
  }

  for (const flat of DEMO_FLATS) {
    const { ananyaRatings, rohanRatings, ...flatData } = flat;

    await prisma.property.upsert({
      where: { id: flat.id },
      update: { ...flatData, groupId: group.id, addedById: demoUser.id },
      create: { ...flatData, groupId: group.id, addedById: demoUser.id },
    });

    const userRatings = [
      { userId: demoUser.id, ratings: ananyaRatings },
      { userId: roommate.id, ratings: rohanRatings },
    ];

    for (const entry of userRatings) {
      for (const [criterionName, score] of Object.entries(entry.ratings)) {
        const criteriaId = criteriaByName.get(criterionName);
        if (!criteriaId) continue;

        await prisma.propertyScore.upsert({
          where: {
            propertyId_criteriaId_userId: {
              propertyId: flat.id,
              criteriaId,
              userId: entry.userId,
            },
          },
          update: { score },
          create: {
            propertyId: flat.id,
            criteriaId,
            userId: entry.userId,
            score,
          },
        });
      }
    }
  }

  for (const dest of DEMO_DESTINATIONS) {
    const { owner, ...destData } = dest;
    const userId = owner === "demo" ? demoUser.id : roommate.id;

    await prisma.commuteDestination.upsert({
      where: { id: dest.id },
      update: { ...destData, groupId: group.id, userId },
      create: { ...destData, groupId: group.id, userId },
    });
  }

  const leaseAnalysis = analyzeLeaseDeterministic(DEMO_LEASE_TEXT);
  const leaseChunks = chunkLeaseText(DEMO_LEASE_TEXT);

  await prisma.$transaction(async (tx) => {
    await tx.leaseDocument.upsert({
      where: { id: DEMO_LEASE_ID },
      update: {
        propertyId: DEMO_LEASE_PROPERTY_ID,
        uploadedById: demoUser.id,
        fileName: "ballygunge-sample-lease.txt",
        s3Key: "leases/demo/ballygunge-sample-lease.txt",
        mimeType: "text/plain",
        fileSize: Buffer.byteLength(DEMO_LEASE_TEXT, "utf8"),
        status: "COMPLETED",
        summary: leaseAnalysis.summary,
        riskScore: leaseAnalysis.riskScore,
        errorMessage: null,
        analyzedAt: new Date(),
      },
      create: {
        id: DEMO_LEASE_ID,
        propertyId: DEMO_LEASE_PROPERTY_ID,
        uploadedById: demoUser.id,
        fileName: "ballygunge-sample-lease.txt",
        s3Key: "leases/demo/ballygunge-sample-lease.txt",
        mimeType: "text/plain",
        fileSize: Buffer.byteLength(DEMO_LEASE_TEXT, "utf8"),
        status: "COMPLETED",
        summary: leaseAnalysis.summary,
        riskScore: leaseAnalysis.riskScore,
        analyzedAt: new Date(),
      },
    });

    await tx.leaseClause.deleteMany({ where: { documentId: DEMO_LEASE_ID } });
    if (leaseAnalysis.redFlags.length > 0) {
      await tx.leaseClause.createMany({
        data: leaseAnalysis.redFlags.map((flag) => ({
          documentId: DEMO_LEASE_ID,
          category: flag.clauseTitle.toLowerCase().includes("lock-in")
            ? "LOCK_IN"
            : flag.clauseTitle.toLowerCase().includes("escalation")
            ? "RENT"
            : flag.clauseTitle.toLowerCase().includes("entry")
            ? "PRIVACY"
            : "MAINTENANCE",
          severity: flag.severity,
          title: flag.clauseTitle,
          excerpt: flag.excerpt,
          explanation: `${flag.explanation} Negotiation tip: ${flag.negotiationTip}`,
        })),
      });
    }

    await tx.leaseChunk.deleteMany({ where: { documentId: DEMO_LEASE_ID } });
    if (leaseChunks.length > 0) {
      await tx.leaseChunk.createMany({
        data: leaseChunks.map((content, chunkIndex) => ({
          documentId: DEMO_LEASE_ID,
          chunkIndex,
          content,
        })),
      });
    }
  });

  console.log(
    `Seeded "${group.name}" with ${DEMO_FLATS.length} flats, ${DEMO_DESTINATIONS.length} commute destinations & 1 analyzed lease (${leaseAnalysis.redFlags.length} clauses, ${leaseChunks.length} chunks, risk ${leaseAnalysis.riskScore}/100)!`
  );
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });