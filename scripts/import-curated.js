const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../.env') });
const mysql = require('mysql2/promise');

const CURATED_GAMES = [
  // Popüler Web Oyunları (Harici link / iframe dışı açılış)
  {
    title: 'Slow Roads',
    description:
      'Prosedürel olarak oluşturulan sonsuz yollarda farklı mevsim, hava durumu ve biyomlarda rahatlatıcı 3D sürüş deneyimi.',
    game_url: 'https://slowroads.io/',
    github_url: null,
    thumbnail_url: 'https://images.unsplash.com/photo-1500530855697-b586d89ba3ee?auto=format&fit=crop&w=900&q=80',
    category: 'Simülasyon',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: true,
  },
  {
    title: 'PolyTrack',
    description:
      'TrackMania esintili, düşük poligonlu yüksek hızlı yarış ve kendi pistini tasarlama (level editor) oyunu.',
    game_url: 'https://kodub.itch.io/polytrack',
    github_url: null,
    thumbnail_url: 'https://images.unsplash.com/photo-1511919884226-fd3cad34687c?auto=format&fit=crop&w=900&q=80',
    category: 'Yarış',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: false,
  },
  {
    title: 'Krunker.io',
    description:
      'Düşük gecikmeli rekabetçi çok oyunculu tarayıcı FPS oyunu. Topluluk haritaları ve mod desteğiyle dünyaca ünlü WebGL klasiği.',
    game_url: 'https://krunker.io/',
    github_url: null,
    thumbnail_url: 'https://images.unsplash.com/photo-1542751371-adc38448a05e?auto=format&fit=crop&w=900&q=80',
    category: 'Aksiyon',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: true,
  },
  {
    title: 'Coastal World',
    description:
      'Merci-Michel tarafından Three.js shader ve su efektleriyle geliştirilmiş atmosferik kıyı dünyası keşif deneyimi.',
    game_url: 'https://coastalworld.com/',
    github_url: null,
    thumbnail_url: 'https://images.unsplash.com/photo-1507525428034-b723cf961d3e?auto=format&fit=crop&w=900&q=80',
    category: 'Deneysel',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: true,
  },
  {
    title: 'Ev.io',
    description:
      'Halo esintili fütüristik arenalarda hızlı refleks ve hareket mekanikleri sunan çok oyunculu 3D tarayıcı nişancı oyunu.',
    game_url: 'https://ev.io/',
    github_url: null,
    thumbnail_url: 'https://images.unsplash.com/photo-1552820728-8b83bb6b773f?auto=format&fit=crop&w=900&q=80',
    category: 'Aksiyon',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: false,
  },
  {
    title: 'Kour.io',
    description:
      'Tarayıcıda indirmeden oynanan, farklı sınıflar ve haritalar içeren hızlı tempolu çok oyunculu 3D FPS oyunu.',
    game_url: 'https://kour.io/',
    github_url: null,
    thumbnail_url: 'https://images.unsplash.com/photo-1511512578047-dfb367046420?auto=format&fit=crop&w=900&q=80',
    category: 'Aksiyon',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: true,
  },
  {
    title: 'GeoFS (Uçuş Simülatörü)',
    description:
      'Tarayıcıda kurulumsuz çalışan çok oyunculu 3D uçuş simülatörü. Cessna, Boeing, Airbus, F-16 ve planör dahil 30+ hava aracından istediğinizi seçip dünya haritasında uçabilirsiniz.',
    game_url: 'https://www.geo-fs.com/geofs.php',
    github_url: null,
    thumbnail_url: 'https://images.unsplash.com/photo-1436491865332-7a61a109cc05?auto=format&fit=crop&w=900&q=80',
    category: 'Simülasyon',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: true,
  },
  {
    title: 'Strafes.io',
    description:
      'Tarayıcıda indirmeden oynanan, surf, bhop (bunny hop) ve roket zıplama mekaniklerine odaklı 3D çok oyunculu hareket ve hız oyunu.',
    game_url: 'https://strafes.io/',
    github_url: null,
    thumbnail_url: 'https://images.unsplash.com/photo-1550745165-9bc0b252726f?auto=format&fit=crop&w=900&q=80',
    category: 'Aksiyon',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: false,
  },
  {
    title: 'Deadshot.io',
    description:
      'Farklı silah sınıfları, kayma mekanikleri ve hızlı maç modlarıyla tarayıcıda akıcı çalışan rekabetçi çok oyunculu 3D FPS oyunu.',
    game_url: 'https://deadshot.io/',
    github_url: null,
    thumbnail_url: 'https://images.unsplash.com/photo-1538481199705-c710c4e965fc?auto=format&fit=crop&w=900&q=80',
    category: 'Aksiyon',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: true,
  },
  {
    title: 'Endless Skies',
    description:
      'Planör ve jet dahil farklı uçaklarla prosedürel bulutların ve manzaraların üzerinde süzülebildiğiniz, reklamsız ve rahatlatıcı 3D uçuş oyunu.',
    game_url: 'https://endlessskies.io/',
    github_url: null,
    thumbnail_url: 'https://images.unsplash.com/photo-1517976487492-5750f3195933?auto=format&fit=crop&w=900&q=80',
    category: 'Simülasyon',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: true,
  },
  {
    title: 'Earth (Modded) — Spawn.co',
    description:
      'Spawn.co üzerinde çalışan, 1:1 gerçek dünya haritasını yapay zeka ile anlık modlayabileceğiniz (araçlar, engeller, mini oyunlar ekleyebileceğiniz) çok oyunculu 3D sandbox simülasyonu.',
    game_url: 'https://www.spawn.co/@spawn/earth-modded',
    github_url: null,
    thumbnail_url: 'https://images.unsplash.com/photo-1451187580459-43490279c0fa?auto=format&fit=crop&w=900&q=80',
    category: 'Simülasyon',
    is_ai_made: true,
    allow_embed: false,
    is_mobile_friendly: true,
  },

  // GitHub Yüksek Yıldızlı / Popüler Açık Kaynak Three.js Oyunları
  {
    title: 'Server Survival',
    description:
      'Bulut mimarisini ve ölçeklemeyi öğreten 3D kule savunma (tower defense) oyunu. Altyapı kurun ve yoğun trafiğe karşı hayatta kalın.',
    game_url: 'https://pshenok.github.io/server-survival/',
    github_url: 'https://github.com/pshenok/server-survival',
    thumbnail_url: 'https://opengraph.githubassets.com/1/pshenok/server-survival',
    category: 'Simülasyon',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: false,
  },
  {
    title: 'LEONIDA (Open-World Sandbox)',
    description:
      'Three.js ve Rapier fizik motoruyla tarayıcıda çalışan GTA VI esintili açık dünya aksiyon sandbox projesi.',
    game_url: 'https://bridge-mind.github.io/leonida/',
    github_url: 'https://github.com/bridge-mind/leonida',
    thumbnail_url: 'https://opengraph.githubassets.com/1/bridge-mind/leonida',
    category: 'Aksiyon',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: false,
  },
  {
    title: 'Claude of Tanks',
    description:
      'Çok ajanlı yapay zeka desteğiyle Three.js ve Vite üzerinde geliştirilen, 300+ araçlı World of Tanks tarzı zırhlı savaş simülatörü.',
    game_url: 'https://cot.kevinliu.studio',
    github_url: 'https://github.com/Kevin-Liu-01/Claude-of-Tanks',
    thumbnail_url: 'https://opengraph.githubassets.com/1/Kevin-Liu-01/Claude-of-Tanks',
    category: 'Aksiyon',
    is_ai_made: true,
    allow_embed: false,
    is_mobile_friendly: true,
  },
  {
    title: 'Dino 3D',
    description:
      'Google Chrome T-Rex koşu oyununun Three.js ve voksel estetiğiyle hazırlanmış 3D WebGL yorumu.',
    game_url: 'https://priler.github.io/dino3d/',
    github_url: 'https://github.com/Priler/dino3d',
    thumbnail_url: 'https://opengraph.githubassets.com/1/Priler/dino3d',
    category: 'Aksiyon',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: true,
  },
  {
    title: 'CubeRun',
    description:
      'React Three Fiber ile geliştirilmiş, neon küp engellerinden sıyrılarak ilerlediğiniz hızlı refleks oyunu.',
    game_url: 'https://cuberun.adamkarlsten.com/',
    github_url: 'https://github.com/akarlsten/cuberun',
    thumbnail_url: 'https://opengraph.githubassets.com/1/akarlsten/cuberun',
    category: 'Aksiyon',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: false,
  },
  {
    title: 'Drone World',
    description:
      'Gerçek arazi yükseklik haritaları üzerinde drone uçurabildiğiniz 3D dünya haritası ve Three.js simülasyonu.',
    game_url: 'https://lab.openbloc.fr/droneWorld/',
    github_url: 'https://github.com/blaze33/droneWorld',
    thumbnail_url: 'https://opengraph.githubassets.com/1/blaze33/droneWorld',
    category: 'Simülasyon',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: false,
  },
  {
    title: 'Jungle Trail',
    description:
      'Sıfır harici doku/model ile her ağacı, shader efektini ve sesi kodla üreten prosedürel birinci şahıs orman deneyimi.',
    game_url: 'https://starknightt.github.io/jungle-trail/',
    github_url: 'https://github.com/StarKnightt/jungle-trail',
    thumbnail_url: 'https://opengraph.githubassets.com/1/StarKnightt/jungle-trail',
    category: 'Deneysel',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: false,
  },
  {
    title: 'Coro Solto FPS',
    description:
      'Yapay zeka desteğiyle Vanilla JavaScript ve Three.js kullanılarak üretilen 5 haritalı, 26 silahlı çok oyunculu tarayıcı FPS oyunu.',
    game_url: 'https://www.corosolto.com.br/',
    github_url: 'https://github.com/corosolto/client',
    thumbnail_url: 'https://opengraph.githubassets.com/1/corosolto/client',
    category: 'Aksiyon',
    is_ai_made: true,
    allow_embed: false,
    is_mobile_friendly: false,
  },
  {
    title: 'Third-Person Minecraft',
    description:
      'Doğrudan tarayıcıda çalışan, üçüncü şahıs kamera açısına sahip Three.js tabanlı voksel blok dünyası.',
    game_url: 'https://third-person-mc.vercel.app/',
    github_url: 'https://github.com/hexianWeb/Third-Person-MC',
    thumbnail_url: 'https://opengraph.githubassets.com/1/hexianWeb/Third-Person-MC',
    category: 'Simülasyon',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: false,
  },
  {
    title: 'NotBlox Online',
    description:
      'Three.js, Node.js ve Rapier fizik motoruyla yapılmış araçlı, çok oyunculu Roblox tarzı 3D dünya oyunu.',
    game_url: 'https://www.notblox.online/',
    github_url: 'https://github.com/iErcann/NotBlox',
    thumbnail_url: 'https://opengraph.githubassets.com/1/iErcann/NotBlox',
    category: 'Simülasyon',
    is_ai_made: false,
    allow_embed: false,
    is_mobile_friendly: false,
  },
  {
    title: 'SlashSaber',
    description:
      'Ritim oyunlarından esinlenen, Three.js ve Vue ile hazırlanmış sonsuz 3D blok kesme arcade oyunu.',
    game_url: 'https://honzaap.github.io/SlashSaber/',
    github_url: 'https://github.com/honzaap/SlashSaber',
    thumbnail_url: 'https://opengraph.githubassets.com/1/honzaap/SlashSaber',
    category: 'Aksiyon',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: false,
  },
  {
    title: 'Beachy Beachy Ball',
    description:
      'Renkli yaz temalı parkurlarda plaj topunu yuvarlayıp bitiş çizgisine ulaştırmaya çalıştığınız 3D macera oyunu.',
    game_url: 'https://beachybeachyball.michaelkolesidis.com/',
    github_url: 'https://github.com/michaelkolesidis/beachy-beachy-ball',
    thumbnail_url: 'https://opengraph.githubassets.com/1/michaelkolesidis/beachy-beachy-ball',
    category: 'Aksiyon',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: true,
  },
  {
    title: 'MineWorld 3D',
    description:
      'Masaüstü klavye/fare ve mobil dokunmatik kontrolleri destekleyen, saf JavaScript + Three.js voksel keşif oyunu.',
    game_url: 'https://evedensity.github.io/MineWorld/',
    github_url: 'https://github.com/EVEDensity/MineWorld',
    thumbnail_url: 'https://opengraph.githubassets.com/1/EVEDensity/MineWorld',
    category: 'Simülasyon',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: true,
  },
  {
    title: 'ZigZag 3D',
    description:
      'React Three Fiber ile geliştirilmiş, tek dokunuşla duvarda zigzag çizerek ilerlediğiniz hiper-gündelik 3D koşu oyunu.',
    game_url: 'https://zigzag.michaelkolesidis.com/',
    github_url: 'https://github.com/michaelkolesidis/zigzag',
    thumbnail_url: 'https://opengraph.githubassets.com/1/michaelkolesidis/zigzag',
    category: 'Bulmaca',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: true,
  },
  {
    title: 'Decay 3D FPS',
    description:
      'Değişen bir 3D dünyada canavar dalgalarına karşı savaştığınız, hızlı silah mekaniklerine sahip hayatta kalma FPS oyunu.',
    game_url: 'https://decay-psi.vercel.app/',
    github_url: 'https://github.com/RealAbdurRehman/decay',
    thumbnail_url: 'https://opengraph.githubassets.com/1/RealAbdurRehman/decay',
    category: 'Aksiyon',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: false,
  },
  {
    title: 'Pillar Valley',
    description:
      'Expo ve Three.js ile geliştirilmiş, platformlar arası çalışan minimalist zamanlama ve refleks oyunu.',
    game_url: 'https://pillarvalley.expo.app/',
    github_url: 'https://github.com/EvanBacon/pillar-valley',
    thumbnail_url: 'https://opengraph.githubassets.com/1/EvanBacon/pillar-valley',
    category: 'Bulmaca',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: true,
  },
  {
    title: 'Three.js Racing',
    description:
      'Tarayıcıda akıcı 3D grafiklerle turlayabileceğiniz sade ve hızlı bir Three.js yarış oyunu.',
    game_url: 'https://leslieyip02.github.io/racing/',
    github_url: 'https://github.com/leslieyip02/racing',
    thumbnail_url: 'https://opengraph.githubassets.com/1/leslieyip02/racing',
    category: 'Yarış',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: false,
  },
  {
    title: 'Rock Paper Scissors 3D',
    description:
      'Klasik taş-kağıt-makas oyununun Three.js ile 3 boyutlu animasyonlarla yeniden tasarlanmış tarayıcı sürümü.',
    game_url: 'https://rockpaperscissors3d.michaelkolesidis.com/',
    github_url: 'https://github.com/michaelkolesidis/rock-paper-scissors-3d',
    thumbnail_url: 'https://opengraph.githubassets.com/1/michaelkolesidis/rock-paper-scissors-3d',
    category: 'Bulmaca',
    is_ai_made: false,
    allow_embed: true,
    is_mobile_friendly: true,
  },
];

