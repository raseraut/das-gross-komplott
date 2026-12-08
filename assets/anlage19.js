(() => {
  // Pause button + zoomable viewer for Anlage 19. Event delegation: works with the static site and the WordPress plugin.
  let lb, stage, img, opener = null, fullSrc = '';
  const st = { s: 1, x: 0, y: 0, fit: 1 };
  const pts = new Map();
  let pinch = 0, last = null;

  const apply = () => { img.style.transform = `translate(${st.x}px,${st.y}px) scale(${st.s})`; };
  const clamp = () => {
    const w = img.naturalWidth * st.s, h = img.naturalHeight * st.s, W = stage.clientWidth, H = stage.clientHeight;
    st.x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, st.x));
    st.y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, st.y));
  };
  const zoomAt = (f, cx, cy) => {
    const ns = Math.min(st.fit * 8, Math.max(st.fit, st.s * f)), r = ns / st.s;
    st.x = cx - (cx - st.x) * r; st.y = cy - (cy - st.y) * r; st.s = ns; clamp(); apply();
  };
  const reset = () => {
    if (!img.naturalWidth) return;
    st.fit = Math.min(stage.clientWidth / img.naturalWidth, stage.clientHeight / img.naturalHeight);
    st.s = st.fit; clamp(); apply();
  };
  const center = () => [stage.clientWidth / 2, stage.clientHeight / 2];

  function build() {
    lb = document.createElement('div');
    lb.className = 'a19-lb'; lb.hidden = true;
    lb.setAttribute('role', 'dialog'); lb.setAttribute('aria-modal', 'true');
    lb.setAttribute('aria-label', 'Anlage 19 – vergrößerte Ansicht');
    lb.innerHTML = '<div class="a19-lb-bar"><span>Anlage 19 – Mausrad/Pinch: zoomen, ziehen: verschieben</span>' +
      '<button type="button" data-z="out" aria-label="Verkleinern">−</button>' +
      '<button type="button" data-z="in" aria-label="Vergrößern">+</button>' +
      '<button type="button" data-z="reset" aria-label="Einpassen">⤢</button>' +
      '<button type="button" data-z="full" aria-label="Originaldatei in voller Auflösung laden" style="font-size:14px;padding:0 .7rem">Original</button>' +
      '<button type="button" data-z="close" aria-label="Schließen">✕</button></div>' +
      '<div class="a19-lb-stage"><img alt="Anlage 19 als Originalgrafik ohne QR-Code" draggable="false"></div>';
    document.body.appendChild(lb);
    stage = lb.querySelector('.a19-lb-stage'); img = lb.querySelector('img');
    img.addEventListener('load', reset);
    lb.querySelector('.a19-lb-bar').addEventListener('click', e => {
      const z = e.target.closest('button')?.dataset.z;
      if (!z) return;
      if (z === 'close') close(); else if (z === 'reset') reset();
      else if (z === 'full') { if (fullSrc && img.src !== fullSrc) img.src = fullSrc; e.target.closest('button').hidden = true; }
      else zoomAt(z === 'in' ? 1.5 : 1 / 1.5, ...center());
    });
    stage.addEventListener('wheel', e => {
      e.preventDefault();
      const b = stage.getBoundingClientRect();
      zoomAt(Math.exp(-e.deltaY * 0.0015), e.clientX - b.left, e.clientY - b.top);
    }, { passive: false });
    stage.addEventListener('pointerdown', e => {
      stage.setPointerCapture(e.pointerId); pts.set(e.pointerId, e);
      last = { x: e.clientX, y: e.clientY }; pinch = 0;
    });
    stage.addEventListener('pointermove', e => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, e);
      if (pts.size === 2) {
        const [a, b] = [...pts.values()], d = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
        const r = stage.getBoundingClientRect();
        if (pinch) zoomAt(d / pinch, (a.clientX + b.clientX) / 2 - r.left, (a.clientY + b.clientY) / 2 - r.top);
        pinch = d;
      } else if (pts.size === 1 && last) {
        st.x += e.clientX - last.x; st.y += e.clientY - last.y;
        last = { x: e.clientX, y: e.clientY }; clamp(); apply();
      }
    });
    const up = e => {
      pts.delete(e.pointerId); pinch = 0;
      const p = [...pts.values()][0];
      last = p ? { x: p.clientX, y: p.clientY } : null;
    };
    stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
    stage.addEventListener('dblclick', e => {
      const b = stage.getBoundingClientRect();
      if (st.s > st.fit * 1.05) reset(); else zoomAt(3, e.clientX - b.left, e.clientY - b.top);
    });
    addEventListener('resize', () => { if (!lb.hidden) reset(); });
  }

  function open(src, full) {
    if (!lb) build();
    opener = document.activeElement; fullSrc = full || '';
    const fb = lb.querySelector('[data-z="full"]'); fb.hidden = !full;
    lb.hidden = false; document.documentElement.style.overflow = 'hidden';
    if (img.getAttribute('src') !== src) img.src = src; else reset();
    lb.querySelector('[data-z="close"]').focus();
  }
  function close() {
    lb.hidden = true; document.documentElement.style.overflow = '';
    opener?.focus?.();
  }

  document.addEventListener('click', e => {
    const p = e.target.closest('[data-a19-pause]');
    if (p) {
      const on = p.closest('.a19-wrap').classList.toggle('a19-paused');
      p.setAttribute('aria-pressed', String(on)); p.textContent = on ? 'Weiter' : 'Pause';
      return;
    }
    const z = e.target.closest('[data-a19-zoom]');
    if (z) { e.preventDefault(); open(z.href, z.dataset.a19Full); }
  });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && lb && !lb.hidden) close(); });
})();
