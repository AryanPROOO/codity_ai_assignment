const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient({ log: ['query', 'info', 'warn', 'error'] });

(async () => {
  try {
    await prisma.organization.upsert({
      where: { slug: 'default' },
      update: {},
      create: { name: 'Default', slug: 'default' }
    });
  } catch (e) {
    console.error('Error:', e.message);
  } finally {
    await prisma.$disconnect();
  }
})();
