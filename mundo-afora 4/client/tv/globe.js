// Spinning globe on a canvas (TV only).
import { geoOrthographic, geoPath, geoGraticule10 } from 'd3-geo';
import { feature } from 'topojson-client';
import { loadJSON } from '../shared/net.js';

export class Globe {
  constructor(canvas) {
    this.c = canvas; this.g = canvas.getContext('2d');
    this.rot = [-50, -12]; this.speed = 0.08; this.target = 0.08;
    this.proj = geoOrthographic().clipAngle(90);
    this.path = geoPath(this.proj, this.g);
    this.grid = geoGraticule10();
    const self = this;
    loadJSON('/maps/land-110m.json').then(function (topo) { self.land = feature(topo, topo.objects.land); });
    this.loop = this.loop.bind(this);
    this.raf = requestAnimationFrame(this.loop);
  }
  destroy() { cancelAnimationFrame(this.raf); }
  spin(speed) { this.target = speed; }
  loop() {
    this.raf = requestAnimationFrame(this.loop);
    const c = this.c, dpr = Math.min(2, window.devicePixelRatio || 1);
    const w = c.clientWidth, h = c.clientHeight;
    if (!w) return;
    if (c.width !== w * dpr) { c.width = w * dpr; c.height = h * dpr; }
    const g = this.g, r = Math.min(w, h) / 2 - 4;
    this.speed += (this.target - this.speed) * 0.04;
    this.rot[0] += this.speed * 6;
    this.proj.translate([w / 2, h / 2]).scale(r).rotate(this.rot);
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
    g.clearRect(0, 0, w, h);
    const grad = g.createRadialGradient(w / 2 - r * 0.35, h / 2 - r * 0.35, r * 0.1, w / 2, h / 2, r);
    grad.addColorStop(0, '#6ec6ff'); grad.addColorStop(1, '#0d47a1');
    g.beginPath(); g.arc(w / 2, h / 2, r, 0, Math.PI * 2); g.fillStyle = grad; g.fill();
    g.beginPath(); this.path(this.grid); g.strokeStyle = 'rgba(255,255,255,.18)'; g.lineWidth = 1; g.stroke();
    if (this.land) { g.beginPath(); this.path(this.land); g.fillStyle = '#7ccf6b'; g.fill(); g.strokeStyle = '#3f8f3a'; g.lineWidth = 1; g.stroke(); }
    const shine = g.createRadialGradient(w / 2 - r * 0.4, h / 2 - r * 0.45, 0, w / 2, h / 2, r * 1.05);
    shine.addColorStop(0, 'rgba(255,255,255,.35)'); shine.addColorStop(0.5, 'rgba(255,255,255,0)'); shine.addColorStop(1, 'rgba(0,0,40,.35)');
    g.beginPath(); g.arc(w / 2, h / 2, r, 0, Math.PI * 2); g.fillStyle = shine; g.fill();
  }
}