function normalizeKey(url) {
  return String(url || '').trim().replace(/\/+$/, '').toLowerCase();
}

async function main() {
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

    const [rows] = await pool.query('SELECT game_url, github_url FROM games');
    const existingGameUrls = new Set(rows.map((r) => normalizeKey(r.game_url)));
    const existingGithubUrls = new Set(
      rows.filter((r) => r.github_url).map((r) => normalizeKey(r.github_url))
    );

    let inserted = 0;
    let skipped = 0;

    for (const game of CURATED_GAMES) {
      const gameKey = normalizeKey(game.game_url);
      const ghKey = game.github_url ? normalizeKey(game.github_url) : null;

      if (existingGameUrls.has(gameKey) || (ghKey && existingGithubUrls.has(ghKey))) {
        skipped += 1;
        continue;
      }

      const [result] = await pool.execute(
        `INSERT IGNORE INTO games
          (title, description, game_url, github_url, thumbnail_url, category, is_ai_made, allow_embed, is_mobile_friendly, clicks, status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, 'pending')`,
        [
          game.title,
          game.description,
          game.game_url,
          game.github_url,
          game.thumbnail_url,
          game.category,
          game.is_ai_made,
          game.allow_embed,
          game.is_mobile_friendly,
        ]
      );

      if (result.affectedRows > 0) {
        inserted += 1;
        existingGameUrls.add(gameKey);
        if (ghKey) existingGithubUrls.add(ghKey);
        console.log(
          `  [+] Eklendi: ${game.title} [${game.category}] AI=${game.is_ai_made ? 'Evet' : 'Hayır'} Embed=${game.allow_embed ? 'Evet' : 'Hayır'}`
        );
      } else {
        skipped += 1;
      }
    }

    console.log('\n[Seçkin Oyun İçe Aktarma Özeti]');
    console.log(`  Listedeki toplam oyun     : ${CURATED_GAMES.length}`);
    console.log(`  Zaten kayıtlı (atlandı)   : ${skipped}`);
    console.log(`  Yeni eklenen taslak (DB)  : ${inserted}`);
  } catch (err) {
    console.error('[HATA]', err.message);
    process.exitCode = 1;
  } finally {
    if (pool) await pool.end();
  }
}

main();
