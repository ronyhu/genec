import { test as setup } from '@playwright/test';
import { connect } from '../src/db/client';
import { seedSamples } from '../src/db/samples';
import { TEST_DATABASE_URL } from './database';

setup('add the sample courses', async () => {
  const db = connect(TEST_DATABASE_URL);
  await seedSamples(db);
  await db.$client.end();
});
