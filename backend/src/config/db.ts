import 'dotenv/config';
import mysql from 'mysql2/promise';

const dbPort = Number(process.env.DB_PORT ?? 3306);
const useDbSsl = process.env.DB_SSL?.trim().toLowerCase() === 'true';

export const pool = mysql.createPool({
  host: process.env.DB_HOST ?? 'localhost',
  port: Number.isFinite(dbPort) ? dbPort : 3306,
  user: process.env.DB_USER ?? 'root',
  password: process.env.DB_PASSWORD ?? '',
  database: process.env.DB_NAME ?? 'eventflow_db',
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  decimalNumbers: true,
  ...(useDbSsl ? { ssl: { rejectUnauthorized: false } } : {}),
});

export async function testDatabaseConnection(): Promise<void> {
  const connection = await pool.getConnection();
  try {
    await connection.ping();
  } finally {
    connection.release();
  }
}
