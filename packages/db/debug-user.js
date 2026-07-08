const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({ log: ['query'] });

(async () => {
  try {
    await prisma.user.findMany();
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await prisma.$disconnect();
  }
})();
