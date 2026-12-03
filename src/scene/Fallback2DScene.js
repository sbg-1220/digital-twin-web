export class Fallback2DScene {
  constructor(container, assets, callbacks = {}) {
    this.container = container;
    this.assets = assets;
    this.callbacks = callbacks;

    this.layers = {
      labels: true,
      flow: true,
      heatmap: false,
      xray: false,
      patrol: false
    };
    this.controlState = {
      ai_eco: true,
      radar_boost: false,
      line_overdrive: false,
      agv_boost: false,
      bess_charge: false,
      cooling_boost: false,
      turbine_boost: false
    };
    this.selectedAssetId = null;
    this.theme = 'night';
    this.startTime = performance.now();
    this.fpsFrames = 0;
    this.fpsLast = performance.now();

    this.canvas = document.createElement('canvas');
    this.canvas.className = 'fallback-2d-canvas';
    this.ctx = this.canvas.getContext('2d');
    this.container.appendChild(this.canvas);

    // Normalized layout coordinates within center viewport
    this.layout = {
      A1: { nx: 0.50, ny: 0.46, w: 66, h: 66 },
      B1: { nx: 0.36, ny: 0.42, w: 72, h: 48 },
      B2: { nx: 0.36, ny: 0.62, w: 68, h: 44 },
      C1: { nx: 0.64, ny: 0.62, w: 72, h: 48 },
      C2: { nx: 0.64, ny: 0.38, w: 64, h: 46 },
      D1: { nx: 0.50, ny: 0.25, w: 92, h: 42 }
    };

    this.canvas.addEventListener('click', (e) => {
      const rect = this.canvas.getBoundingClientRect();
      const mx = e.clientX - rect.left;
      const my = e.clientY - rect.top;
      for (const id of Object.keys(this.layout)) {
        const p = this._screenPos(id);
        if (Math.hypot(mx - p.x, my - p.y) < 42) {
          this.selectAsset(id);
          return;
        }
      }
    });

    window.addEventListener('resize', () => this._resize());
    this._resize();
  }

  _resize() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(300, this.container.clientWidth);
    const h = Math.max(200, this.container.clientHeight);
    this.w = w;
    this.h = h;
    this.canvas.width = Math.round(w * dpr);
    this.canvas.height = Math.round(h * dpr);
    this.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  _screenPos(id) {
    const item = this.layout[id];
    return { x: item.nx * this.w, y: item.ny * this.h };
  }

  selectAsset(assetId) {
    this.selectedAssetId = !assetId || assetId === 'overview' ? null : assetId;
    this.callbacks.onSelectAsset?.(this.selectedAssetId);
  }

  setLayer(name, enabled) {
    this.layers[name] = enabled;
  }

  setTheme(theme) {
    this.theme = theme;
  }

  syncControls(ctrl) {
    this.controlState = { ...ctrl };
  }

  start() {
    const loop = () => {
      this.animId = requestAnimationFrame(loop);
      this._render();
    };
    loop();
  }

  _render() {
    const ctx = this.ctx;
    const w = this.w;
    const h = this.h;
    const t = (performance.now() - this.startTime) / 1000;

    // Background gradient by theme
    const bgMap = {
      night: ['#071326', '#040914'],
      dusk: ['#1f1633', '#0e0b1a'],
      day: ['#284b6e', '#162c44']
    };
    const [c0, c1] = bgMap[this.theme] || bgMap.night;
    const bg = ctx.createRadialGradient(w * 0.5, h * 0.48, 30, w * 0.5, h * 0.5, Math.max(w, h) * 0.65);
    bg.addColorStop(0, c0);
    bg.addColorStop(1, c1);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle holographic grid
    ctx.strokeStyle = this.layers.xray ? 'rgba(0, 240, 255, 0.16)' : 'rgba(0, 220, 255, 0.06)';
    ctx.lineWidth = 1;
    const step = 36;
    for (let x = 0; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = 0; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Center radar sweep
    const center = this._screenPos('A1');
    const radarR = ((t * (this.controlState.radar_boost ? 130 : 75)) % 260) + 20;
    ctx.beginPath();
    ctx.arc(center.x, center.y, radarR, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(0, 240, 255, ${Math.max(0, 0.45 - radarR / 620)})`;
    ctx.lineWidth = 2;
    ctx.stroke();

    // Optional Heatmap
    if (this.layers.heatmap) {
      const heatColors = {
        A1: 'rgba(0, 240, 255, 0.35)',
        B1: 'rgba(255, 160, 20, 0.42)',
        B2: 'rgba(0, 170, 255, 0.28)',
        C1: 'rgba(16, 245, 160, 0.38)',
        C2: 'rgba(255, 70, 80, 0.48)',
        D1: 'rgba(16, 245, 160, 0.35)'
      };
      Object.keys(this.layout).forEach((id) => {
        const p = this._screenPos(id);
        const g = ctx.createRadialGradient(p.x, p.y, 6, p.x, p.y, 92);
        g.addColorStop(0, heatColors[id]);
        g.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(p.x, p.y, 92, 0, Math.PI * 2);
        ctx.fill();
      });
    }

    // Energy Flow Lines + Photon Pulses
    if (this.layers.flow) {
      const links = [
        ['D1', 'A1', '#10f5a0'],
        ['D1', 'C1', '#10f5a0'],
        ['C1', 'A1', '#00f0ff'],
        ['A1', 'B1', '#00f0ff'],
        ['C2', 'A1', '#38bdf8'],
        ['B1', 'B2', '#ffb020']
      ];
      const speed = this.controlState.turbine_boost ? 0.55 : 0.32;
      links.forEach(([from, to, color], idx) => {
        const p1 = this._screenPos(from);
        const p2 = this._screenPos(to);
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.strokeStyle = color + '55';
        ctx.lineWidth = 2;
        ctx.stroke();

        const prog = (t * speed + idx * 0.19) % 1;
        const px = p1.x + (p2.x - p1.x) * prog;
        const py = p1.y + (p2.y - p1.y) * prog;
        ctx.beginPath();
        ctx.arc(px, py, 4, 0, Math.PI * 2);
        ctx.fillStyle = color;
        ctx.fill();
      });
    }

    // Draw 6 stylized facilities
    const projected = [];
    Object.keys(this.layout).forEach((id) => {
      const item = this.layout[id];
      const p = this._screenPos(id);
      const asset = this.assets[id];
      const selected = this.selectedAssetId === id;
      const isWarn = asset.status === 'warning';
      const stroke = isWarn ? '#ffb020' : selected ? '#10f5a0' : '#00f0ff';

      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.fillStyle = this.layers.xray ? 'rgba(0, 240, 255, 0.08)' : 'rgba(14, 34, 62, 0.88)';
      ctx.strokeStyle = stroke;
      ctx.lineWidth = selected ? 2.5 : 1.5;
      ctx.beginPath();
      ctx.rect(-item.w / 2, -item.h / 2, item.w, item.h);
      ctx.fill();
      ctx.stroke();

      // Inner emblem
      ctx.fillStyle = stroke;
      ctx.font = 'bold 13px "JetBrains Mono", monospace';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(id, 0, 0);
      ctx.restore();

      if (this.layers.labels) {
        projected.push({ id, x: p.x, y: p.y - item.h / 2 - 8, visible: true });
      }
    });

    this.callbacks.onFrameLabels?.(projected);

    this.fpsFrames++;
    const now = performance.now();
    if (now - this.fpsLast >= 1000) {
      this.callbacks.onFps?.(this.fpsFrames);
      this.fpsFrames = 0;
      this.fpsLast = now;
    }
  }
}
