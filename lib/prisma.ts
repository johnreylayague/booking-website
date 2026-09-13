import 'dotenv/config';
import { PrismaMariaDb } from '@prisma/adapter-mariadb';
import { PrismaClient } from '../prisma/generated/prisma/client';
import fs from 'node:fs';
import path from 'node:path';

const host = process.env.DB_HOST;
const port = process.env.DB_PORT
  ? parseInt(process.env.DB_PORT, 10)
  : undefined;
const user = process.env.DB_USER;
const password = process.env.DB_PASSWORD;
const database = process.env.DB_NAME;

const missing = [];
if (!host) missing.push('DB_HOST');
if (!process.env.DB_PORT) missing.push('DB_PORT');
if (!user) missing.push('DB_USER');
if (!password) missing.push('DB_PASSWORD');
if (!database) missing.push('DB_NAME');

if (missing.length > 0) {
  throw new Error(
    `Missing required environment variables: ${missing.join(', ')}`
  );
}

const adapter = new PrismaMariaDb({
  host,
  port,
  user,
  password,
  database,
  connectionLimit: 5,
  connectTimeout: 60000,
  // ssl: {
  //   ca: fs.readFileSync(
  //     path.join(process.cwd(), 'prisma', 'globalsignrootca.pem'),
  //     'utf8'
  //   ),
  // },
});

const prisma = new PrismaClient({ adapter });

export { prisma };
