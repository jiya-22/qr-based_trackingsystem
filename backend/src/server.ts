import 'dotenv/config';
import { createApp } from './app.js';
import { prisma } from './lib/prisma.js';

const port = Number(process.env.PORT ?? 4000);
const app = createApp();

async function start() {
  await prisma.$connect();
  console.log('PostgreSQL connection established.');
  app.listen(port, () => console.log(`4ARKS API listening at http://localhost:${port}`));
}

void start().catch((error) => {
  console.error('Unable to connect to PostgreSQL:', error);
  process.exit(1);
});

for (const signal of ['SIGINT', 'SIGTERM'] as const) {
  process.on(signal, async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}
