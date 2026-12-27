const fs = require('fs');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mysql = require('mysql2/promise');

async function exportStatic() {
  let pool;
  try {
    pool = mysql.createPool({
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'threejs_portal',
      charset: 'utf8mb4',
    });

    const [rows] = await pool.query(
      "SELECT * FROM games WHERE status = 'approved' ORDER BY created_at DESC, id DESC"
    );

    const games = rows.map((row) => ({
      id: row.id,
      title: row.title,
      description: row.description,
      game_url: row.game_url,
      github_url: row.github_url,
      thumbnail_url: row.thumbnail_url,
      category: row.category,
      is_ai_made: Boolean(row.is_ai_made),
      allow_embed: Boolean(row.allow_embed),
      is_mobile_friendly: Boolean(row.is_mobile_friendly),
      clicks: Number(row.clicks) || 0,
      status: 'approved',
      created_at: row.created_at,
    }));

    const outPath = path.resolve(__dirname, '../public/games.json');
    fs.writeFileSync(outPath, JSON.stringify({ games, total: games.length }, null, 2), 'utf8');
    console.log(`[Static Export] ${games.length} onaylı oyun public/games.json dosyasına yazıldı.`);
  } catch (err) {
    console.error('[Static Export HATASI]', err.message);
    process.exitCode = 1;
  } finally {
    if (pool) await pool.end();
  }
}

exportStatic();
