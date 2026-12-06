// Figurinhas Sonoras — servidor real (Node.js + Express + SQLite embutido do Node)
// Banco: SQLite (node:sqlite, sem dependência nativa). Uploads em disco (public/uploads).
// Rode com: npm install && npm start
// Variáveis de ambiente:
//   PORT            porta do servidor (padrão 3000)
//   OWNER_PIN       PIN do painel do dono (padrão: 1234 — TROQUE antes de publicar!)
//   DATABASE_PATH   caminho do banco (padrão: ./data/figurinhas.db)
//   UPLOAD_DIR      pasta de uploads (padrão: ./public/uploads)
'use strict';
const path = require('path');
const fs = require('fs');
const crypto = require('crypto');
const express = require('express');
const multer = require('multer');
const { DatabaseSync } = require('node:sqlite');

const PORT = parseInt(process.env.PORT || '3000', 10);
const OWNER_PIN = process.env.OWNER_PIN || '1234';
const DB_PATH = process.env.DATABASE_PATH || path.join(__dirname, 'data', 'figurinhas.db');
const UPLOAD_DIR = process.env.UPLOAD_DIR || path.join(__dirname, 'public', 'uploads');

fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });
fs.mkdirSync(UPLOAD_DIR, { recursive: true });

const db = new DatabaseSync(DB_PATH);
db.exec(`
CREATE TABLE IF NOT EXISTS settings (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL DEFAULT ''
);
CREATE TABLE IF NOT EXISTS stickers (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  title TEXT NOT NULL,
  creator_handle TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT 'outro',
  framing TEXT NOT NULL DEFAULT 'quadrado',
  source_url TEXT NOT NULL DEFAULT '',
  file_path TEXT NOT NULL DEFAULT '',
  mime_type TEXT NOT NULL DEFAULT '',
  start_sec REAL NOT NULL DEFAULT 0,
  end_sec REAL NOT NULL DEFAULT 0,
  status TEXT NOT NULL DEFAULT 'voting',
  priority INTEGER NOT NULL DEFAULT 0,
  priority_status TEXT NOT NULL DEFAULT 'none',
  votes INTEGER NOT NULL DEFAULT 0,
  plays INTEGER NOT NULL DEFAULT 0,
  created_at INTEGER NOT NULL,
  vote_ends_at INTEGER NOT NULL
);
CREATE TABLE IF NOT EXISTS votes (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  sticker_id INTEGER NOT NULL,
  voter_key TEXT NOT NULL,
  created_at INTEGER NOT NULL,
  UNIQUE(sticker_id, voter_key)
);
CREATE INDEX IF NOT EXISTS idx_stickers_status ON stickers(status);
CREATE INDEX IF NOT EXISTS idx_votes_sticker ON votes(sticker_id);
`);

const DEFAULT_SETTINGS = {
  channelUrl: 'https://whatsapp.com/channel/0029Vb9WRbGFCCoSPksdaJ28',
  instagramHandle: 'mattheus_bueno',
  priorityPrice: 'R$ 1,99',
  pixKey: 'charutinhoxd6@gmail.com',
  siteName: 'Figurinhas Sonoras',
};
function getSetting(key) {
  const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
  if (row) return row.value;
  return DEFAULT_SETTINGS[key] ?? '';
}
function setSetting(key, value) {
  db.prepare('INSERT INTO settings(key, value) VALUES(?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, String(value ?? ''));
}
for (const [k, v] of Object.entries(DEFAULT_SETTINGS)) {
  if (!db.prepare('SELECT 1 FROM settings WHERE key = ?').get(k)) setSetting(k, v);
}
function getAllSettings() {
  const out = {};
  for (const k of Object.keys(DEFAULT_SETTINGS)) out[k] = getSetting(k);
  return out;
}

// Seed: primeira figurinha de exemplo. O arquivo de vídeo NÃO vem junto:
// o dono precisa baixar "Arreia a mão na minha cara.mp4" (ver README) e
// anexar/subir o vídeo, ou trocar o source_url pelo link original.
const seedCount = db.prepare('SELECT COUNT(*) AS n FROM stickers').get().n;
if (seedCount === 0) {
  const now = Date.now();
  db.prepare(`INSERT INTO stickers
    (title, creator_handle, category, framing, source_url, file_path, mime_type,
     start_sec, end_sec, status, priority, priority_status, votes, plays, created_at, vote_ends_at)
    VALUES (?, ?, ?, ?, ?, '', '', 0, 8, 'published', 0, 'none', 42, 128, ?, ?)`)
    .run(
      'Arreia a mão na minha cara',
      'mattheus_bueno',
      'bordao',
      'quadrado',
      'https://archive.org/details/Memes-Em-Videos-Para-Edicoes',
      now,
      now + 48 * 3600 * 1000
    );
  console.log('[seed] Figurinha de exemplo criada: "Arreia a mão na minha cara" (sem arquivo de vídeo — ver README).');
}

const app = express();
app.use(express.json({ limit: '1mb' }));
app.use(express.urlencoded({ extended: true }));
app.use('/uploads', express.static(UPLOAD_DIR));
app.use(express.static(path.join(__dirname, 'public')));

const CATEGORIES = ['meme', 'bordao', 'novela', 'anime', 'futebol', 'bicho', 'trend', 'outro'];
const FRAMINGS = ['quadrado', 'vertical', 'original'];

function publicSticker(row) {
  const now = Date.now();
  return {
    id: row.id,
    title: row.title,
    creatorHandle: row.creator_handle,
    category: row.category,
    framing: row.framing,
    sourceUrl: row.source_url,
    fileUrl: row.file_path ? `/uploads/${path.basename(row.file_path)}` : '',
    mimeType: row.mime_type,
    startSec: row.start_sec,
    endSec: row.end_sec,
    status: row.status,
    priority: !!row.priority,
    priorityStatus: row.priority_status,
    votes: row.votes,
    plays: row.plays,
    createdAt: row.created_at,
    voteEndsAt: row.vote_ends_at,
    voteEndsInMs: Math.max(0, row.vote_ends_at - now),
  };
}
function listStickers(status, sort) {
  let order = 'votes DESC, created_at DESC';
  if (sort === 'recent') order = 'created_at DESC';
  if (sort === 'plays') order = 'plays DESC, votes DESC';
  if (sort === 'votes') order = 'votes DESC, created_at DESC';
  const rows = db.prepare(`SELECT * FROM stickers WHERE status = ? ORDER BY ${order}`).all(status);
  return rows.map(publicSticker);
}

// ---- API pública ----
app.get('/api/settings', (req, res) => res.json(getAllSettings()));

app.get('/api/stickers', (req, res) => {
  const status = req.query.status === 'voting' ? 'voting' : 'published';
  res.json(listStickers(status, req.query.sort || 'votes'));
});

app.get('/api/stickers/:id', (req, res) => {
  const row = db.prepare('SELECT * FROM stickers WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Figurinha não encontrada.' });
  res.json(publicSticker(row));
});

