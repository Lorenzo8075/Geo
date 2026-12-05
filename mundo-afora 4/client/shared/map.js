// Lightweight SVG maps. Maps are pre-projected at build time, so phones only draw paths:
// no map tiles, no heavy libraries. Pan/zoom uses touch + mouse events (Pointer Events
// are missing on iOS 12) and changes the SVG viewBox directly.
import { loadJSON } from './net.js';

export function loadMap(name) { return loadJSON('/maps/' + name + '.json'); }

export function mapMarkup(m, opts) {
  opts = opts || {};
  let s = '';
  if (m.sphere) s += '<path class="m-ocean" d="' + m.sphere + '"/>';
  if (m.grid && !opts.noGrid) s += '<path class="m-grid" d="' + m.grid + '"/>';
  for (let i = 0; i < m.countries.length; i++) {
    const c = m.countries[i];
    s += '<path class="m-land' + (c.x ? ' m-other' : '') + '" data-id="' + c.id + '" d="' + c.d + '"/>';
  }
  return s;
}

const PIN_PATH = 'M0,0 C-3,-9 -11,-14 -11,-23 A11,11 0 1 1 11,-23 C11,-14 3,-9 0,0 Z';
export function pinMarkup(color, label) {
  return '<path d="' + PIN_PATH + '" fill="' + color + '" stroke="#fff" stroke-width="2.5"/><circle cy="-23" r="4.5" fill="#fff"/>' + (label ? '<text y="-40" text-anchor="middle" class="pin-label">' + label + '</text>' : '');
}

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

