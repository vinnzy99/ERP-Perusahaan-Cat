import { PrismaClient } from "@prisma/client";
import { seed } from "../src/services/seed";
const db = new PrismaClient();
await db.$transaction(seed);
await db.$disconnect();
