const { PrismaClient } = require('@prisma/client');
const prisma = new PrismaClient();
prisma.$queryRaw`SELECT current_database() as db, table_name FROM information_schema.tables WHERE table_name LIKE '%rganiz%' ORDER BY table_name`
  .then(r => console.log(r))
  .catch(e => console.error(e))
  .finally(() => prisma.$disconnect());