const upload = multer({
  dest: UPLOAD_DIR,
  limits: { fileSize: 100 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (file.mimetype && file.mimetype.startsWith('video/')) cb(null, true);
    else cb(new Error('Envie um arquivo de vídeo (mp4, webm, mov).'));
  },
});

app.post('/api/stickers', upload.single('video'), (req, res) => {
  try {
    const b = req.body || {};
    const title = String(b.title || '').trim().slice(0, 80);
    const creatorHandle = String(b.creatorHandle || '').trim().replace(/^@/, '').slice(0, 40);
    const category = CATEGORIES.includes(b.category) ? b.category : 'outro';
    const framing = FRAMINGS.includes(b.framing) ? b.framing : 'quadrado';
    const sourceUrl = String(b.sourceUrl || '').trim().slice(0, 500);
    let startSec = parseFloat(b.startSec || '0') || 0;
    let endSec = parseFloat(b.endSec || '0') || 0;
    if (startSec < 0) startSec = 0;
    if (endSec <= startSec) endSec = startSec + 3;
    if (endSec - startSec > 10) endSec = startSec + 10; // trecho máximo: 10 segundos
    if (endSec > 3600) endSec = 3600;
    const priority = b.priority === 'true' || b.priority === true || b.priority === '1';
    if (!title) return res.status(400).json({ error: 'Informe um título para a figurinha.' });
    if (!creatorHandle) return res.status(400).json({ error: 'Informe seu @ (ex.: mattheus_bueno).' });
    if (!req.file && !sourceUrl) {
      return res.status(400).json({ error: 'Envie um vídeo OU cole o link do vídeo (TikTok / Reels / Shorts).' });
    }
    const now = Date.now();
    const info = db.prepare(`INSERT INTO stickers
      (title, creator_handle, category, framing, source_url, file_path, mime_type,
       start_sec, end_sec, status, priority, priority_status, votes, plays, created_at, vote_ends_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'voting', ?, ?, 0, 0, ?, ?)`)
      .run(
        title, creatorHandle, category, framing, sourceUrl,
        req.file ? req.file.filename : '', req.file ? req.file.mimetype : '',
        startSec, endSec,
        priority ? 1 : 0, priority ? 'pending' : 'none',
        now, now + 48 * 3600 * 1000
      );
    const row = db.prepare('SELECT * FROM stickers WHERE id = ?').get(info.lastInsertRowid);
    res.status(201).json(publicSticker(row));
  } catch (e) {
    console.error(e);
    res.status(400).json({ error: e.message || 'Não foi possível criar a figurinha.' });
  }
});

