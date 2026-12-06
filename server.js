'use strict';
/**
 * Figurinhas Sonoras — site público para criar e votar figurinhas com som.
 * Express + SQLite (node:sqlite) + ffmpeg + yt-dlp.
 */
const express = require('express');
const multer = require('multer');
const { DatabaseSync } = require('node:sqlite');
const { execFile } = require('node:child_process');
const crypto = require('node:crypto');
const path = require('node:path');
const fs = require('node:fs');

// ---------- Configuração ----------
const PORT = Number(process.env.PORT) || 3000;
const DATA_DIR = process.env.DATA_DIR || path.join(__dirname, 'data');
const TMP_DIR = path.join(DATA_DIR, 'tmp');
const OUT_DIR = path.join(DATA_DIR, 'out');
const VOTING_HOURS = Number(process.env.VOTING_HOURS) || 48;
const MAX_CLIP_SECONDS = 10;
const MAX_UPLOAD_MB = 100;

const CATEGORIES = [
  { id: 'meme', label: 'Meme' },
  { id: 'bordao', label: 'Bordão' },
  { id: 'novela', label: 'Novela' },
  { id: 'anime', label: 'Anime' },
  { id: 'futebol', label: 'Futebol' },
  { id: 'bicho', label: 'Bicho' },
  { id: 'trend', label: 'Trend' },
  { id: 'outro', label: 'Outro' },
];
const CATEGORY_IDS = CATEGORIES.map((c) => c.id);

fs.mkdirSync(TMP_DIR, { recursive: true });
fs.mkdirSync(OUT_DIR, { recursive: true });

let ADMIN_PASSWORD = process.env.ADMIN_PASSWORD;
if (!ADMIN_PASSWORD) {
  ADMIN_PASSWORD = crypto.randomBytes(5).toString('hex');
  console.log(`\n[admin] ADMIN_PASSWORD não definida. Senha temporária: ${ADMIN_PASSWORD}\n`);
}

// ---------- Banco ----------
const db = new DatabaseSync(path.join(DATA_DIR, 'figurinhas.db'));
db.exec(`
  CREATE TABLE IF NOT EXISTS stickers (
    id TEXT PRIMARY KEY,
    author TEXT NOT NULL DEFAULT '',
    has_webp INTEGER NOT NULL DEFAULT 0,
    created_at INTEGER NOT NULL,
    status TEXT NOT NULL DEFAULT 'voting',
    votes INTEGER NOT NULL DEFAULT 0
  );
  CREATE TABLE IF NOT EXISTS votes (
    sticker_id TEXT NOT NULL,
    voter TEXT NOT NULL,
    created_at INTEGER NOT NULL,
    PRIMARY KEY (sticker_id, voter)
  );
`);
// Migrações (seguras para bancos criados pela versão anterior)
{
  const cols = db.prepare('PRAGMA table_info(stickers)').all().map((c) => c.name);
  if (!cols.includes('title')) db.exec("ALTER TABLE stickers ADD COLUMN title TEXT NOT NULL DEFAULT ''");
  if (!cols.includes('category')) db.exec("ALTER TABLE stickers ADD COLUMN category TEXT NOT NULL DEFAULT 'outro'");
  if (!cols.includes('plays')) db.exec('ALTER TABLE stickers ADD COLUMN plays INTEGER NOT NULL DEFAULT 0');
}

// ---------- Utilidades ----------
const ID_RE = /^[a-f0-9]{12,16}$/;

function run(cmd, args, timeout = 120000) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { timeout, maxBuffer: 20 * 1024 * 1024 }, (err, stdout, stderr) => {
      if (err) {
        err.stderr = stderr;
        return reject(err);
      }
      resolve(stdout);
    });
  });
}

// Uma fila só pro ffmpeg, pra o servidor não engasgar com vários envios ao mesmo tempo.
let chain = Promise.resolve();
function enqueue(fn) {
  const p = chain.then(() => fn());
  chain = p.catch(() => {});
  return p;
}

async function probe(file) {
  const out = await run('ffprobe', [
    '-v', 'error', '-select_streams', 'v:0',
    '-show_entries', 'stream=width,height:format=duration',
    '-of', 'json', file,
  ], 20000);
  const j = JSON.parse(out);
  return {
    duration: Number(j.format.duration),
    width: j.streams[0].width,
    height: j.streams[0].height,
  };
}

