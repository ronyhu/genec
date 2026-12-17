// Adds the sample courses, and new exercises to the ones that are already there. Run it with `npm run db:seed`.
import { connect } from './client';
import { seedSamples } from './samples';

const db = connect();
const added = await seedSamples(db);
console.log(added.length ? `Added:\n- ${added.join('\n- ')}` : 'The sample courses are already there.');
await db.$client.end();