app.post('/api/stickers/:id/vote', (req, res) => {
  const id = parseInt(req.params.id, 10);
  const voterKey = String((req.body && req.body.voterKey) || '').trim();
  if (!voterKey || voterKey.length < 8) return res.status(400).json({ error: 'voterKey inválido.' });
  const row = db.prepare('SELECT * FROM stickers WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Figurinha não encontrada.' });
  if (row.status !== 'voting') return res.status(400).json({ error: 'Essa figurinha não está mais em votação.' });
  try {
    db.prepare('INSERT INTO votes(sticker_id, voter_key, created_at) VALUES(?, ?, ?)').run(id, voterKey, Date.now());
  } catch {
    return res.status(409).json({ error: 'Você já votou nessa figurinha.', alreadyVoted: true });
  }
  db.prepare('UPDATE stickers SET votes = votes + 1 WHERE id = ?').run(id);
  const updated = db.prepare('SELECT * FROM stickers WHERE id = ?').get(id);
  res.json(publicSticker(updated));
});

app.post('/api/stickers/:id/play', (req, res) => {
  db.prepare('UPDATE stickers SET plays = plays + 1 WHERE id = ?').run(req.params.id);
  res.json({ ok: true });
});

app.post('/api/stickers/:id/request-priority', (req, res) => {
  const row = db.prepare('SELECT * FROM stickers WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Figurinha não encontrada.' });
  db.prepare("UPDATE stickers SET priority = 1, priority_status = 'pending' WHERE id = ?").run(req.params.id);
  res.json(publicSticker(db.prepare('SELECT * FROM stickers WHERE id = ?').get(req.params.id)));
});

// ---- Painel do dono (PIN via env OWNER_PIN) ----
const ownerTokens = new Set();
function requireOwner(req, res, next) {
  const token = req.headers['x-owner-token'];
  if (token && ownerTokens.has(token)) return next();
  return res.status(401).json({ error: 'Acesso do dono necessário. Faça login com o PIN.' });
}
app.post('/api/owner/login', (req, res) => {
  if (String((req.body && req.body.pin) || '') === OWNER_PIN) {
    const token = crypto.randomBytes(24).toString('hex');
    ownerTokens.add(token);
    return res.json({ token });
  }
  return res.status(401).json({ error: 'PIN incorreto.' });
});
app.get('/api/owner/stickers', requireOwner, (req, res) => {
  const rows = db.prepare('SELECT * FROM stickers ORDER BY created_at DESC').all();
  res.json(rows.map(publicSticker));
});
app.post('/api/owner/stickers/:id/moderate', requireOwner, (req, res) => {
  const decision = String((req.body && req.body.decision) || '');
  const id = parseInt(req.params.id, 10);
  const row = db.prepare('SELECT * FROM stickers WHERE id = ?').get(id);
  if (!row) return res.status(404).json({ error: 'Figurinha não encontrada.' });
  if (decision === 'publicar') {
    db.prepare("UPDATE stickers SET status = 'published' WHERE id = ?").run(id);
  } else if (decision === 'rejeitar') {
    db.prepare("UPDATE stickers SET status = 'rejected' WHERE id = ?").run(id);
  } else if (decision === 'confirmarPrioridade') {
    db.prepare("UPDATE stickers SET priority_status = 'confirmed' WHERE id = ?").run(id);
  } else if (decision === 'excluir') {
    if (row.file_path) { try { fs.unlinkSync(path.join(UPLOAD_DIR, path.basename(row.file_path))); } catch {} }
    db.prepare('DELETE FROM votes WHERE sticker_id = ?').run(id);
    db.prepare('DELETE FROM stickers WHERE id = ?').run(id);
    return res.json({ ok: true, deleted: true });
  } else {
    return res.status(400).json({ error: 'Decisão inválida. Use: publicar, rejeitar, confirmarPrioridade ou excluir.' });
  }
  res.json(publicSticker(db.prepare('SELECT * FROM stickers WHERE id = ?').get(id)));
});
app.post('/api/owner/settings', requireOwner, (req, res) => {
  const b = req.body || {};
  for (const k of ['channelUrl', 'instagramHandle', 'priorityPrice', 'pixKey', 'siteName']) {
    if (typeof b[k] === 'string') setSetting(k, b[k].slice(0, 500));
  }
  res.json(getAllSettings());
});
app.post('/api/owner/stickers/:id/attach', requireOwner, upload.single('video'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Envie um arquivo de vídeo.' });
  const row = db.prepare('SELECT * FROM stickers WHERE id = ?').get(req.params.id);
  if (!row) return res.status(404).json({ error: 'Figurinha não encontrada.' });
  if (row.file_path) { try { fs.unlinkSync(path.join(UPLOAD_DIR, path.basename(row.file_path))); } catch {} }
  db.prepare('UPDATE stickers SET file_path = ?, mime_type = ? WHERE id = ?')
    .run(req.file.filename, req.file.mimetype, req.params.id);
  res.json(publicSticker(db.prepare('SELECT * FROM stickers WHERE id = ?').get(req.params.id)));
});

app.get('/api/health', (req, res) => res.json({ ok: true, site: getSetting('siteName') }));

app.listen(PORT, () => {
  console.log(`Figurinhas Sonoras no ar em http://localhost:${PORT}`);
  console.log(`Banco: ${DB_PATH}`);
  console.log(`PIN do dono: ${OWNER_PIN === '1234' ? '1234 (PADRÃO — troque com OWNER_PIN antes de publicar!)' : 'definido via OWNER_PIN'}`);
});
