const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mysql = require('mysql2/promise');

async function initDb() {
  const sslEnabled = String(process.env.DB_SSL || '').toLowerCase() === 'true';
  const databaseUrl = (process.env.DATABASE_URL || process.env.MYSQL_URL || '').trim();

  let connection;
  try {
    const rawSchema = fs.readFileSync(path.resolve(__dirname, '../schema.sql'), 'utf8');

    if (databaseUrl) {
      connection = await mysql.createConnection({
        uri: databaseUrl,
        multipleStatements: true,
        charset: 'utf8mb4',
        ...(sslEnabled ? { ssl: { rejectUnauthorized: true } } : {}),
      });

      // Bulut MySQL servislerinde veritabanı adı sağlayıcı tarafından belirlenir; CREATE DATABASE / USE satırlarını atla
      const cloudSql = rawSchema
        .replace(/CREATE\s+DATABASE[\s\S]*?;/gi, '')
        .replace(/USE\s+`?[a-zA-Z0-9_]+`?\s*;/gi, '');

      await connection.query(cloudSql);
    } else {
      connection = await mysql.createConnection({
        host: process.env.DB_HOST || '127.0.0.1',
        port: Number(process.env.DB_PORT) || 3306,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        multipleStatements: true,
        charset: 'utf8mb4',
        ...(sslEnabled ? { ssl: { rejectUnauthorized: true } } : {}),
      });

      await connection.query(rawSchema);
    }

    const [rows] = await connection.query('SELECT COUNT(*) AS total FROM games');
    console.log(`[DB Init] Tamamlandı. games tablosundaki toplam kayıt: ${rows[0].total}`);
  } catch (err) {
    console.error('[DB Init HATASI]', err.message);
    process.exitCode = 1;
  } finally {
    if (connection) {
      await connection.end();
    }
  }
}

initDb();
