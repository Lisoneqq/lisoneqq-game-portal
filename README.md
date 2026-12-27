# Lisoneqq Game Portal — Three.js & WebGL Oyun Dizini

Three.js ve WebGL ile geliştirilmiş (insan yapımı veya yapay zeka destekli) web oyunlarını tek bir vitrinde toplayan, filtreleyen ve tarayıcı içinde veya harici sekmede oynatan modern oyun portalı.

## Özellikler
- **Modern Koyu Tema Vitrin:** Anlık arama, kategori filtreleri (`Aksiyon`, `Yarış`, `Bulmaca`, `Simülasyon`, `Deneysel`), kaynak filtresi (`Tümü` / `Sadece AI Yapımı` / `İnsan Yapımı`) ve sıralama (`En Yeni` / `En Çok Oynanan`).
- **Gömülü & Harici Oynatma:** `allow_embed` destekli oyunlar tam ekran destekli modal `<iframe>` içinde, diğerleri yeni sekmede açılır; her oynatmada tıklanma sayacı artar.
- **Oyun Önerme Formu:** Ziyaretçilerin gönderdiği oyunlar `pending` (taslak) olarak moderasyon kuyruğuna düşer.
- **Gizli Admin Paneli (`/admin`):** `ADMIN_KEY` doğrulamalı, tekli ve toplu onaylama (`Toplu Onayla`) destekli moderasyon arayüzü.
- **GitHub Otomatik Taslak Çekme (`npm run sync:github`):** `topic:threejs-game` etiketli repoları tarayıp yeni oyunları otomatik taslak olarak ekler.
- **Güvenlik:** `helmet` (CSP), `express-rate-limit`, sabit zamanlı `ADMIN_KEY` doğrulaması, kısıtlı CORS ve SSRF/girdi kontrolleri.

## Yerelde Kurulum
1. Bağımlılıkları yükleyin:
   ```bash
   npm install
   ```
2. `.env.example` dosyasını `.env` olarak kopyalayın ve güçlü bir `ADMIN_KEY` belirleyin:
   ```bash
   cp .env.example .env
   ```
3. MySQL servisini başlatın ve tabloyu + hazır oyun verilerini yükleyin:
   ```bash
   npm run db:init
   ```
4. Sunucuyu başlatın:
   ```bash
   npm start
   ```
   - Ana Portal: `http://localhost:3000`
   - Admin Paneli: `http://localhost:3000/admin`

## Bulutta Yayınlama (Render / Railway + Bulut MySQL)
Telefon veya farklı bilgisayarlar dahil her yerden aynı oyun verilerine erişebilmek için yerel XAMPP yerine bir **bulut MySQL** servisi (ör. Railway MySQL, Aiven MySQL veya TiDB Cloud) bağlayın:

1. Bulut MySQL servisinden aldığınız bağlantı adresini hosting panelinizde `DATABASE_URL` (ve gerekiyorsa `DB_SSL=true`) ortam değişkeni olarak tanımlayın.
2. Ayrıca `NODE_ENV=production`, güçlü bir `ADMIN_KEY` ve kendi alan adınız için `ALLOWED_ORIGINS=https://siteniz.com` değişkenlerini ekleyin.
3. İlk kurulumda bir kez `npm run db:init` çalıştırarak 50+ hazır oyunu bulut veritabanına aktarın, ardından servisi `npm start` ile başlatın.
