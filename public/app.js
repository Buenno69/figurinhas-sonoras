// Figurinhas Sonoras — front-end (fetch na API do servidor)
const $ = (s) => document.querySelector(s);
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
function card(s, modo) {
  const el = document.createElement('article');
  el.className = 'card';
  const video = s.fileUrl
    ? `<video controls preload="metadata" src="${s.fileUrl}" data-id="${s.id}"></video>`
    : `<p class="ajuda">Sem arquivo de vídeo ainda. ${s.sourceUrl ? `<a href="${s.sourceUrl}" target="_blank" rel="noopener">Ver link original</a>` : 'O dono precisa anexar o vídeo.'}</p>`;
  el.innerHTML = `
    ${video}
    <h3>${escapeHtml(s.title)}</h3>
    <p><span class="tag">${escapeHtml(s.category)}</span><span class="tag">${escapeHtml(s.framing)}</span>${s.priority ? '<span class="tag">Prioritária</span>' : ''}</p>
    <p>por @${escapeHtml(s.creatorHandle)} · ${s.votes} votos · ${s.plays} plays</p>
    ${modo === 'voting' ? `<p>${tempo(s.voteEndsInMs)}</p><button class="btn verde" data-votar="${s.id}">Votar</button>` : ''}
    ${modo === 'dono' ? `
      <p>Status: ${s.status} · Prioridade: ${s.priorityStatus}</p>
      <div style="display:flex;gap:6px;flex-wrap:wrap">
        <button class="btn verde" data-mod="publicar" data-id="${s.id}">Publicar</button>
        <button class="btn" data-mod="rejeitar" data-id="${s.id}">Rejeitar</button>
        <button class="btn" data-mod="confirmarPrioridade" data-id="${s.id}">Confirmar Pix</button>
        <button class="btn" data-mod="excluir" data-id="${s.id}">Excluir</button>
      </div>` : ''}
  `;
  const v = el.querySelector('video');
  if (v) {
    v.addEventListener('play', () => {
      if (s.startSec) v.currentTime = s.startSec;
      fetch(`/api/stickers/${s.id}/play`, { method: 'POST' }).catch(() => {});
    });
    v.addEventListener('timeupdate', () => { if (s.endSec && v.currentTime >= s.endSec) v.pause(); });
  }
  const vb = el.querySelector('[data-votar]');
  if (vb) vb.onclick = async () => {
    const r = await fetch(`/api/stickers/${s.id}/vote`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ voterKey: voterKey() }) });
    const d = await r.json();
    alert(r.ok ? 'Voto registrado!' : (d.error || 'Não foi possível votar.'));
    carregar();
  };
  el.querySelectorAll('[data-mod]').forEach(b => b.onclick = async () => {
    const token = localStorage.getItem('fs_owner');
    const r = await fetch(`/api/owner/stickers/${b.dataset.id}/moderate`, { method: 'POST', headers: { 'Content-Type': 'application/json', 'x-owner-token': token }, body: JSON.stringify({ decision: b.dataset.mod }) });
    if (!r.ok) alert('Falha ao moderar. Faça login no Painel novamente.');
    carregarDono();
  });
  return el;
}
function escapeHtml(x) { return String(x ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])); }

async function carregar() {
  const busca = ($('#busca').value || '').toLowerCase();
  const cat = $('#filtroCategoria').value;
  const sort = $('#ordenar').value;
  const [gal, vot, cfg] = await Promise.all([
    fetch(`/api/stickers?status=published&sort=${sort}`).then(r => r.json()),
    fetch('/api/stickers?status=voting&sort=votes').then(r => r.json()),
    fetch('/api/settings').then(r => r.json()),
  ]);
  $('#btnCanal').href = cfg.channelUrl || '#';
  $('#btnInsta').href = 'https://www.instagram.com/' + (cfg.instagramHandle || 'mattheus_bueno') + '/';
  document.querySelectorAll('.preco').forEach(e => e.textContent = cfg.priorityPrice || 'R$ 1,99');
  $('#pixKey').textContent = cfg.pixKey || '';
  const g = $('#galeria'); g.innerHTML = '';
  const filtradas = gal.filter(s => (!cat || s.category === cat) && (!busca || s.title.toLowerCase().includes(busca) || s.creatorHandle.toLowerCase().includes(busca)));
  filtradas.forEach(s => g.appendChild(card(s, 'galeria')));
  $('#galeriaVazia').hidden = filtradas.length > 0;
  const v = $('#votacao'); v.innerHTML = '';
  vot.forEach(s => v.appendChild(card(s, 'voting')));
  $('#votacaoVazia').hidden = vot.length > 0;
  $('#contVotacao').textContent = vot.length || '';
  const p = $('#listaPrioritaria'); p.innerHTML = '';
  vot.filter(s => s.priority).forEach(s => p.appendChild(card(s, 'galeria')));
  if (!vot.some(s => s.priority)) p.innerHTML = '<p class="vazio">Ninguém na fila prioritária agora.</p>';
}

async function carregarDono() {
  const token = localStorage.getItem('fs_owner');
  if (!token) return;
  const r = await fetch('/api/owner/stickers', { headers: { 'x-owner-token': token } });
  if (!r.ok) { localStorage.removeItem('fs_owner'); return; }
  const lista = await r.json();
  const el = $('#listaDono'); el.innerHTML = '';
  lista.forEach(s => el.appendChild(card(s, 'dono')));
  const cfg = await fetch('/api/settings').then(x => x.json());
  const f = $('#formConfig');
  f.channelUrl.value = cfg.channelUrl; f.instagramHandle.value = cfg.instagramHandle;
  f.priorityPrice.value = cfg.priorityPrice; f.pixKey.value = cfg.pixKey;
}

document.querySelectorAll('.aba').forEach(b => b.onclick = () => {
  document.querySelectorAll('.aba').forEach(x => x.classList.remove('ativa'));
  b.classList.add('ativa');
  document.querySelectorAll('.painel-aba').forEach(s => s.hidden = true);
  $('#aba-' + b.dataset.aba).hidden = false;
  if (b.dataset.aba === 'painel') carregarDono();
});
['busca', 'filtroCategoria', 'ordenar'].forEach(id => document.getElementById(id).addEventListener('input', carregar));

$('#formCriar').addEventListener('submit', async (e) => {
  e.preventDefault();
  const fd = new FormData(e.target);
  const r = await fetch('/api/stickers', { method: 'POST', body: fd });
  const d = await r.json();
  const m = $('#msgCriar');
  if (r.ok) { m.textContent = 'Enviada! Sua figurinha entrou na votação por 48h.'; m.className = 'msg'; e.target.reset(); }
  else { m.textContent = d.error || 'Erro ao enviar.'; m.className = 'msg erro'; }
  carregar();
});
$('#btnCopiarPix').onclick = async () => {
  await navigator.clipboard.writeText($('#pixKey').textContent);
  $('#msgPix').textContent = 'Chave Pix copiada!';
};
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
