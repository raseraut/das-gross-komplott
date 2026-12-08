(() => {
  const DOCS = 'assets/dokumente';
  // Some headings in content.html are cut mid-sentence; the rest sits at the start of the paragraph.
  const FIX = {
    p3: 'Manipulationen',
    p6: 'und vereitelte Einsichtnahme der Klägerseite',
    p7: '01.06.2014 wissenschaftlich nachgewiesen - vor Buchners Anhörung',
    p11: 'Buchner-Seiten wegkopiert'
  };

  const $ = (s, r = document) => r.querySelector(s);
  const el = (tag, cls, html) => {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html != null) e.innerHTML = html;
    return e;
  };

  async function load() {
    const res = await fetch('content.html');
    if (!res.ok) throw new Error(res.status);
    const text = (await res.text()).replaceAll('{{DOKUMENTE_URL}}', DOCS);
    return new DOMParser().parseFromString(text, 'text/html');
  }

  function parse(doc) {
    const h1 = $('header h1', doc)?.textContent || 'Das große Komplott';
    const domain = $('header p strong', doc)?.textContent || '';
    const lead = $('header .lead', doc)?.textContent || '';
    const mainPdf = $('header a.button', doc)?.getAttribute('href') || '';
    const final = $('.final', doc)?.innerHTML || '';
    const docs = new Map();
    const sections = [...doc.querySelectorAll('section[id]')].map(s => {
      const num = $('.secno', s)?.textContent.replace('.', '').trim() || '';
      const h2 = $('h2', s);
      let title = [...h2.childNodes].filter(n => !(n.nodeType === 1 && n.classList.contains('secno')))
        .map(n => n.textContent).join('').trim();
      const body = el('div', 'body');
      [...s.children].filter(c => c !== h2).forEach(c => body.appendChild(c.cloneNode(true)));
      const first = $('p.para', body);
      const fx = FIX[s.id];
      if (fx && first && first.firstChild?.nodeType === 3 && first.firstChild.data.startsWith(fx)) {
        title += ' ' + fx;
        first.firstChild.data = first.firstChild.data.slice(fx.length).trimStart();
      }
      body.querySelectorAll('a.button').forEach(a => {
        a.className = 'doc-link';
        a.target = '_blank';
        a.rel = 'noopener';
        docs.set(a.getAttribute('href'), a.textContent.replace(/\s*öffnen\s*\(PDF\)/i, '').trim());
      });
      return { id: s.id, num, title, body };
    });
    return { h1, domain, lead, mainPdf, final, sections, docs };
  }

  function build(d) {
    const app = $('#app');
    app.innerHTML = '';

    const bar = el('div', 'topbar',
      `<button id="menu" aria-label="Inhaltsverzeichnis">☰</button><span class="brand">${d.h1}</span>
       <button id="theme" aria-label="Darstellung wechseln">◐</button>`);
    app.appendChild(bar);

    const layout = el('div', 'layout');
    const nav = el('nav', 'toc');
    nav.innerHTML = `<input id="filter" type="search" placeholder="Punkte filtern …" aria-label="Filter"><ol></ol>`;
    const ol = $('ol', nav);
    d.sections.forEach(s => ol.appendChild(el('li', '', `<a href="#${s.id}" data-id="${s.id}"><b>${s.num}</b><span>${s.title}</span></a>`)));
    layout.appendChild(nav);

    const main = el('main');
    const hero = el('header', 'hero',
      `<p class="kicker">Das große Komplott · Bayern</p><h1>${d.h1}</h1>
       <p class="domain">${d.domain}</p><p class="lead">${d.lead}</p>
       ${d.mainPdf ? `<a class="btn" href="${d.mainPdf}" target="_blank" rel="noopener">Strafanzeige vollständig öffnen (PDF)</a>` : ''}`);
    main.appendChild(hero);
    if (d.final) main.appendChild(el('aside', 'memorial', d.final));

    const docsBox = el('section', 'docs');
    docsBox.innerHTML = '<h2 class="docs-title">Dokumente</h2>';
    const grid = el('div', 'grid');
    d.docs.forEach((label, href) => {
      const a = el('a', 'card', `<span class="pdf">PDF</span><span>${label}</span>`);
      a.href = href; a.target = '_blank'; a.rel = 'noopener';
      grid.appendChild(a);
    });
    docsBox.appendChild(grid);
    main.appendChild(docsBox);

    d.sections.forEach(s => {
      const sec = el('section', 'point');
      sec.id = s.id;
      sec.dataset.text = (s.title + ' ' + s.body.textContent).toLowerCase();
      sec.appendChild(el('h2', '', `<span class="num">${s.num}</span><span>${s.title}</span>`));
      sec.appendChild(s.body);
      main.appendChild(sec);
    });

    main.appendChild(el('footer', '', `<p>${d.domain}</p>`));
    layout.appendChild(main);
    app.appendChild(layout);

    // filter
    $('#filter').addEventListener('input', e => {
      const q = e.target.value.trim().toLowerCase();
      d.sections.forEach(s => {
        const hit = !q || document.getElementById(s.id).dataset.text.includes(q);
        document.getElementById(s.id).classList.toggle('dim', !hit);
        $(`a[data-id="${s.id}"]`).parentElement.hidden = !hit;
      });
    });

    // mobile menu + theme
    $('#menu').onclick = () => nav.classList.toggle('open');
    nav.addEventListener('click', e => { if (e.target.closest('a')) nav.classList.remove('open'); });
    const root = document.documentElement;
    const saved = localStorage.getItem('dgk-theme');
    if (saved) root.dataset.theme = saved;
    $('#theme').onclick = () => {
      const dark = root.dataset.theme ? root.dataset.theme === 'dark'
        : matchMedia('(prefers-color-scheme: dark)').matches;
      root.dataset.theme = dark ? 'light' : 'dark';
      localStorage.setItem('dgk-theme', root.dataset.theme);
    };

    // scroll spy + progress
    const links = new Map([...nav.querySelectorAll('a')].map(a => [a.dataset.id, a]));
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (e.isIntersecting) {
        links.forEach(l => l.classList.remove('on'));
        links.get(e.target.id)?.classList.add('on');
      }
    }), { rootMargin: '-20% 0px -70% 0px' });
    document.querySelectorAll('.point').forEach(p => io.observe(p));
    const prog = $('#progress');
    addEventListener('scroll', () => {
      const h = document.documentElement;
      prog.style.width = (h.scrollTop / (h.scrollHeight - h.clientHeight) * 100) + '%';
    }, { passive: true });
  }

  load().then(parse).then(build).catch(() => {
    $('#app').innerHTML = '<p class="loading">Inhalte konnten nicht geladen werden. Bitte die Seite über einen Webserver öffnen (nicht per Doppelklick).</p>';
  });
})();