async function normalize(input, output) {
  await run('ffmpeg', [
    '-y', '-i', input, '-t', '180',
    '-vf', "scale=-2:'min(720,ih)'",
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '28', '-pix_fmt', 'yuv420p',
    '-c:a', 'aac', '-b:a', '96k',
    '-movflags', '+faststart', output,
  ], 240000);
}

function cleanAuthor(s) {
  return String(s || '').replace(/^@+/, '').replace(/[^A-Za-z0-9._]/g, '').slice(0, 30);
}

function cleanTitle(s) {
  // eslint-disable-next-line no-control-regex
  return String(s || '').replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
}

function parseCookies(req) {
  const out = {};
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim());
  }
  return out;
}

const buckets = new Map();
function limiter(name, max, windowMs = 3600e3) {
  return (req, res, next) => {
    const key = `${name}:${req.ip}`;
    const now = Date.now();
    let b = buckets.get(key);
    if (!b || b.reset < now) {
      b = { n: 0, reset: now + windowMs };
      buckets.set(key, b);
    }
    if (++b.n > max) {
      return res.status(429).json({ error: 'Muitas tentativas. Tente de novo daqui a pouco.' });
    }
    next();
  };
}

const ALLOWED_HOSTS = /(^|\.)(tiktok\.com|instagram\.com|youtube\.com|youtu\.be)$/i;

// ---------- App ----------
const app = express();
app.set('trust proxy', 1);
app.use(express.json({ limit: '50kb' }));

// Identificador anônimo de quem vota (cookie)
app.use((req, res, next) => {
  const c = parseCookies(req);
  let vid = c.vid;
  if (!vid || !/^[a-f0-9]{32}$/.test(vid)) {
    vid = crypto.randomBytes(16).toString('hex');
    res.setHeader('Set-Cookie', `vid=${vid}; Path=/; Max-Age=31536000; HttpOnly; SameSite=Lax`);
  }
  req.vid = crypto.createHash('sha256').update(vid).digest('hex');
  next();
});

const upload = multer({
  storage: multer.diskStorage({
    destination: TMP_DIR,
    filename: (req, file, cb) => cb(null, crypto.randomBytes(8).toString('hex') + '.upload'),
  }),
  limits: { fileSize: MAX_UPLOAD_MB * 1024 * 1024, files: 1 },
});

function votingSince() {
  return Date.now() - VOTING_HOURS * 3600e3;
}

// ----- Informações gerais (categorias, contagem de votação aberta) -----
app.get('/api/meta', (req, res) => {
  const { n } = db.prepare("SELECT COUNT(*) AS n FROM stickers WHERE status = 'voting' AND created_at > ?").get(votingSince());
  res.json({ categories: CATEGORIES, openCount: n, maxClip: MAX_CLIP_SECONDS, votingHours: VOTING_HOURS });
});

// ----- Passo 1: receber vídeo (arquivo ou link) -----
app.post('/api/prepare', limiter('prepare', 30), upload.single('video'), async (req, res) => {
  const id = crypto.randomBytes(8).toString('hex');
  const norm = path.join(TMP_DIR, `${id}.mp4`);
  let raw = null;
  try {
    if (req.file) {
      raw = req.file.path;
    } else {
      let url;
      try {
        url = new URL(String(req.body.link || '').trim());
      } catch {
        return res.status(400).json({ error: 'Esse link não parece válido.' });
      }
      if (!/^https?:$/.test(url.protocol) || !ALLOWED_HOSTS.test(url.hostname)) {
        return res.status(400).json({ error: 'Por enquanto aceito links do TikTok, Instagram e YouTube.' });
      }
      const tpl = path.join(TMP_DIR, `${id}.dl.%(ext)s`);
      try {
        await run('yt-dlp', [
          '--no-playlist', '--no-warnings', '--max-filesize', '100M', '--socket-timeout', '20',
          '-f', 'bv*[height<=1080]+ba/b[height<=1080]/b',
          '--merge-output-format', 'mp4',
          '-o', tpl, '--', url.toString(),
        ], 120000);
      } catch (e) {
        if (e.code === 'ENOENT') {
          return res.status(501).json({ error: 'Download por link indisponível no momento. Suba o arquivo do vídeo.' });
        }
        console.error('[yt-dlp]', (e.stderr || e.message || '').toString().slice(0, 500));
        return res.status(422).json({ error: 'Não consegui baixar esse link. Tente outro ou suba o arquivo do vídeo.' });
      }
      const found = fs.readdirSync(TMP_DIR).find((f) => f.startsWith(`${id}.dl.`));
      if (!found) return res.status(422).json({ error: 'Não consegui baixar esse link.' });
      raw = path.join(TMP_DIR, found);
    }

    try {
      await enqueue(() => normalize(raw, norm));
    } catch (e) {
      console.error('[normalize]', (e.stderr || e.message || '').toString().slice(-500));
      return res.status(422).json({ error: 'Esse arquivo não parece ser um vídeo válido.' });
    }
    const info = await probe(norm);
    res.json({ id, ...info });
  } catch (e) {
    console.error(e);
    res.status(500).json({ error: 'Algo deu errado ao carregar o vídeo.' });
  } finally {
    if (raw) fs.rm(raw, { force: true }, () => {});
  }
});

