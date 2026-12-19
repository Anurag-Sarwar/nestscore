import { prisma } from "../src/config/prisma";
import { hashPassword } from "../src/utils/auth";

const DEMO_PASSWORD = "DemoPassword123!";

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

  for (const item of defaultCriteria) {
    await prisma.criteria.upsert({
      where: { groupId_name: { groupId: group.id, name: item.name } },
      update: { weight: item.weight },
      create: { groupId: group.id, name: item.name, weight: item.weight },
    });
  }

  console.log(`Seeded demo user (${demoUser.email}) & group "${group.name}"`);
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });