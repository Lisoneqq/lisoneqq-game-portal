require('dotenv').config();
const crypto = require('crypto');
const path = require('path');
const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const { rateLimit } = require('express-rate-limit');
const mysql = require('mysql2/promise');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const IS_PRODUCTION = process.env.NODE_ENV === 'production';
const ADMIN_KEY = (process.env.ADMIN_KEY || '').trim();
const ADMIN_KEY_HASH = ADMIN_KEY ? crypto.createHash('sha256').update(ADMIN_KEY).digest() : null;

const ALLOWED_CATEGORIES = ['Aksiyon', 'Yarış', 'Bulmaca', 'Simülasyon', 'Deneysel'];
const ALLOWED_ORIGINS = String(process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((s) => s.trim())
  .filter(Boolean);

app.disable('x-powered-by');
app.set('trust proxy', Number(process.env.TRUST_PROXY) || 1);

function createPoolConfig() {
  const sslEnabled = String(process.env.DB_SSL || '').toLowerCase() === 'true';
  const databaseUrl = (process.env.DATABASE_URL || process.env.MYSQL_URL || '').trim();

  if (databaseUrl) {
    return {
      uri: databaseUrl,
      waitForConnections: true,
      connectionLimit: 10,
      queueLimit: 0,
      charset: 'utf8mb4',
      ...(sslEnabled ? { ssl: { rejectUnauthorized: true } } : {}),
    };
  }

  return {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'threejs_portal',
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    charset: 'utf8mb4',
    ...(sslEnabled ? { ssl: { rejectUnauthorized: true } } : {}),
  };
}

const pool = mysql.createPool(createPoolConfig());

// Güvenlik başlıkları (CSP dahil - inline script kapalı)
app.use(
  helmet({
    crossOriginEmbedderPolicy: false,
    crossOriginResourcePolicy: { policy: 'cross-origin' },
    referrerPolicy: { policy: 'no-referrer' },
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'"],
        imgSrc: ["'self'", 'data:', 'https:'],
        connectSrc: ["'self'"],
        frameSrc: ['https:', 'http:'],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        frameAncestors: ["'self'"],
      },
    },
  })
);

// Kısıtlı CORS yapılandırması
app.use(
  cors({
    origin(origin, callback) {
      if (!origin) {
        return callback(null, true);
      }
      if (ALLOWED_ORIGINS.length > 0) {
        return callback(null, ALLOWED_ORIGINS.includes(origin));
      }
      if (IS_PRODUCTION) {
        return callback(null, false);
      }
      const isLocalOrigin =
        origin === 'null' ||
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/i.test(origin);
      return callback(null, isLocalOrigin);
    },
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'x-admin-key'],
  })
);

app.use(express.json({ limit: '50kb' }));

// Sağlık kontrolü (Railway / Render vb. platformlar için)
app.get('/health', (req, res) => {
  res.json({ ok: true });
});

// Admin paneli doğrudan URL üzerinden erişilir ve arama motorlarına kapalıdır
app.get(['/admin', '/admin.html'], (req, res) => {
  if (req.path === '/admin/') {
    return res.redirect(301, '/admin');
  }
  res.setHeader('X-Robots-Tag', 'noindex, nofollow');
  return res.sendFile(path.join(__dirname, 'public', 'admin.html'));
});

app.use(express.static(path.join(__dirname, 'public')));

// Rate limit katmanları
const apiLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 200,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Çok fazla istek gönderildi. Lütfen biraz bekleyin.' },
});

const submitLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Çok sık oyun önerisi gönderdiniz. Lütfen 15 dakika sonra tekrar deneyin.' },
});

const clickLimiter = rateLimit({
  windowMs: 60 * 1000,
  limit: 60,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Çok hızlı tıklama isteği gönderildi.' },
});

const adminLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: 'draft-7',
  legacyHeaders: false,
  message: { error: 'Çok fazla admin isteği. Lütfen daha sonra tekrar deneyin.' },
});

function isPrivateOrLocalHostname(hostname) {
  const host = String(hostname || '').toLowerCase().trim();
  if (!host) return true;
  if (
    host === 'localhost' ||
    host === '0.0.0.0' ||
    host === '::1' ||
    host === '[::1]' ||
    host.endsWith('.local') ||
    host.endsWith('.internal')
  ) {
    return true;
  }
  if (/^127\./.test(host)) return true;
  if (/^10\./.test(host)) return true;
  if (/^192\.168\./.test(host)) return true;
  if (/^169\.254\./.test(host)) return true;
  if (/^172\.(1[6-9]|2\d|3[0-1])\./.test(host)) return true;
  return false;
}

function isValidPublicHttpUrl(value) {
  if (!value || typeof value !== 'string') return false;
  try {
    const parsed = new URL(value.trim());
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return false;
    if (isPrivateOrLocalHostname(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

function toBool(value, fallback = false) {
  if (typeof value === 'boolean') return value;
  if (typeof value === 'number') return value === 1;
  if (typeof value === 'string') {
    const normalized = value.trim().toLowerCase();
    if (normalized === 'true' || normalized === '1' || normalized === 'on') return true;
    if (normalized === 'false' || normalized === '0' || normalized === 'off') return false;
  }
  return fallback;
}

function normalizeGame(row) {
  return {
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
    status: row.status,
    created_at: row.created_at,
  };
}

function isAdminRequest(req) {
  if (!ADMIN_KEY_HASH) return false;
  const provided = String(req.headers['x-admin-key'] || '').trim();
  if (!provided) return false;
  const providedHash = crypto.createHash('sha256').update(provided).digest();
  return crypto.timingSafeEqual(providedHash, ADMIN_KEY_HASH);
}

function requireAdmin(req, res, next) {
  if (!ADMIN_KEY_HASH) {
    return res.status(503).json({
      error: 'Admin anahtarı yapılandırılmamış. Sunucuda ADMIN_KEY ortam değişkenini ayarlayın.',
    });
  }
  if (!isAdminRequest(req)) {
    return res.status(401).json({ error: 'Yetkisiz işlem. Geçerli Admin Anahtarı gerekli.' });
  }
  return next();
}

const gamesRouter = express.Router();
gamesRouter.use(apiLimiter);

// GET /api/games/admin/verify
gamesRouter.get('/admin/verify', adminLimiter, requireAdmin, (req, res) => {
  res.json({ ok: true, message: 'Admin anahtarı doğrulandı.' });
});

// GET /api/games/stats
gamesRouter.get('/stats', async (req, res, next) => {
  try {
    const [rows] = await pool.query(`
      SELECT
        SUM(CASE WHEN status = 'approved' THEN 1 ELSE 0 END) AS approved,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) AS pending,
        SUM(CASE WHEN status = 'approved' AND is_ai_made = 1 THEN 1 ELSE 0 END) AS aiMade,
        COALESCE(SUM(CASE WHEN status = 'approved' THEN clicks ELSE 0 END), 0) AS totalClicks
      FROM games
    `);

    const stats = rows[0] || {};
    const payload = {
      approved: Number(stats.approved) || 0,
      aiMade: Number(stats.aiMade) || 0,
      totalClicks: Number(stats.totalClicks) || 0,
    };
    if (isAdminRequest(req)) {
      payload.pending = Number(stats.pending) || 0;
    }
    res.json(payload);
  } catch (err) {
    next(err);
  }
});

// GET /api/games
gamesRouter.get(
  '/',
  (req, res, next) => {
    const requestedStatus = String(req.query.status || 'approved').trim().toLowerCase();
    if (requestedStatus === 'pending' || requestedStatus === 'all') {
      return adminLimiter(req, res, () => requireAdmin(req, res, next));
    }
    return next();
  },
  async (req, res, next) => {
    try {
      const search = String(req.query.search || '').trim().slice(0, 100);
      const category = String(req.query.category || '').trim();
      const source = String(req.query.source || 'all').trim().toLowerCase();
      const sort = String(req.query.sort || 'newest').trim().toLowerCase();
      const status = String(req.query.status || 'approved').trim().toLowerCase();

      const conditions = [];
      const params = [];

      if (status === 'pending' || status === 'approved') {
        conditions.push('status = ?');
        params.push(status);
      } else if (status !== 'all') {
        conditions.push('status = ?');
        params.push('approved');
      }

      if (search) {
        conditions.push('(title LIKE ? OR description LIKE ?)');
        const likeTerm = `%${search}%`;
        params.push(likeTerm, likeTerm);
      }

      if (category && category !== 'Tümü') {
        conditions.push('category = ?');
        params.push(category);
      }

      if (source === 'ai') {
        conditions.push('is_ai_made = 1');
      } else if (source === 'human') {
        conditions.push('is_ai_made = 0');
      }

      const whereClause = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
      const orderBy =
        sort === 'popular'
          ? 'ORDER BY clicks DESC, created_at DESC, id DESC'
          : 'ORDER BY created_at DESC, id DESC';

      const [rows] = await pool.query(
        `SELECT * FROM games ${whereClause} ${orderBy} LIMIT 500`,
        params
      );
      res.json({
        games: rows.map(normalizeGame),
        total: rows.length,
      });
    } catch (err) {
      next(err);
    }
  }
);

// POST /api/games (Kullanıcı oyun önerisi -> status='pending')
gamesRouter.post('/', submitLimiter, async (req, res, next) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const title = String(body.title || '').trim();
    const description = String(body.description || '').trim();
    const gameUrl = String(body.game_url || '').trim();
    const rawGithubUrl = String(body.github_url || '').trim();
    const rawThumbnailUrl = String(body.thumbnail_url || '').trim();
    const rawCategory = String(body.category || 'Deneysel').trim();

    if (title.length < 2 || title.length > 150) {
      return res.status(400).json({ error: 'Oyun adı 2 ile 150 karakter arasında olmalıdır.' });
    }
    if (description.length < 10 || description.length > 2000) {
      return res.status(400).json({ error: 'Açıklama 10 ile 2000 karakter arasında olmalıdır.' });
    }
    if (!isValidPublicHttpUrl(gameUrl) || gameUrl.length > 500) {
      return res.status(400).json({
        error: 'Geçerli ve herkese açık bir oyun URL adresi (http/https, maks 500 karakter) girin.',
      });
    }

    let githubUrl = null;
    if (rawGithubUrl) {
      if (!isValidPublicHttpUrl(rawGithubUrl) || rawGithubUrl.length > 500) {
        return res.status(400).json({ error: 'GitHub URL adresi geçersiz veya 500 karakterden uzun.' });
      }
      githubUrl = rawGithubUrl.replace(/\/+$/, '');
    }

    let thumbnailUrl = '';
    if (rawThumbnailUrl) {
      if (!isValidPublicHttpUrl(rawThumbnailUrl) || rawThumbnailUrl.length > 500) {
        return res.status(400).json({ error: 'Kapak görseli URL adresi geçersiz veya 500 karakterden uzun.' });
      }
      thumbnailUrl = rawThumbnailUrl;
    }

    const category = ALLOWED_CATEGORIES.includes(rawCategory) ? rawCategory : 'Deneysel';
    const isAiMade = toBool(body.is_ai_made, false);
    const allowEmbed = toBool(body.allow_embed, false);
    const isMobileFriendly = toBool(body.is_mobile_friendly, false);

    const [result] = await pool.execute(
      `INSERT INTO games
        (title, description, game_url, github_url, thumbnail_url, category, is_ai_made, allow_embed, is_mobile_friendly, clicks, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending')`,
      [title, description, gameUrl, githubUrl, thumbnailUrl, category, isAiMade, allowEmbed, isMobileFriendly]
    );

    const [createdRows] = await pool.execute('SELECT * FROM games WHERE id = ?', [result.insertId]);
    res.status(201).json({
      message: 'Oyun öneriniz alındı. Admin onayından sonra dizinde yayınlanacaktır.',
      game: normalizeGame(createdRows[0]),
    });
  } catch (err) {
    if (err && err.code === 'ER_DUP_ENTRY') {
      return res.status(409).json({ error: 'Bu GitHub reposu zaten sistemde kayıtlı.' });
    }
    next(err);
  }
});

// POST /api/games/:id/click (Yalnızca yayındaki oyunlar için)
gamesRouter.post('/:id/click', clickLimiter, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Geçersiz oyun ID.' });
    }

    const [result] = await pool.execute(
      "UPDATE games SET clicks = clicks + 1 WHERE id = ? AND status = 'approved'",
      [id]
    );
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Oyun bulunamadı.' });
    }

    const [rows] = await pool.execute('SELECT id, clicks FROM games WHERE id = ?', [id]);
    res.json({ id: rows[0].id, clicks: Number(rows[0].clicks) });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/games/approve-all (Admin)
gamesRouter.patch('/approve-all', adminLimiter, requireAdmin, async (req, res, next) => {
  try {
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    let result;

    if (Array.isArray(body.ids)) {
      if (body.ids.length > 200) {
        return res.status(400).json({ error: 'Tek seferde en fazla 200 oyun onaylanabilir.' });
      }
      const ids = body.ids
        .map((val) => Number(val))
        .filter((id) => Number.isInteger(id) && id > 0);
      if (!ids.length) {
        return res.status(400).json({ error: 'Onaylanacak geçerli oyun ID listesi gönderilmedi.' });
      }
      const placeholders = ids.map(() => '?').join(', ');
      [result] = await pool.execute(
        `UPDATE games SET status = 'approved' WHERE status = 'pending' AND id IN (${placeholders})`,
        ids
      );
    } else {
      [result] = await pool.execute("UPDATE games SET status = 'approved' WHERE status = 'pending'");
    }

    const approvedCount = Number(result.affectedRows) || 0;
    res.json({
      message: `${approvedCount} oyun toplu olarak onaylandı ve yayına alındı.`,
      approvedCount,
    });
  } catch (err) {
    next(err);
  }
});

// PATCH /api/games/:id/approve (Admin)
gamesRouter.patch('/:id/approve', adminLimiter, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Geçersiz oyun ID.' });
    }

    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const updates = ["status = 'approved'"];
    const params = [];

    if (typeof body.category === 'string' && ALLOWED_CATEGORIES.includes(body.category)) {
      updates.push('category = ?');
      params.push(body.category);
    }
    if (typeof body.is_ai_made !== 'undefined') {
      updates.push('is_ai_made = ?');
      params.push(toBool(body.is_ai_made));
    }
    if (typeof body.allow_embed !== 'undefined') {
      updates.push('allow_embed = ?');
      params.push(toBool(body.allow_embed));
    }
    if (typeof body.is_mobile_friendly !== 'undefined') {
      updates.push('is_mobile_friendly = ?');
      params.push(toBool(body.is_mobile_friendly));
    }

    params.push(id);
    const [result] = await pool.execute(`UPDATE games SET ${updates.join(', ')} WHERE id = ?`, params);

    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Oyun bulunamadı.' });
    }

    const [rows] = await pool.execute('SELECT * FROM games WHERE id = ?', [id]);
    res.json({ message: 'Oyun onaylandı ve yayına alındı.', game: normalizeGame(rows[0]) });
  } catch (err) {
    next(err);
  }
});

// DELETE /api/games/:id (Admin)
gamesRouter.delete('/:id', adminLimiter, requireAdmin, async (req, res, next) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      return res.status(400).json({ error: 'Geçersiz oyun ID.' });
    }

    const [result] = await pool.execute('DELETE FROM games WHERE id = ?', [id]);
    if (result.affectedRows === 0) {
      return res.status(404).json({ error: 'Oyun bulunamadı.' });
    }

    res.json({ message: 'Oyun silindi.', id });
  } catch (err) {
    next(err);
  }
});

app.use('/api/games', gamesRouter);

app.use('/api', (req, res) => {
  res.status(404).json({ error: 'API uç noktası bulunamadı.' });
});

app.use((err, req, res, next) => {
  console.error('[SUNUCU HATASI]', err);
  if (err && err.type === 'entity.parse.failed') {
    return res.status(400).json({ error: 'Geçersiz JSON verisi gönderildi.' });
  }
  if (err && err.code === 'ECONNREFUSED') {
    return res.status(503).json({ error: 'MySQL veritabanına bağlanılamıyor. XAMPP üzerinden MySQL servisini başlatın.' });
  }
  if (err && err.code === 'ER_BAD_DB_ERROR') {
    return res.status(500).json({ error: 'Veritabanı bulunamadı. phpMyAdmin üzerinden schema.sql dosyasını içe aktarın.' });
  }
  if (err && err.code === 'ER_NO_SUCH_TABLE') {
    return res.status(500).json({ error: 'games tablosu bulunamadı. schema.sql dosyasını içe aktarın.' });
  }
  if (err && err.code === 'ER_ACCESS_DENIED_ERROR') {
    return res.status(500).json({ error: 'MySQL kullanıcı adı veya şifresi hatalı. .env dosyasını kontrol edin.' });
  }
  res.status(500).json({ error: 'Sunucu tarafında beklenmeyen bir hata oluştu.' });
});

async function startServer() {
  if (!ADMIN_KEY_HASH) {
    console.warn('[GÜVENLİK UYARISI] ADMIN_KEY ayarlanmamış! Admin uç noktaları 503 döndürecek.');
  }
  try {
    const conn = await pool.getConnection();
    conn.release();
    console.log(`[MySQL] Veritabanına bağlanıldı: ${process.env.DB_NAME || 'threejs_portal'}`);
  } catch (err) {
    console.error('[MySQL] Bağlantı hatası! Veritabanı servisini ve .env ayarlarını kontrol edin:', err.message);
  }

  app.listen(PORT, () => {
    console.log(`[SUNUCU] Lisoneqq Game Portal çalışıyor: http://localhost:${PORT}`);
    console.log(`[ADMIN]  Admin Paneli: http://localhost:${PORT}/admin.html`);
  });
}

startServer();
