// Creates an empty test database with the current tables. Playwright runs it before the tests.
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { connect } from '../src/db/client';
import { TEST_DATABASE_URL } from './database';

const server = connect(TEST_DATABASE_URL.replace(/genec_test$/, 'postgres'));
await server.execute('drop database if exists genec_test with (force)');
await server.execute('create database genec_test');
await server.$client.end();

const db = connect(TEST_DATABASE_URL);
await migrate(db, { migrationsFolder: 'drizzle' });
await db.$client.end();