app.get('/api/source/:id', (req, res) => {
  if (!ID_RE.test(req.params.id)) return res.sendStatus(404);
  const file = path.join(TMP_DIR, `${req.params.id}.mp4`);
  if (!fs.existsSync(file)) return res.sendStatus(404);
  res.sendFile(file);
});

// ----- Passo 2: cortar, enquadrar e enviar pra votação -----
app.post('/api/submit', limiter('submit', 15), async (req, res) => {
  const { id, author } = req.body || {};
  const title = cleanTitle((req.body || {}).title);
  const category = CATEGORY_IDS.includes((req.body || {}).category) ? req.body.category : 'outro';
  const start = Number((req.body || {}).start);
  const duration = Number((req.body || {}).duration);
  const offset = Number((req.body || {}).offset);
  if (!ID_RE.test(String(id))) return res.status(400).json({ error: 'Vídeo inválido.' });
  if (title.length < 2) return res.status(400).json({ error: 'Dê um título pra figurinha.' });
  const src = path.join(TMP_DIR, `${id}.mp4`);
  if (!fs.existsSync(src)) return res.status(410).json({ error: 'O vídeo expirou. Carregue de novo.' });
  if (![start, duration, offset].every(Number.isFinite)
      || start < 0 || duration < 1 || duration > MAX_CLIP_SECONDS || offset < 0 || offset > 1) {
    return res.status(400).json({ error: 'Corte inválido.' });
  }

  try {
    const info = await probe(src);
    if (start + duration > info.duration + 0.2) {
      return res.status(400).json({ error: 'O trecho passa do fim do vídeo.' });
    }
    const sid = crypto.randomBytes(6).toString('hex');
    const vf = `crop=w='min(iw,ih)':h='min(iw,ih)':x='(iw-min(iw,ih))*${offset.toFixed(3)}':y='(ih-min(iw,ih))*${offset.toFixed(3)}',scale=512:512:flags=lanczos`;
    const ss = start.toFixed(2);
    const t = duration.toFixed(2);
    const mp4 = path.join(OUT_DIR, `${sid}.mp4`);
    const webp = path.join(OUT_DIR, `${sid}.webp`);
    const jpg = path.join(OUT_DIR, `${sid}.jpg`);

    let hasWebp = 0;
    await enqueue(async () => {
      // Clipe quadrado com som (é o que as pessoas ouvem e votam)
      await run('ffmpeg', [
        '-y', '-ss', ss, '-t', t, '-i', src, '-vf', `${vf},fps=30`,
        '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '27', '-pix_fmt', 'yuv420p',
        '-c:a', 'aac', '-b:a', '96k', '-ar', '44100', '-movflags', '+faststart', mp4,
      ], 180000);
      // Capa
      await run('ffmpeg', [
        '-y', '-ss', (start + Math.min(0.5, duration / 2)).toFixed(2), '-i', src,
        '-vf', vf, '-frames:v', '1', '-q:v', '4', jpg,
      ], 60000);
      // WebP animado (sem som), tentando ficar abaixo de 500 KB
      try {
        for (const q of [60, 45, 30, 20]) {
          await run('ffmpeg', [
            '-y', '-ss', ss, '-t', t, '-i', src, '-vf', `${vf},fps=12`,
            '-an', '-c:v', 'libwebp', '-loop', '0', '-q:v', String(q), '-compression_level', '6', webp,
          ], 180000);
          hasWebp = 1;
          if (fs.statSync(webp).size <= 500 * 1024) break;
        }
      } catch (e) {
        console.error('[webp]', (e.stderr || e.message || '').toString().slice(-300));
        fs.rmSync(webp, { force: true });
        hasWebp = 0;
      }
    });

    db.prepare('INSERT INTO stickers (id, author, title, category, has_webp, created_at) VALUES (?, ?, ?, ?, ?, ?)')
      .run(sid, cleanAuthor(author), title, category, hasWebp, Date.now());
    res.json({ id: sid, mp4: `/media/${sid}.mp4`, thumb: `/media/${sid}.jpg` });
  } catch (e) {
    console.error('[submit]', (e.stderr || e.message || '').toString().slice(-500));
    res.status(500).json({ error: 'Não consegui criar a figurinha. Tente outro trecho.' });
  }
});

