import bcrypt from "bcryptjs";
import { prisma } from "../src/lib/prisma";

async function main() {
  const existingCompany = await prisma.company.findUnique({
    where: { slug: "demo-company" },
  });

  const company =
    existingCompany ??
    (await prisma.company.create({
      data: {
        name: "Demo Company",
        slug: "demo-company",
      },
    }));

  const passwordHash = await bcrypt.hash("demo1234", 10);

  await prisma.user.upsert({
    where: { email: "admin@demo.com" },
    update: {
      name: "Demo Admin",
      passwordHash,
      companyId: company.id,
    },
    create: {
      email: "admin@demo.com",
      name: "Demo Admin",
      passwordHash,
      companyId: company.id,
    },
  });

  console.log("Seed complete.");
  console.log("Login: admin@demo.com / demo1234");
}

main()
  .catch((error) => {
    console.error(error);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