// ---------------- Phone: interactive pin map ----------------
export class PinMap {
  constructor(el, m, opts) {
    this.el = el; this.m = m; this.opts = opts;
    this.W = m.w; this.H = m.h;
    this.minW = opts.minW || this.W / 25;
    this.pin = null;
    this.color = opts.color || '#ff595e';
    el.innerHTML =
      '<div class="pm' + (opts.noBorders ? ' pm-noborders' : '') + '">' +
      '<svg class="pm-svg" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" preserveAspectRatio="none">' +
      '<g id="pmLayer">' + mapMarkup(m) + '</g><g class="pm-pin"></g></svg>' +
      '<div class="pm-loupe"><svg viewBox="0 0 10 10" preserveAspectRatio="none" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink"><use href="#pmLayer" xlink:href="#pmLayer"/></svg><i></i></div>' +
      '<div class="pm-zoom"><button type="button" data-z="in">+</button><button type="button" data-z="out">−</button><button type="button" data-z="reset">⟲</button></div>' +
      '</div>';
    this.root = el.firstChild;
    this.svg = this.root.querySelector('.pm-svg');
    this.pinG = this.root.querySelector('.pm-pin');
    this.loupe = this.root.querySelector('.pm-loupe');
    this.loupeSvg = this.loupe.querySelector('svg');
    this.focus = opts.focus || [0, 0, this.W, this.H];
    this.measure();
    this.view = this.fit(this.focus);
    this.render();
    this.bind();
    const self = this;
    this.onResize = function () { const c = self.center(); self.measure(); self.view = self.fitCenter(c, self.view.w); self.render(); };
    window.addEventListener('resize', this.onResize);
  }
  destroy() { window.removeEventListener('resize', this.onResize); }
  measure() { const r = this.svg.getBoundingClientRect(); this.rect = r; this.aspect = (r.height || 1) / (r.width || 1); }
  fit(box) {
    // Expand box to the screen's aspect ratio so map units stay square.
    let w = box[2], h = box[3];
    if (h / w < this.aspect) h = w * this.aspect; else w = h / this.aspect;
    return this.clampView({ x: box[0] + box[2] / 2 - w / 2, y: box[1] + box[3] / 2 - h / 2, w: w, h: h });
  }
  fitCenter(c, w) { return this.clampView({ x: c[0] - w / 2, y: c[1] - (w * this.aspect) / 2, w: w, h: w * this.aspect }); }
  center() { return [this.view.x + this.view.w / 2, this.view.y + this.view.h / 2]; }
  clampView(v) {
    const maxW = Math.max(this.W, this.H / this.aspect) * 1.15;
    const w = clamp(v.w, this.minW, maxW), h = w * this.aspect;
    const cx = v.x + v.w / 2, cy = v.y + v.h / 2;
    const ncx = clamp(cx, Math.min(w / 2, this.W / 2), Math.max(this.W - w / 2, this.W / 2));
    const ncy = clamp(cy, Math.min(h / 2, this.H / 2), Math.max(this.H - h / 2, this.H / 2));
    return { x: ncx - w / 2, y: ncy - h / 2, w: w, h: h };
  }
  toMap(clientX, clientY) {
    const r = this.rect;
    return { x: this.view.x + ((clientX - r.left) / r.width) * this.view.w, y: this.view.y + ((clientY - r.top) / r.height) * this.view.h };
  }
  toScreen(p) {
    const r = this.rect;
    return { x: r.left + ((p.x - this.view.x) / this.view.w) * r.width, y: r.top + ((p.y - this.view.y) / this.view.h) * r.height };
  }
  render() {
    const self = this;
    if (this.raf) return;
    this.raf = requestAnimationFrame(function () {
      self.raf = null;
      const v = self.view;
      self.svg.setAttribute('viewBox', v.x + ' ' + v.y + ' ' + v.w + ' ' + v.h);
      if (self.pin) {
        const s = v.w / (self.rect.width || 1);
        self.pinG.setAttribute('transform', 'translate(' + self.pin.x + ',' + self.pin.y + ') scale(' + s + ')');
        if (!self.pinG.firstChild) self.pinG.innerHTML = pinMarkup(self.color);
      }
    });
  }
  setPin(p, silent) {
    p.x = clamp(p.x, 0, this.W); p.y = clamp(p.y, 0, this.H);
    this.pin = p;
    this.render();
    if (!silent && this.opts.onChange) this.opts.onChange(p);
  }
  showLoupe(clientX, clientY, p) {
    const r = this.root.getBoundingClientRect();
    const size = 120, zoomW = this.view.w / 4;
    this.loupe.style.display = 'block';
    let lx = clientX - r.left - size / 2, ly = clientY - r.top - size - 80;
    if (ly < 4) ly = clientY - r.top + 40;
    this.loupe.style.left = lx + 'px';
    this.loupe.style.top = ly + 'px';
    this.loupeSvg.setAttribute('viewBox', (p.x - zoomW / 2) + ' ' + (p.y - zoomW / 2) + ' ' + zoomW + ' ' + zoomW);
  }
  hideLoupe() { this.loupe.style.display = 'none'; }
  zoomAt(factor, cx, cy) {
    const v = this.view;
    const nw = v.w * factor;
    const fx = (cx - v.x) / v.w, fy = (cy - v.y) / v.h;
    this.view = this.clampView({ x: cx - fx * nw, y: cy - fy * nw * this.aspect, w: nw, h: nw * this.aspect });
    this.render();
  }
  bind() {
    const self = this, svg = this.svg;
    const OFFSET = 70; // when dragging, the pin sits above the finger so you can see it
    let mode = null, start = null, startView = null, pinch = null, moved = 0;

    function nearPin(cx, cy) {
      if (!self.pin) return false;
      const s = self.toScreen(self.pin);
      const dx = cx - s.x, dy = cy - (s.y - 20);
      return dx * dx + dy * dy < 40 * 40;
    }
    function touchDist(t) { const dx = t[0].clientX - t[1].clientX, dy = t[0].clientY - t[1].clientY; return Math.sqrt(dx * dx + dy * dy); }

    svg.addEventListener('touchstart', function (e) {
      e.preventDefault();
      self.measure();
      const t = e.touches;
      if (t.length === 1) {
        start = { x: t[0].clientX, y: t[0].clientY, time: Date.now() }; startView = { x: self.view.x, y: self.view.y, w: self.view.w, h: self.view.h }; moved = 0;
        mode = nearPin(start.x, start.y) ? 'drag' : 'pan';
        if (mode === 'drag') { const p = self.toMap(start.x, start.y - OFFSET); self.setPin(p, true); self.showLoupe(start.x, start.y, p); }
      } else if (t.length === 2) {
        mode = 'pinch'; self.hideLoupe();
        const mx = (t[0].clientX + t[1].clientX) / 2, my = (t[0].clientY + t[1].clientY) / 2;
        pinch = { d: touchDist(t), m: self.toMap(mx, my), view: { x: self.view.x, y: self.view.y, w: self.view.w, h: self.view.h }, sx: mx, sy: my };
      }
    }, { passive: false });
    svg.addEventListener('touchmove', function (e) {
      e.preventDefault();
      const t = e.touches;
      if (mode === 'pan' && t.length === 1) {
        const dx = t[0].clientX - start.x, dy = t[0].clientY - start.y;
        moved = Math.max(moved, Math.abs(dx) + Math.abs(dy));
        const k = startView.w / self.rect.width;
        self.view = self.clampView({ x: startView.x - dx * k, y: startView.y - dy * k, w: startView.w, h: startView.h });
        self.render();
      } else if (mode === 'drag' && t.length === 1) {
        const p = self.toMap(t[0].clientX, t[0].clientY - OFFSET);
        self.setPin(p, true); self.showLoupe(t[0].clientX, t[0].clientY, p);
      } else if (mode === 'pinch' && t.length === 2) {
        const f = pinch.d / Math.max(20, touchDist(t));
        const mx = (t[0].clientX + t[1].clientX) / 2, my = (t[0].clientY + t[1].clientY) / 2;
        const nw = pinch.view.w * f;
        const fx = (mx - self.rect.left) / self.rect.width, fy = (my - self.rect.top) / self.rect.height;
        self.view = self.clampView({ x: pinch.m.x - fx * nw, y: pinch.m.y - fy * nw * self.aspect, w: nw, h: nw * self.aspect });
        self.render();
      }
    }, { passive: false });
    svg.addEventListener('touchend', function (e) {
      e.preventDefault();
      if (mode === 'pan' && e.touches.length === 0 && moved < 10 && Date.now() - start.time < 600) {
        self.setPin(self.toMap(start.x, start.y));
      } else if (mode === 'drag') {
        self.hideLoupe();
        if (self.opts.onChange) self.opts.onChange(self.pin);
      }
      if (e.touches.length === 0) mode = null;
      else if (e.touches.length === 1) { mode = 'pan'; start = { x: e.touches[0].clientX, y: e.touches[0].clientY, time: 0 }; startView = { x: self.view.x, y: self.view.y, w: self.view.w, h: self.view.h }; moved = 99; }
    }, { passive: false });
    svg.addEventListener('touchcancel', function () { mode = null; self.hideLoupe(); });

    // Mouse (laptops, tablets with mice).
    let mdown = null;
    svg.addEventListener('mousedown', function (e) {
      self.measure();
      mdown = { x: e.clientX, y: e.clientY, view: { x: self.view.x, y: self.view.y, w: self.view.w, h: self.view.h }, drag: nearPin(e.clientX, e.clientY), moved: 0 };
    });
    window.addEventListener('mousemove', function (e) {
      if (!mdown) return;
      const dx = e.clientX - mdown.x, dy = e.clientY - mdown.y;
      mdown.moved = Math.max(mdown.moved, Math.abs(dx) + Math.abs(dy));
      if (mdown.drag) { self.setPin(self.toMap(e.clientX, e.clientY), true); return; }
      const k = mdown.view.w / self.rect.width;
      self.view = self.clampView({ x: mdown.view.x - dx * k, y: mdown.view.y - dy * k, w: mdown.view.w, h: mdown.view.h });
      self.render();
    });
    window.addEventListener('mouseup', function (e) {
      if (!mdown) return;
      if (mdown.drag || mdown.moved < 5) self.setPin(self.toMap(e.clientX, e.clientY));
      mdown = null;
    });
    svg.addEventListener('wheel', function (e) {
      e.preventDefault(); self.measure();
      const p = self.toMap(e.clientX, e.clientY);
      self.zoomAt(e.deltaY > 0 ? 1.2 : 1 / 1.2, p.x, p.y);
    }, { passive: false });

    this.root.querySelector('.pm-zoom').addEventListener('click', function (e) {
      const b = e.target.closest ? e.target.closest('button') : e.target;
      if (!b) return;
      self.measure();
      const c = self.pin || { x: self.center()[0], y: self.center()[1] };
      const z = b.getAttribute('data-z');
      if (z === 'in') self.zoomAt(1 / 1.6, c.x, c.y);
      else if (z === 'out') self.zoomAt(1.6, c.x, c.y);
      else { self.view = self.fit(self.focus); self.render(); }
    });
  }
}