// ----- Listas públicas -----
function toJson(r, votedSet) {
  const endsAt = r.created_at + VOTING_HOURS * 3600e3;
  return {
    id: r.id,
    title: r.title,
    category: r.category,
    author: r.author,
    votes: r.votes,
    plays: r.plays,
    status: r.status,
    createdAt: r.created_at,
    endsAt,
    open: r.status === 'voting' && Date.now() < endsAt,
    mp4: `/media/${r.id}.mp4`,
    thumb: `/media/${r.id}.jpg`,
    webp: r.has_webp ? `/media/${r.id}.webp` : null,
    voted: votedSet ? votedSet.has(r.id) : false,
  };
}

// Votação: figurinhas ainda dentro do prazo
app.get('/api/stickers', (req, res) => {
  const rows = db.prepare(
    "SELECT * FROM stickers WHERE status = 'voting' AND created_at > ? ORDER BY votes DESC, created_at DESC LIMIT 200"
  ).all(votingSince());
  const voted = new Set(
    db.prepare('SELECT sticker_id FROM votes WHERE voter = ?').all(req.vid).map((v) => v.sticker_id)
  );
  res.json({ votingHours: VOTING_HOURS, stickers: rows.map((r) => toJson(r, voted)) });
});

// Galeria: figurinhas já postadas no canal
const GALLERY_ORDER = {
  top: 'votes DESC, created_at DESC',
  new: 'created_at DESC',
  plays: 'plays DESC, created_at DESC',
};
app.get('/api/gallery', (req, res) => {
  const order = GALLERY_ORDER[req.query.sort] || GALLERY_ORDER.top;
  const where = ["status = 'posted'"];
  const params = [];
  if (CATEGORY_IDS.includes(req.query.category)) {
    where.push('category = ?');
    params.push(req.query.category);
  }
  const q = String(req.query.q || '').trim().slice(0, 60);
  if (q) {
    const like = `%${q.replace(/[%_\\]/g, (m) => '\\' + m)}%`;
    where.push("(title LIKE ? ESCAPE '\\' OR author LIKE ? ESCAPE '\\')");
    params.push(like, like);
  }
  const rows = db.prepare(`SELECT * FROM stickers WHERE ${where.join(' AND ')} ORDER BY ${order} LIMIT 200`).all(...params);
  res.json({ stickers: rows.map((r) => toJson(r)) });
});

app.post('/api/play/:id', limiter('play', 300), (req, res) => {
  if (!ID_RE.test(req.params.id)) return res.sendStatus(404);
  db.prepare("UPDATE stickers SET plays = plays + 1 WHERE id = ? AND status != 'hidden'").run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/vote/:id', limiter('vote', 200), (req, res) => {
  if (!ID_RE.test(req.params.id)) return res.sendStatus(404);
  const r = db.prepare('SELECT * FROM stickers WHERE id = ?').get(req.params.id);
  if (!r) return res.status(404).json({ error: 'Figurinha não encontrada.' });
  if (!toJson(r).open) return res.status(410).json({ error: 'A votação dessa figurinha já acabou.' });
  try {
    db.prepare('INSERT INTO votes (sticker_id, voter, created_at) VALUES (?, ?, ?)')
      .run(r.id, req.vid, Date.now());
  } catch {
    return res.status(409).json({ error: 'Você já votou nessa.', votes: r.votes });
  }
  db.prepare('UPDATE stickers SET votes = votes + 1 WHERE id = ?').run(r.id);
  res.json({ votes: r.votes + 1 });
});

