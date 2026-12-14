const logError = require("./logError");
const { Pool } = require('pg');
const { readFile } = require('node:fs/promises');
const path = require('node:path');

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
pool.on('error', (err) => logError('PostgreSQL idle connection error', err));

async function initialize() {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL is required');

  const schema = await readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  const client = await pool.connect();
  try {
    await client.query('BEGIN');
    await client.query('SELECT pg_advisory_xact_lock(61923609)');
    await client.query(schema);
    await client.query('COMMIT');
  } catch (err) {
    await client.query('ROLLBACK');
    throw err;
  } finally {
    client.release();
  }
}

async function one(sql, values) {
  return (await pool.query(sql, values)).rows[0];
}

async function many(sql, values) {
  return (await pool.query(sql, values)).rows;
}

module.exports = { initialize, one, many, close: () => pool.end() };
