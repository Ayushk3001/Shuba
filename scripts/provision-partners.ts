import "dotenv/config";
import readline from "readline";
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const prisma = new PrismaClient();
const BCRYPT_ROUNDS = 12;

const DEFAULT_PRODUCT_CATEGORIES = [
  "BAGS",
  "Gift Hampers",
  "Packaging Materials",
  "Chocolates",
  "Decorative Items",
  "Return Gifts",
  "Customized Products",
  "Other",
];

const DEFAULT_EXPENSE_CATEGORIES = [
  { name: "Product Purchases", isDirectCost: true },
  { name: "Packaging", isDirectCost: true },
  { name: "Transportation", isDirectCost: false },
  { name: "Delivery", isDirectCost: true },
  { name: "Marketing", isDirectCost: false },
  { name: "Software/Subscriptions", isDirectCost: false },
  { name: "Miscellaneous", isDirectCost: false },
];

function ask(rl: readline.Interface, prompt: string): Promise<string> {
  return new Promise((resolve) => {
    rl.question(prompt, (answer) => resolve(answer.trim()));
  });
}

async function main() {
  console.log("=== Shubharambham Business Manager — Partner Provisioning ===");

  // 1. Ensure Business record exists (idempotent)
  let business = await prisma.business.findFirst();
  if (!business) {
    business = await prisma.business.create({
      data: {
        name: "Shubharambham",
        currency: "INR",
        inventoryPolicy: "DEDUCT_ON_CONFIRM",
      },
    });
    console.log(`Created business: ${business.name} (${business.id})`);
  } else {
    console.log(`Using existing business: ${business.name} (${business.id})`);
  }

  // 2. Seed default product categories (idempotent)
  for (const name of DEFAULT_PRODUCT_CATEGORIES) {
    await prisma.productCategory.upsert({
      where: { businessId_name: { businessId: business.id, name } },
      update: {},
      create: { businessId: business.id, name },
    });
  }

  // 3. Seed default expense categories (idempotent)
  for (const cat of DEFAULT_EXPENSE_CATEGORIES) {
    await prisma.expenseCategory.upsert({
      where: { businessId_name: { businessId: business.id, name: cat.name } },
      update: {},
      create: {
        businessId: business.id,
        name: cat.name,
        isDirectCost: cat.isDirectCost,
      },
    });
  }

  // 4. Provision the 3 partner accounts from env vars or interactive prompt
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  try {
    for (let i = 1; i <= 3; i++) {
      const envUser = process.env[`PARTNER_${i}_USERNAME`]?.trim();
      const envName = process.env[`PARTNER_${i}_NAME`]?.trim();
      const envPass = process.env[`PARTNER_${i}_PASSWORD`];

      const username =
        envUser || (await ask(rl, `Partner ${i} username: `));
      if (!username) {
        console.log(`Skipping Partner ${i} (no username provided).`);
        continue;
      }

      const existing = await prisma.user.findUnique({ where: { username } });
      if (existing) {
        console.log(`Partner "${username}" already exists — skipping.`);
        continue;
      }

      const name =
        envName || (await ask(rl, `Partner ${i} display name: `)) || username;
      const password =
        envPass || (await ask(rl, `Partner ${i} password (min 8 chars): `));

      if (!password || password.length < 8) {
        throw new Error(`Password for "${username}" must be at least 8 characters.`);
      }

      const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
      await prisma.user.create({
        data: {
          businessId: business.id,
          username,
          name,
          passwordHash,
          isActive: true,
        },
      });
      console.log(`Provisioned partner account: ${username} (${name})`);
    }
  } finally {
    rl.close();
  }

  console.log("Provisioning complete.");
}

main()
  .catch((err) => {
    console.error("Provisioning failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