// ----- Admin -----
const sessions = new Set();

function requireAdmin(req, res, next) {
  const tok = parseCookies(req).adm;
  if (tok && sessions.has(tok)) return next();
  res.status(401).json({ error: 'Não autorizado.' });
}

app.post('/api/admin/login', limiter('login', 10, 15 * 60e3), (req, res) => {
  const given = Buffer.from(String((req.body || {}).password || ''));
  const real = Buffer.from(ADMIN_PASSWORD);
  const ok = given.length === real.length && crypto.timingSafeEqual(given, real);
  if (!ok) return res.status(401).json({ error: 'Senha incorreta.' });
  const tok = crypto.randomBytes(24).toString('hex');
  sessions.add(tok);
  res.setHeader('Set-Cookie', `adm=${tok}; Path=/; Max-Age=2592000; HttpOnly; SameSite=Lax`);
  res.json({ ok: true });
});

app.get('/api/admin/stickers', requireAdmin, (req, res) => {
  const rows = db.prepare('SELECT * FROM stickers ORDER BY votes DESC, created_at DESC').all();
  res.json({ votingHours: VOTING_HOURS, stickers: rows.map((r) => toJson(r)) });
});

app.post('/api/admin/:id/status', requireAdmin, (req, res) => {
  const status = (req.body || {}).status;
  if (!ID_RE.test(req.params.id) || !['voting', 'posted', 'hidden'].includes(status)) {
    return res.status(400).json({ error: 'Pedido inválido.' });
  }
  db.prepare('UPDATE stickers SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json({ ok: true });
});

app.post('/api/admin/:id/edit', requireAdmin, (req, res) => {
  const title = cleanTitle((req.body || {}).title);
  const category = (req.body || {}).category;
  if (!ID_RE.test(req.params.id) || title.length < 2 || !CATEGORY_IDS.includes(category)) {
    return res.status(400).json({ error: 'Pedido inválido.' });
  }
  db.prepare('UPDATE stickers SET title = ?, category = ? WHERE id = ?').run(title, category, req.params.id);
  res.json({ ok: true });
});

app.delete('/api/admin/:id', requireAdmin, (req, res) => {
  if (!ID_RE.test(req.params.id)) return res.sendStatus(404);
  db.prepare('DELETE FROM votes WHERE sticker_id = ?').run(req.params.id);
  db.prepare('DELETE FROM stickers WHERE id = ?').run(req.params.id);
  for (const ext of ['mp4', 'webp', 'jpg']) fs.rmSync(path.join(OUT_DIR, `${req.params.id}.${ext}`), { force: true });
  res.json({ ok: true });
});

// ----- Arquivos -----
app.use('/media', express.static(OUT_DIR, { maxAge: '1h' }));
app.use(express.static(path.join(__dirname, 'public')));

// Erros (ex.: arquivo grande demais)
app.use((err, req, res, next) => {
  if (err && err.code === 'LIMIT_FILE_SIZE') {
    return res.status(413).json({ error: `O vídeo é grande demais (máximo ${MAX_UPLOAD_MB} MB).` });
  }
  console.error(err);
  res.status(500).json({ error: 'Erro inesperado.' });
});

// Limpeza dos vídeos temporários (mais de 2h)
setInterval(() => {
  const limit = Date.now() - 2 * 3600e3;
  for (const f of fs.readdirSync(TMP_DIR)) {
    const p = path.join(TMP_DIR, f);
    try {
      if (fs.statSync(p).mtimeMs < limit) fs.rmSync(p, { force: true });
    } catch { /* ignora */ }
  }
}, 15 * 60e3).unref();

app.listen(PORT, () => console.log(`Figurinhas rodando em http://localhost:${PORT}`));
