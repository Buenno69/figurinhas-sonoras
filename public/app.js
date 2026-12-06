// Figurinhas Sonoras — front-end (fetch na API do servidor)
const $ = (s) => document.querySelector(s);
const CAT_LABEL = { meme: 'Meme', bordao: 'Bordão', novela: 'Novela', anime: 'Anime', futebol: 'Futebol', bicho: 'Bicho', trend: 'Trend', outro: 'Outro' };
const FRAMING_LABEL = { quadrado: 'Quadrado', vertical: 'Vertical', original: 'Original' };
let categoriaSelecionada = '';

function voterKey() {
  let k = localStorage.getItem('fs_voter');
  if (!k) { k = 'v-' + Math.random().toString(36).slice(2) + Date.now().toString(36); localStorage.setItem('fs_voter', k); }
  return k;
}
function tempo(ms) {
  if (ms <= 0) return 'votação encerrada';
  const h = Math.floor(ms / 3600000), m = Math.floor((ms % 3600000) / 60000);
  return h > 0 ? `${h}h ${m}min restantes` : `${m}min restantes`;
}
// Formato compacto pt-BR, igual ao do site de referência: 24000 -> "24,0 mil", 7400 -> "7,4 mil".
function fmtCompacto(n) {
  n = Number(n) || 0;
  if (n >= 1000000) return (n / 1000000).toFixed(1).replace('.', ',') + ' mi';
  if (n >= 1000) return (n / 1000).toFixed(1).replace('.', ',') + ' mil';
  return String(n);
}
// Data de publicação: 29/11 23:19
function fmtData(ms) {
  if (!ms) return '';
  const d = new Date(ms);
  const p = (x) => String(x).padStart(2, '0');
  return `${p(d.getDate())}/${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
}
// Duração do trecho: 2,0 s
function fmtDuracao(s) {
  const v = Number(s);
  if (!v || v <= 0) return '';
  return v.toFixed(1).replace('.', ',') + ' s';
}
function escapeHtml(x) { return String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

// Card estilo figurinha do WhatsApp: vídeo tocável em destaque, botão de
// play grande, título, @, votos/plays e tag da categoria em português.
// REGRA: figurinha publicada SEM vídeo não aparece na galeria (o servidor
// já filtra, e aqui também pulamos). Em votação, sem vídeo, mostramos um
// placeholder "em breve" e o link original só como texto pequeno secundário.
function card(s, modo, rank) {
  if (!s.fileUrl && modo === 'galeria') return null;
  const el = document.createElement('article');
  el.className = 'card';
  const midia = s.fileUrl
    ? `<div class="midia">
         <video playsinline preload="metadata" src="${s.fileUrl}" data-id="${s.id}"></video>
         <button class="btn-play" type="button" aria-label="Ouvir ${escapeHtml(s.title)}"><span>▶</span></button>
       </div>`
    : `<div class="midia sem-video"><div>🎵 Vídeo em breve<small>O dono anexa o vídeo antes de publicar.</small>${s.sourceUrl ? `<br><span class="fonte-pequena"><a href="${escapeHtml(s.sourceUrl)}" target="_blank" rel="noopener">Ver vídeo original ↗</a></span>` : ''}</div></div>`;
  el.innerHTML = `
    ${rank ? `<span class="rank">#${rank} mais votada</span>` : ''}
    ${midia}
    <h3>${escapeHtml(s.title)}</h3>
    <p><span class="tag categoria">${escapeHtml(CAT_LABEL[s.category] || 'Outro')}</span><span class="tag">${escapeHtml(FRAMING_LABEL[s.framing] || 'Quadrado')}</span>${s.priority ? '<span class="tag prioritaria">Prioritária</span>' : ''}</p>
    <p class="meta">↗ ${fmtCompacto(s.shares)} compartilhamentos · ♥ ${fmtCompacto(s.votes)} votos · ▶ ${fmtCompacto(s.plays)} plays</p>
    <p class="meta">por @${escapeHtml(s.creatorHandle)}${s.publishedAt ? ` · 📅 ${fmtData(s.publishedAt)}` : ''}${fmtDuracao(s.durationSec) ? ` · ⏱ ${fmtDuracao(s.durationSec)}` : ''}</p>
    ${modo === 'voting' ? `<p class="contagem">${tempo(s.voteEndsInMs)}</p><button class="btn verde btn-votar" data-votar="${s.id}">Votar nessa figurinha</button>` : ''}
    ${modo === 'galeria' ? `
      <div class="acoes-card">
        ${s.channelPostUrl
          ? `<a class="btn verde btn-canal" href="${escapeHtml(s.channelPostUrl)}" target="_blank" rel="noopener">Abrir essa figurinha no canal ↗</a>`
          : '<p class="sem-canal">Ainda não postada no canal</p>'}
        <button class="btn outline btn-share" data-share="${s.id}" type="button">Compartilhar no WhatsApp</button>
      </div>` : ''}
    ${modo === 'dono' ? `
      <p>Status: ${s.status} · Prioridade: ${s.priorityStatus}</p>
      ${s.publishedAt ? `<p class="meta">Publicada em ${fmtData(s.publishedAt)}</p>` : ''}
      <label class="campo-canal">Link da postagem no canal
        <input class="input-canal" data-canal-input="${s.id}" type="url" placeholder="https://whatsapp.com/channel/..." value="${escapeHtml(s.channelPostUrl || '')}">
      </label>
      <div style="display:flex;gap:6px;flex-wrap:wrap;align-items:center">
        <button class="btn outline" data-salvar-canal="${s.id}" type="button">Salvar link</button>
        <span class="msg msg-canal" data-msg-canal="${s.id}"></span>
      </div>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn verde" data-mod="publicar" data-id="${s.id}">Publicar</button>
        <button class="btn" data-mod="rejeitar" data-id="${s.id}">Rejeitar</button>
        <button class="btn" data-mod="confirmarPrioridade" data-id="${s.id}">Confirmar Pix</button>
        <button class="btn" data-mod="excluir" data-id="${s.id}">Excluir</button>
      </div>` : ''}
  `;
  const v = el.querySelector('video');
  const bp = el.querySelector('.btn-play');
  if (v && bp) {
    bp.onclick = () => { if (v.paused) v.play(); else v.pause(); };
    v.addEventListener('play', () => {
      bp.classList.add('tocando');
      bp.querySelector('span').textContent = '❚❚';
      if (s.startSec) v.currentTime = s.startSec;
      fetch(`/api/stickers/${s.id}/play`, { method: 'POST' }).catch(() => {});
    });
    v.addEventListener('pause', () => { bp.classList.remove('tocando'); bp.querySelector('span').textContent = '▶'; });
    v.addEventListener('timeupdate', () => { if (s.endSec && v.currentTime >= s.endSec) v.pause(); });
  }
  const vb = el.querySelector('[data-votar]');
  if (vb) vb.onclick = async () => {
    const r = await fetch(`/api/stickers/${s.id}/vote`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voterKey: voterKey() }) });
    const d = await r.json();
    alert(r.ok ? 'Voto registrado!' : (d.error || 'Não foi possível votar.'));
    carregar();
  };
  const sb = el.querySelector('[data-share]');
  if (sb) sb.onclick = async () => {
    try { await fetch(`/api/stickers/${s.id}/share`, { method: 'POST' }); } catch {}
    const texto = `Olha essa figurinha com som: ${s.title} — Figurinhas Sonoras ${window.location.origin}/`;
    window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener');
    carregar();
  };
  const sc = el.querySelector('[data-salvar-canal]');
  if (sc) sc.onclick = async () => {
    const input = el.querySelector(`[data-canal-input="${s.id}"]`);
    const msgEl = el.querySelector(`[data-msg-canal="${s.id}"]`);
    const token = localStorage.getItem('fs_owner');
    const r = await fetch(`/api/owner/stickers/${s.id}/channel-link`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-owner-token': token },
      body: JSON.stringify({ channelPostUrl: input ? input.value : '' }),
    });
    const d = await r.json().catch(() => ({}));
    if (msgEl) { msgEl.textContent = r.ok ? 'Link salvo!' : (d.error || 'Não foi possível salvar.'); msgEl.classList.toggle('erro', !r.ok); }
    if (r.ok) carregarDono();
  };
  el.querySelectorAll('[data-mod]').forEach(b => b.onclick = async () => {
    const token = localStorage.getItem('fs_owner');
    const r = await fetch(`/api/owner/stickers/${b.dataset.id}/moderate`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-owner-token': token }, body: JSON.stringify({ decision: b.dataset.mod }) });
    if (!r.ok) alert('Falha ao moderar. Faça login no Painel novamente.');
    carregarDono();
  });
  return el;
}

async function carregar() {
  const busca = ($('#busca').value || '').toLowerCase();
  const sort = $('#ordenar').value;
  const [gal, vot, cfg] = await Promise.all([
    fetch(`/api/stickers?status=published&sort=${sort}`).then(r => r.json()),
    fetch('/api/stickers?status=voting&sort=votes').then(r => r.json()),
    fetch('/api/settings').then(r => r.json()),
  ]);
  const canal = cfg.channelUrl || '#';
  $('#btnCanal').href = canal;
  const hero = $('#btnCanalHero'); if (hero) hero.href = canal;
  $('#btnInsta').href = 'https://www.instagram.com/' + (cfg.instagramHandle || 'mattheus_bueno') + '/';
  document.querySelectorAll('.preco').forEach(e => e.textContent = cfg.priorityPrice || 'R$ 1,99');
  $('#pixKey').textContent = cfg.pixKey || '';
  const pixCriar = $('#pixKeyCriar'); if (pixCriar) pixCriar.textContent = cfg.pixKey || '';

  // Estatísticas do hero
  $('#statPublicadas').textContent = gal.length;
  $('#statVotos').textContent = gal.reduce((a, s) => a + (s.votes || 0), 0) + vot.reduce((a, s) => a + (s.votes || 0), 0);
  $('#statPlays').textContent = gal.reduce((a, s) => a + (s.plays || 0), 0);
  $('#statVotacao').textContent = vot.length;

  // Mais compartilhadas: top 6 publicadas por compartilhamentos, depois votos e plays
  const top = $('#topLista'); top.innerHTML = '';
  const top6 = [...gal].sort((a, b) => ((b.shares || 0) - (a.shares || 0)) || (b.votes - a.votes) || (b.plays - a.plays)).slice(0, 6);
  top6.forEach((s, i) => { const c = card(s, 'galeria', i + 1); if (c) top.appendChild(c); });
  $('#topVazio').hidden = top6.length > 0;

  // Galeria: busca + chips de categoria + ordenação
  const g = $('#galeria'); g.innerHTML = '';
  const filtradas = gal.filter(s => (!categoriaSelecionada || s.category === categoriaSelecionada) && (!busca || s.title.toLowerCase().includes(busca) || s.creatorHandle.toLowerCase().includes(busca)));
  filtradas.forEach(s => { const c = card(s, 'galeria'); if (c) g.appendChild(c); });
  $('#galeriaVazia').hidden = filtradas.length > 0;

  // Em votação agora, na home
  const v = $('#votacao'); v.innerHTML = '';
  vot.forEach(s => { const c = card(s, 'voting'); if (c) v.appendChild(c); });
  $('#votacaoVazia').hidden = vot.length > 0;
  $('#contVotacao').textContent = vot.length ? `${vot.length} em votação` : '';

  // Fila prioritária
  const p = $('#listaPrioritaria'); p.innerHTML = '';
  vot.filter(s => s.priority).forEach(s => { const c = card(s, 'galeria'); if (c) p.appendChild(c); });
  if (!vot.some(s => s.priority)) p.innerHTML = '<p class="vazio">Ninguém na fila prioritária agora.</p>';
}

async function carregarDono() {
  const token = localStorage.getItem('fs_owner');
  if (!token) return;
  const r = await fetch('/api/owner/stickers', { headers: { 'x-owner-token': token } });
  if (!r.ok) { localStorage.removeItem('fs_owner'); return; }
  const lista = await r.json();
  const el = $('#listaDono'); el.innerHTML = '';
  lista.forEach(s => { const c = card(s, 'dono'); if (c) el.appendChild(c); });
  const cfg = await fetch('/api/settings').then(x => x.json());
  const f = $('#formConfig');
  f.channelUrl.value = cfg.channelUrl; f.instagramHandle.value = cfg.instagramHandle;
  f.priorityPrice.value = cfg.priorityPrice; f.pixKey.value = cfg.pixKey;
}

function irAba(nome) {
  document.querySelectorAll('.aba').forEach(x => x.classList.toggle('ativa', x.dataset.aba === nome));
  document.querySelectorAll('.painel-aba').forEach(s => s.hidden = true);
  $('#aba-' + nome).hidden = false;
  if (nome === 'painel') carregarDono();
  window.scrollTo({ top: 0, behavior: 'smooth' });
}
document.querySelectorAll('.aba').forEach(b => b.onclick = () => irAba(b.dataset.aba));
document.querySelectorAll('[data-ir-aba]').forEach(b => b.onclick = () => irAba(b.dataset.irAba));
document.querySelectorAll('#chipsCategoria .chip').forEach(ch => ch.onclick = () => {
  document.querySelectorAll('#chipsCategoria .chip').forEach(x => x.classList.remove('ativa'));
  ch.classList.add('ativa');
  categoriaSelecionada = ch.dataset.cat;
  carregar();
});
['busca', 'ordenar'].forEach(id => document.getElementById(id).addEventListener('input', carregar));

$('#formCriar').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const r = await fetch('/api/stickers', { method: 'POST', body: fd });
  const d = await r.json();
  const m = $('#msgCriar');
  if (r.ok) {
    const prio = fd.get('priority');
    m.textContent = prio ? 'Enviada para a fila prioritária! Pague o Pix e o dono confirma e publica no mesmo dia.' : 'Enviada! Sua figurinha entrou na votação por 48h.';
    m.className = 'msg'; e.target.reset(); sincronizarFraming(); sincronizarPrioridade();
  }
  else { m.textContent = d.error || 'Erro ao enviar.'; m.className = 'msg erro'; }
  carregar();
});
// Enquadramento visual: marca o card escolhido (borda verde + ✓).
function sincronizarFraming() {
  document.querySelectorAll('.framing-card').forEach(l => {
    const input = l.querySelector('input');
    l.classList.toggle('selecionado', !!(input && input.checked));
  });
}
document.querySelectorAll('.framing-card input').forEach(i => i.addEventListener('change', sincronizarFraming));
// Toggle da fila prioritária no formulário de criar.
function sincronizarPrioridade() {
  const t = document.querySelector('.prioridade-toggle');
  const c = document.querySelector('#checkPrioridade');
  if (t && c) t.classList.toggle('ativo', c.checked);
}
document.querySelectorAll('#checkPrioridade').forEach(c => c.addEventListener('change', sincronizarPrioridade));
sincronizarFraming(); sincronizarPrioridade();
// Copiar a chave Pix (botão da aba e botão do formulário de criar).
async function copiarPix(chave, msgEl) {
  try { await navigator.clipboard.writeText(chave); if (msgEl) msgEl.textContent = 'Chave Pix copiada!'; }
  catch { if (msgEl) { msgEl.textContent = 'Não foi possível copiar. Chave: ' + chave; } }
}
document.querySelectorAll('[data-copiar-pix]').forEach(b => b.addEventListener('click', () => {
  const alvo = b.dataset.copiarPix === 'criar' ? '#pixKeyCriar' : '#pixKey';
  const msgId = b.dataset.copiarPix === 'criar' ? '#msgPixCriar' : '#msgPix';
  copiarPix($(alvo).textContent, $(msgId));
}));
$('#formLogin').addEventListener('submit', async (e) => {
  e.preventDefault();
  const pin = new FormData(e.target).get('pin');
  const r = await fetch('/api/owner/login', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ pin }) });
  const d = await r.json();
  if (r.ok) { localStorage.setItem('fs_owner', d.token); $('#loginDono').hidden = true; $('#areaDono').hidden = false; carregarDono(); }
  else $('#msgLogin').textContent = d.error || 'PIN incorreto.';
});
$('#formConfig').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const body = Object.fromEntries(fd.entries());
  const r = await fetch('/api/owner/settings', { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-owner-token': localStorage.getItem('fs_owner') }, body: JSON.stringify(body) });
  $('#msgConfig').textContent = r.ok ? 'Configurações salvas!' : 'Erro ao salvar.';
  carregar();
});
if (localStorage.getItem('fs_owner')) { $('#loginDono').hidden = true; $('#areaDono').hidden = false; }
carregar();
