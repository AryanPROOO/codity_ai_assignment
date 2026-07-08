const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();

(async () => {
  try {
    const org = await prisma.organization.upsert({
      where: { slug: 'default' },
      update: {},
      create: { name: 'Default', slug: 'default' }
    });
    console.log('Success:', org);
  } catch (e) {
    console.error('Error:', e.message);
    console.error('Meta:', e.meta);
  } finally {
    await prisma.$disconnect();
  }
})();
