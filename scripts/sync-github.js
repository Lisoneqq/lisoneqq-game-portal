const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mysql = require('mysql2/promise');

const GITHUB_SEARCH_URL =
  'https://api.github.com/search/repositories?q=topic:threejs-game&sort=updated&order=desc&per_page=30';

const AI_TOPICS = new Set([
  'ai',
  'llm',
  'vibe-coding',
  'vibecoding',
  'ai-generated',
  'ai-game',
  'chatgpt',
  'claude',
  'gemini',
  'copilot',
  'openai',
]);

function normalizeUrl(raw) {
  if (!raw || typeof raw !== 'string') return null;
  let trimmed = raw.trim();
  if (!trimmed || /\s/.test(trimmed)) return null;
  if (!/^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(trimmed) && /^[a-zA-Z0-9-]+(\.[a-zA-Z0-9-]+)+/.test(trimmed)) {
    trimmed = `https://${trimmed}`;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return null;
    }
    return parsed.href.replace(/\/+$/, '');
  } catch {
    return null;
  }
}

function detectAiMade(topics) {
  if (!Array.isArray(topics)) return false;
  return topics.some((topic) => AI_TOPICS.has(String(topic).toLowerCase()));
}

function inferCategory(topics, description) {
  const haystack = `${(topics || []).join(' ')} ${description || ''}`.toLowerCase();

  if (/(racing|race|car|drift|rally|driving|yarış|araba)/.test(haystack)) {
    return 'Yarış';
  }
  if (/(puzzle|maze|cube|rubik|tetris|sudoku|chess|bulmaca|zeka)/.test(haystack)) {
    return 'Bulmaca';
  }
  if (/(simulat|flight|space|planet|sandbox|city|physics|simülasyon|uçuş)/.test(haystack)) {
    return 'Simülasyon';
  }
  if (/(action|shooter|fps|platformer|arcade|survival|combat|rpg|runner|aksiyon)/.test(haystack)) {
    return 'Aksiyon';
  }
  return 'Deneysel';
}

function formatTitle(repoName) {
  return String(repoName || 'Three.js Game')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase())
    .slice(0, 150);
}

async function fetchGithubRepos() {
  const headers = {
    Accept: 'application/vnd.github+json',
    'User-Agent': 'threejs-game-portal-sync/1.0',
    'X-GitHub-Api-Version': '2022-11-28',
  };

  const token = (process.env.GITHUB_TOKEN || '').trim();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(GITHUB_SEARCH_URL, { headers });
  const rateRemaining = response.headers.get('x-ratelimit-remaining');

  if (!response.ok) {
    const errorBody = await response.text();
    throw new Error(`GitHub API hatası (${response.status}): ${errorBody.slice(0, 300)}`);
  }

  const data = await response.json();
  return {
    items: Array.isArray(data.items) ? data.items : [],
    rateRemaining: rateRemaining !== null ? rateRemaining : 'bilinmiyor',
  };
}

async function runSync() {
  let pool;
  try {
    pool = mysql.createPool({
      host: process.env.DB_HOST || '127.0.0.1',
      port: Number(process.env.DB_PORT) || 3306,
      user: process.env.DB_USER || 'root',
      password: process.env.DB_PASSWORD || '',
      database: process.env.DB_NAME || 'threejs_portal',
      waitForConnections: true,
      connectionLimit: 5,
      charset: 'utf8mb4',
    });

    console.log('[GitHub Sync] threejs-game etiketli repolar çekiliyor...');
    const { items, rateRemaining } = await fetchGithubRepos();

    const [existingRows] = await pool.query(
      'SELECT github_url FROM games WHERE github_url IS NOT NULL'
    );
    const existingUrls = new Set(
      existingRows.map((row) => String(row.github_url).trim().replace(/\/+$/, '').toLowerCase())
    );

    let skippedNoHomepage = 0;
    let skippedDuplicate = 0;
    let insertedCount = 0;

    for (const repo of items) {
      const gameUrl = normalizeUrl(repo.homepage);
      if (!gameUrl) {
        skippedNoHomepage += 1;
        continue;
      }

      const githubUrl = normalizeUrl(repo.html_url);
      if (!githubUrl) {
        continue;
      }

      if (existingUrls.has(githubUrl.toLowerCase())) {
        skippedDuplicate += 1;
        continue;
      }

      const title = formatTitle(repo.name);
      const description = (repo.description || `${repo.full_name} Three.js web oyunu taslağı.`).trim();
      const thumbnailUrl = `https://opengraph.githubassets.com/1/${repo.full_name}`;
      if (gameUrl.length > 500 || githubUrl.length > 500 || thumbnailUrl.length > 500) {
        skippedNoHomepage += 1;
        continue;
      }
      const category = inferCategory(repo.topics, description);
      const isAiMade = detectAiMade(repo.topics);

      const [result] = await pool.execute(
        `INSERT IGNORE INTO games
          (title, description, game_url, github_url, thumbnail_url, category, is_ai_made, allow_embed, is_mobile_friendly, clicks, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, 0, 0, 0, 'pending')`,
        [title, description, gameUrl, githubUrl, thumbnailUrl, category, isAiMade]
      );

      if (result.affectedRows > 0) {
        insertedCount += 1;
        existingUrls.add(githubUrl.toLowerCase());
        console.log(
          `  [+] Taslak eklendi: ${title} | Kategori: ${category} | AI: ${isAiMade ? 'Evet' : 'Hayır'} | ${gameUrl}`
        );
      } else {
        skippedDuplicate += 1;
      }
    }

    console.log('\n[GitHub Sync Özeti]');
    console.log(`  Toplam çekilen repo       : ${items.length}`);
    console.log(`  Geçersiz/boş homepage     : ${skippedNoHomepage}`);
    console.log(`  Zaten kayıtlı (atlandı)   : ${skippedDuplicate}`);
    console.log(`  Yeni eklenen taslak (DB)  : ${insertedCount}`);
    console.log(`  Kalan API rate limit      : ${rateRemaining}`);
  } catch (err) {
    console.error('[GitHub Sync HATASI]', err.message);
    process.exitCode = 1;
  } finally {
    if (pool) {
      await pool.end();
    }
  }
}

runSync();