// ---------------- TV: display map with animated camera ----------------
export class ShowMap {
  constructor(el, m, opts) {
    opts = opts || {};
    this.el = el; this.m = m; this.W = m.w; this.H = m.h;
    el.innerHTML = '<svg class="sm-svg" xmlns="http://www.w3.org/2000/svg" preserveAspectRatio="xMidYMid meet"><g class="sm-map">' + mapMarkup(m) + '</g><g class="sm-lines"></g><g class="sm-pins"></g></svg>';
    this.svg = el.firstChild;
    this.lines = this.svg.querySelector('.sm-lines');
    this.pinsG = this.svg.querySelector('.sm-pins');
    this.view = [0, 0, this.W, this.H];
    this.apply();
  }
  apply() { this.svg.setAttribute('viewBox', this.view.join(' ')); }
  fitBox(box, pad) {
    pad = pad || 1.4;
    const r = this.svg.getBoundingClientRect();
    const aspect = (r.height || 9) / (r.width || 16);
    let w = box[2] * pad, h = box[3] * pad;
    if (h / w < aspect) h = w * aspect; else w = h / aspect;
    w = Math.max(w, this.W / 14); h = w * aspect;
    return [box[0] + box[2] / 2 - w / 2, box[1] + box[3] / 2 - h / 2, w, h];
  }
  flyTo(box, ms, pad) {
    const to = this.fitBox(box, pad), from = this.view.slice(), self = this, t0 = performance.now();
    ms = ms || 1200;
    cancelAnimationFrame(this.anim);
    function step(t) {
      const k = Math.min(1, (t - t0) / ms), e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      self.view = from.map(function (v, i) { return v + (to[i] - v) * e; });
      self.apply();
      if (k < 1) self.anim = requestAnimationFrame(step);
    }
    this.anim = requestAnimationFrame(step);
  }
  scale() { const r = this.svg.getBoundingClientRect(); return this.view[2] / (r.width || 1); }
  highlight(ids, cls) {
    const list = this.svg.querySelectorAll('.m-land');
    for (let i = 0; i < list.length; i++) list[i].classList.toggle(cls || 'hl', ids.indexOf(list[i].getAttribute('data-id')) >= 0);
  }
  clearPins() { this.pinsG.innerHTML = ''; this.lines.innerHTML = ''; }
}
