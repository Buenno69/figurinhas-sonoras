// Cabeçalho, menu e utilidades compartilhadas por todas as páginas.
(function () {
  const cfg = Object.assign({
    name: 'Figurinhas Sonoras',
    tagline: 'Figurinhas com som para WhatsApp — ouça, vote e crie a sua.',
    channelUrl: '',
    instagram: '',
  }, window.SITE || {});
  window.cfg = cfg;

  // ---------- utilidades ----------
  window.$ = (s, r) => (r || document).querySelector(s);
  window.el = function (tag, props, ...kids) {
    const e = document.createElement(tag);
    Object.assign(e, props || {});
    for (const k of kids.flat()) if (k != null) e.append(k);
    return e;
  };
  window.api = async function (url, opts) {
    const r = await fetch(url, opts);
    let data = {};
    try { data = await r.json(); } catch { /* sem corpo */ }
    if (!r.ok) {
      const e = new Error(data.error || 'Algo deu errado.');
      e.status = r.status;
      throw e;
    }
    return data;
  };
  window.timeLeft = function (endsAt) {
    const ms = endsAt - Date.now();
    if (ms <= 0) return 'encerrada';
    const h = Math.floor(ms / 3600e3);
    const m = Math.floor((ms % 3600e3) / 60e3);
    return h > 0 ? `faltam ${h}h${String(m).padStart(2, '0')}` : `faltam ${m} min`;
  };

  // Categorias e contagem de votação (uma chamada só)
  window.META = { categories: [], openCount: 0, maxClip: 10, votingHours: 48 };
  window.metaPromise = api('/api/meta').then((m) => { window.META = m; return m; }).catch(() => window.META);
  window.catLabel = (id) => (META.categories.find((c) => c.id === id) || { label: id }).label;
  window.fillCategories = async function (select, allLabel) {
    const m = await metaPromise;
    select.innerHTML = '';
    if (allLabel) select.append(el('option', { value: '', textContent: allLabel }));
    for (const c of m.categories) select.append(el('option', { value: c.id, textContent: c.label }));
  };

  // ---------- cabeçalho ----------
  const top = document.getElementById('top');
  if (top) {
    top.className = 'top';
    const right = el('div', { className: 'head-right' });
    if (cfg.channelUrl) {
      right.append(el('a', { className: 'btn small', href: cfg.channelUrl, target: '_blank', rel: 'noopener', textContent: 'Entrar no canal' }));
    }
    if (cfg.instagram) {
      const ig = /^https?:/.test(cfg.instagram) ? cfg.instagram : 'https://instagram.com/' + cfg.instagram.replace(/^@/, '');
      right.append(el('a', { className: 'link', href: ig, target: '_blank', rel: 'noopener', textContent: 'Instagram' }));
    }
    top.append(el('div', { className: 'head' },
      el('a', { className: 'brand', href: 'index.html' },
        el('span', { className: 'logo', textContent: '🔊' }),
        el('span', {}, el('b', { textContent: cfg.name }), el('small', { textContent: cfg.tagline }))),
      right));
  }

  // ---------- menu ----------
  const nav = document.getElementById('nav');
  if (nav) {
    nav.className = 'pills';
    const page = location.pathname.split('/').pop() || 'index.html';
    const items = [['index.html', 'Galeria'], ['votar.html', 'Votação'], ['criar.html', 'Criar figurinha'], ['admin.html', 'Painel do dono']];
    for (const [href, label] of items) {
      const a = el('a', { href, textContent: label });
      if (href === page) a.classList.add('on');
      if (href === 'votar.html') {
        metaPromise.then((m) => { if (m.openCount > 0) a.append(el('span', { className: 'dot', textContent: String(m.openCount) })); });
      }
      nav.append(a);
    }
  }

  const foot = document.getElementById('foot');
  if (foot) {
    foot.className = 'foot';
    foot.textContent = `${cfg.name} — figurinhas com som para WhatsApp.` + (cfg.channelUrl ? ' Siga o canal e ative as notificações.' : '');
  }

  // ---------- card de figurinha (galeria, votação e painel) ----------
  window.__cur = null;
  window.stickerCard = function (s, opts) {
    opts = opts || {};
    const v = el('video', { src: s.mp4, poster: s.thumb, loop: true, preload: 'none' });
    v.setAttribute('playsinline', '');
    const play = el('div', { className: 'play', textContent: '▶' });
    const media = el('div', { className: 'media' }, v, play);
    const line = el('div', { className: 'meta' });
    const paint = () => {
      const parts = [s.author ? 'por @' + s.author : 'por anônimo', s.votes + (s.votes === 1 ? ' voto' : ' votos'), s.plays + ' plays'];
      if (opts.timer) parts.push(s.open ? timeLeft(s.endsAt) : 'votação encerrada');
      line.textContent = parts.join(' · ');
    };
    paint();

    let counted = false;
    media.onclick = () => {
      if (v.paused) {
        if (window.__cur && window.__cur !== v) window.__cur.pause();
        v.muted = false;
        v.play().catch(() => {});
      } else {
        v.pause();
      }
    };
    v.onplay = () => {
      window.__cur = v;
      play.classList.add('hide');
      if (!counted && !opts.noCount) {
        counted = true;
        fetch('/api/play/' + s.id, { method: 'POST' }).catch(() => {});
        s.plays += 1;
        paint();
      }
    };
    v.onpause = () => play.classList.remove('hide');

    const info = el('div', { className: 'info' },
      el('div', { className: 'title', textContent: s.title || 'Sem título' }),
      el('div', { className: 'chips' }, el('span', { className: 'chip', textContent: catLabel(s.category) })),
      line);

    if (opts.onVote) {
      const btn = el('button', { className: 'btn small' + (s.voted ? ' ghost' : ''), type: 'button' });
      btn.textContent = s.voted ? '✓ Votei' : '👍 Votar';
      btn.disabled = s.voted;
      btn.onclick = async () => {
        btn.disabled = true;
        try {
          const r = await api('/api/vote/' + s.id, { method: 'POST' });
          s.votes = r.votes;
          s.voted = true;
        } catch (e) {
          if (e.status === 409) s.voted = true;
          else alert(e.message);
        }
        opts.onVote();
      };
      info.append(btn);
    }
    if (opts.extra) info.append(opts.extra);
    return el('div', { className: 'card' }, media, info);
  };
})();
