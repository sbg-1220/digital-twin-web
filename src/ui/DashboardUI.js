export class DashboardUI {
  constructor(telemetry, callbacks = {}) {
    this.telemetry = telemetry;
    this.callbacks = callbacks;
    this.selectedAssetId = null;
    this.labelElements = {};
    this.toastTimer = null;

    this.chartCanvas = document.getElementById('power-chart');
    this.chartCtx = this.chartCanvas.getContext('2d');

    this._initLabels();
    this._bindControls();
    this._startClock();
    this.renderInspector(null);
    this.renderAlerts();
  }

  _initLabels() {
    const layer = document.getElementById('labels-layer');
    layer.innerHTML = '';

    Object.values(this.telemetry.assets).forEach((asset) => {
      const el = document.createElement('div');
      el.className = `scene-label ${asset.status === 'warning' ? 'warning' : ''}`;
      el.dataset.id = asset.id;
      el.innerHTML = `
        <div class="scene-label-card">
          <span class="label-code">${asset.code}</span>
          <span class="label-name">${asset.name}</span>
          <span class="label-metric" id="lbl-metric-${asset.id}">--</span>
        </div>
        <div class="scene-label-stem"></div>
      `;
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        this.callbacks.onSelectAsset?.(asset.id, {
          action: 'select_asset',
          id: `label-${asset.id}`,
          target: asset.id,
          value: asset.id,
          label: `${asset.code} ${asset.name}`,
          extra: { source: 'scene_label' }
        });
      });
      layer.appendChild(el);
      this.labelElements[asset.id] = el;
    });
  }

  _bindControls() {
    // Camera Preset Buttons
    document.querySelectorAll('[data-camera]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.dataset.camera;
        this.callbacks.onSelectAsset?.(key === 'overview' ? null : key, {
          action: 'camera',
          id: `camera-${key}`,
          target: key,
          value: key,
          label: btn.textContent.trim(),
          extra: { source: 'dock_camera' }
        });
      });
    });

    // Layer Toggle Buttons
    const bindToggle = (id, layerName, toastOn, toastOff) => {
      const btn = document.getElementById(id);
      btn.addEventListener('click', () => {
        const active = !btn.classList.contains('active');
        btn.classList.toggle('active', active);
        this.callbacks.onToggleLayer?.(layerName, active, {
          id,
          label: btn.textContent.trim()
        });
        this.showToast(active ? toastOn : toastOff);
      });
    };

    bindToggle('toggle-labels', 'labels', '已开启 3D 空间数据标签', '已隐藏 3D 空间数据标签');
    bindToggle('toggle-flow', 'flow', '已开启微电网能流管线可视化', '已关闭能流管线');
    bindToggle('toggle-heatmap', 'heatmap', '已叠加园区热力分布图层', '已关闭热力分布图层');
    bindToggle('toggle-xray', 'xray', '已进入 X-Ray 透视结构模式', '已恢复实景渲染模式');
    bindToggle('toggle-patrol', 'patrol', '已启动全园区自动巡检漫游', '已停止自动巡检');

    // Theme Buttons
    document.querySelectorAll('[data-theme]').forEach((btn) => {
      btn.addEventListener('click', () => {
        document.querySelectorAll('[data-theme]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        const theme = btn.dataset.theme;
        this.callbacks.onChangeTheme?.(theme, {
          id: `theme-${theme}`,
          label: btn.textContent.trim()
        });
        const names = { night: '赛博夜景', dusk: '黄金黄昏', day: '日间工业' };
        this.showToast(`光照环境已切换：${names[theme]}`);
      });
    });

    // Reset Selection
    document.getElementById('btn-reset-selection').addEventListener('click', () => {
      this.callbacks.onSelectAsset?.(null, {
        action: 'camera',
        id: 'btn-reset-selection',
        target: 'overview',
        value: 'overview',
        label: '返回总览',
        extra: { source: 'right_reset_btn' }
      });
    });

    // Collapse / Expand HUD
    const hudRoot = document.getElementById('hud-root');
    document.getElementById('btn-toggle-hud').addEventListener('click', () => {
      const collapsed = hudRoot.classList.toggle('hud-collapsed');
      this.callbacks.onToggleHud?.(collapsed);
      this.showToast(collapsed ? '已收起数据面板，沉浸浏览三维场景' : '已展开数据监测面板');
    });
  }

  _startClock() {
    const clockEl = document.getElementById('hud-clock');
    const dateEl = document.getElementById('hud-date');
    const latencyEl = document.getElementById('sync-latency');

    const update = () => {
      const now = new Date();
      clockEl.textContent = now.toTimeString().slice(0, 8);
      const y = now.getFullYear();
      const m = String(now.getMonth() + 1).padStart(2, '0');
      const d = String(now.getDate()).padStart(2, '0');
      dateEl.textContent = `${y}/${m}/${d}`;
      latencyEl.textContent = `${14 + Math.floor(Math.random() * 9)}ms`;
    };

    update();
    setInterval(update, 1000);
  }

  setPatrolButtonState(active) {
    document.getElementById('toggle-patrol').classList.toggle('active', active);
  }

  updateFps(fps) {
    const el = document.getElementById('fps-counter');
    if (el) el.textContent = `${fps} FPS`;
  }

  showToast(message) {
    const toast = document.getElementById('hud-toast');
    toast.textContent = message;
    toast.classList.add('show');
    clearTimeout(this.toastTimer);
    this.toastTimer = setTimeout(() => toast.classList.remove('show'), 2600);
  }

  updateProjectedLabels(projected) {
    const labelsLayer = document.getElementById('labels-layer');
    if (projected.length === 0) {
      labelsLayer.style.display = 'none';
      return;
    }
    labelsLayer.style.display = 'block';

    projected.forEach(({ id, x, y, visible }) => {
      const el = this.labelElements[id];
      if (!el) return;
      if (!visible) {
        el.style.opacity = '0';
        el.style.pointerEvents = 'none';
        return;
      }
      el.style.opacity = '1';
      el.style.pointerEvents = 'auto';
      el.style.left = `${x.toFixed(1)}px`;
      el.style.top = `${y.toFixed(1)}px`;
      el.classList.toggle('selected', this.selectedAssetId === id);

      const asset = this.telemetry.assets[id];
      el.classList.toggle('warning', asset.status === 'warning');
      const metricEl = document.getElementById(`lbl-metric-${id}`);
      if (metricEl) {
        if (id === 'D1') metricEl.textContent = `+${asset.metrics.power} MW`;
        else if (id === 'C1') metricEl.textContent = `SOC ${asset.metrics.soc}%`;
        else if (id === 'C2') metricEl.textContent = `${asset.metrics.temp}°C`;
        else metricEl.textContent = `${asset.metrics.power} MW`;
      }
    });
  }

  setSelectedAsset(assetId) {
    this.selectedAssetId = assetId;

    // Update bottom camera dock active state
    document.querySelectorAll('[data-camera]').forEach((btn) => {
      const key = btn.dataset.camera;
      btn.classList.toggle('active', (!assetId && key === 'overview') || key === assetId);
    });

    this.renderInspector(assetId);
  }

  renderInspector(assetId) {
    const titleEl = document.getElementById('inspector-header-title');
    const resetBtn = document.getElementById('btn-reset-selection');
    const bodyEl = document.getElementById('inspector-body');

    if (!assetId) {
      titleEl.textContent = '数字孪生对象检视';
      resetBtn.classList.add('hidden');

      const quickButtons = Object.values(this.telemetry.assets)
        .map(
          (a) => `
          <button class="asset-quick-btn" data-quick-asset="${a.id}">
            <span><span class="code">${a.code}</span>${a.name}</span>
            <span class="dot ${a.status === 'warning' ? 'amber' : 'emerald'}"></span>
          </button>`
        )
        .join('');

      bodyEl.innerHTML = `
        <p class="inspector-hint">点击三维园区中的任意建筑、储能设施或风机矩阵，即可进入单点数字孪生检视并下发远程控制指令。</p>
        <div class="asset-quick-grid">${quickButtons}</div>
      `;

      bodyEl.querySelectorAll('[data-quick-asset]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const id = btn.dataset.quickAsset;
          const a = this.telemetry.assets[id];
          this.callbacks.onSelectAsset?.(id, {
            action: 'select_asset',
            id: `quick-${id}`,
            target: id,
            value: id,
            label: a ? `${a.code} ${a.name}` : id,
            extra: { source: 'right_quick_btn' }
          });
        });
      });
      return;
    }

    const asset = this.telemetry.assets[assetId];
    if (!asset) return;

    titleEl.textContent = `${asset.code} · 孪生详情`;
    resetBtn.classList.remove('hidden');

    const metricItems = this._formatAssetMetrics(asset);
    const controlsHtml = asset.controls
      .map(
        (ctrl) => `
        <button class="twin-action-btn ${ctrl.active ? 'active' : ''}" data-ctrl="${ctrl.id}">
          ${ctrl.active ? '● ' : '○ '}${ctrl.label}
        </button>`
      )
      .join('');

    bodyEl.innerHTML = `
      <div class="asset-detail-head">
        <div class="asset-detail-title">${asset.name}</div>
        <span class="asset-badge ${asset.status}">${asset.status === 'warning' ? '高温预警' : '运行正常'}</span>
      </div>
      <div class="asset-desc">${asset.description}</div>
      <div class="asset-metrics-grid">
        ${metricItems
          .map(
            (m) => `
          <div class="asset-metric-box">
            <span>${m.label}</span>
            <strong>${m.value}</strong>
          </div>`
          )
          .join('')}
      </div>
      <div class="twin-controls-title">双向孪生联动控制 (实时响应三维模型)</div>
      <div class="twin-controls-row">${controlsHtml}</div>
    `;

    bodyEl.querySelectorAll('[data-ctrl]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const ctrlId = btn.dataset.ctrl;
        const ctrlDef = asset.controls.find((c) => c.id === ctrlId);
        this.callbacks.onToggleTwinControl?.(ctrlId, ctrlDef?.toast, {
          assetId: asset.id,
          label: ctrlDef?.label || ctrlId
        });
      });
    });
  }

  _formatAssetMetrics(asset) {
    const m = asset.metrics;
    if (asset.id === 'A1') {
      return [
        { label: '实时算力负荷', value: `${m.power} MW` },
        { label: '机房 PUE', value: `${m.pue}` },
        { label: '液冷回水温度', value: `${m.temp} °C` },
        { label: 'GPU 集群负载', value: `${m.utilization}%` }
      ];
    }
    if (asset.id === 'B1') {
      return [
        { label: '车间瞬时功率', value: `${m.power} MW` },
        { label: '设备综合 OEE', value: `${m.oee}%` },
        { label: '产线环境温度', value: `${m.temp} °C` },
        { label: '机械臂稼动率', value: `${m.utilization}%` }
      ];
    }
    if (asset.id === 'B2') {
      return [
        { label: '立库运行功率', value: `${m.power} MW` },
        { label: '货位占用率', value: `${m.slots}%` },
        { label: '恒温库温度', value: `${m.temp} °C` },
        { label: '吞吐效率', value: `${m.utilization}%` }
      ];
    }
    if (asset.id === 'C1') {
      return [
        { label: m.power < 0 ? '实时放电功率' : '实时充电功率', value: `${Math.abs(m.power)} MW` },
        { label: '集群 SOC 电量', value: `${m.soc}%` },
        { label: '电芯平均温度', value: `${m.temp} °C` },
        { label: 'PCS 转换效率', value: `98.2%` }
      ];
    }
    if (asset.id === 'C2') {
      return [
        { label: '水泵风机功率', value: `${m.power} MW` },
        { label: '循环水流量', value: `${m.flow} m³/h` },
        { label: '出水监测温度', value: `${m.temp} °C` },
        { label: '换热负荷率', value: `${m.utilization}%` }
      ];
    }
    return [
      { label: '实时绿电出力', value: `${m.power} MW` },
      { label: '实时轮毂风速', value: `${m.wind} m/s` },
      { label: '组件工作温度', value: `${m.temp} °C` },
      { label: '等效满发率', value: `${m.utilization}%` }
    ];
  }

  renderAlerts() {
    const listEl = document.getElementById('alerts-list');
    const countEl = document.getElementById('alert-count');
    const pending = this.telemetry.alerts.filter((a) => !a.resolved).length;
    countEl.textContent = pending > 0 ? `${pending} 待处理` : '全部已处置';

    listEl.innerHTML = this.telemetry.alerts
      .map(
        (a) => `
      <div class="alert-item ${a.resolved ? 'resolved' : ''}" data-alert-asset="${a.assetId}" data-alert-id="${a.id}">
        <div class="alert-top">
          <span class="alert-level">${a.resolved ? '✓ 已处置' : '▲ ' + a.level}</span>
          <span class="alert-time">${a.time}</span>
        </div>
        <div class="alert-msg">${a.message}</div>
        <div class="alert-actions">
          <span class="alert-target">定位对象: ${a.assetId}</span>
          ${
            a.resolved
              ? ''
              : `<button class="alert-resolve-btn" data-resolve="${a.id}">一键联动处置</button>`
          }
        </div>
      </div>`
      )
      .join('');

    listEl.querySelectorAll('.alert-item').forEach((item) => {
      item.addEventListener('click', (e) => {
        if (e.target.closest('[data-resolve]')) return;
        const assetId = item.dataset.alertAsset;
        const alertId = item.dataset.alertId;
        this.callbacks.onSelectAsset?.(assetId, {
          action: 'focus_alert',
          id: `alert-${alertId}`,
          target: assetId,
          value: alertId,
          label: `预警定位: ${assetId}`,
          extra: { alertId, source: 'right_alert_item' }
        });
      });
    });

    listEl.querySelectorAll('[data-resolve]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const alertId = btn.dataset.resolve;
        const alertObj = this.telemetry.alerts.find((a) => a.id === alertId);
        this.callbacks.onResolveAlert?.(alertId, {
          assetId: alertObj?.assetId || '',
          label: '一键联动处置'
        });
      });
    });
  }

  updateTelemetry(snapshot) {
    // Header env
    document.getElementById('env-wind').textContent = `${snapshot.windSpeed} m/s`;
    document.getElementById('env-solar').textContent = `${snapshot.solarIrradiance} W/m²`;

    // Left KPIs
    document.getElementById('kpi-load').textContent = snapshot.totalLoad.toFixed(2);
    document.getElementById('kpi-green').textContent = snapshot.greenRatio.toFixed(1);
    document.getElementById('kpi-oee').textContent = snapshot.oee.toFixed(1);
    document.getElementById('kpi-carbon').textContent = snapshot.carbonSaved.toFixed(1);

    // Health Ring
    const score = snapshot.healthScore;
    document.getElementById('health-score').textContent = score.toFixed(1);
    const circumference = 2 * Math.PI * 38;
    const offset = circumference * (1 - score / 100);
    document.getElementById('health-ring').style.strokeDashoffset = offset.toFixed(1);

    // Zone Load Bars
    const zones = [
      { id: 'B1', name: 'B1 制造车间', val: this.telemetry.assets.B1.metrics.power, max: 7, cls: '' },
      { id: 'A1', name: 'A1 智算中心', val: this.telemetry.assets.A1.metrics.power, max: 7, cls: '' },
      { id: 'C2', name: 'C2 冷却中心', val: this.telemetry.assets.C2.metrics.power, max: 4, cls: this.telemetry.assets.C2.status === 'warning' ? 'amber' : '' },
      { id: 'D1', name: 'D1 绿电出力', val: this.telemetry.assets.D1.metrics.power, max: 14, cls: 'emerald' }
    ];
    const zoneBarsEl = document.getElementById('zone-bars');
    zoneBarsEl.innerHTML = zones
      .map((z) => {
        const pct = Math.min(100, Math.round((z.val / z.max) * 100));
        return `
        <div class="zone-bar-item" data-zone="${z.id}">
          <div class="zone-bar-head">
            <span>${z.name}</span>
            <strong>${z.val} MW</strong>
          </div>
          <div class="progress-track">
            <div class="progress-fill ${z.cls}" style="width: ${pct}%"></div>
          </div>
        </div>`;
      })
      .join('');

    zoneBarsEl.querySelectorAll('[data-zone]').forEach((item) => {
      item.addEventListener('click', () => {
        const zoneId = item.dataset.zone;
        const zoneLabel = item.querySelector('.zone-bar-head span')?.textContent?.trim() || zoneId;
        this.callbacks.onSelectAsset?.(zoneId, {
          action: 'select_asset',
          id: `zone-${zoneId}`,
          target: zoneId,
          value: zoneId,
          label: zoneLabel,
          extra: { source: 'left_zone_bar' }
        });
      });
    });

    // BESS & AGV
    document.getElementById('bess-soc-text').textContent = `${snapshot.bessSoc.toFixed(1)}%`;
    document.getElementById('bess-soc-bar').style.width = `${snapshot.bessSoc}%`;
    const bessTag = document.getElementById('bess-mode-tag');
    bessTag.textContent = snapshot.bessCharging ? '谷电蓄能' : '削峰放电';
    document.getElementById('agv-throughput').textContent = `${snapshot.throughput.toLocaleString()} 箱`;

    // Refresh inspector if an asset is open
    if (this.selectedAssetId) {
      this.renderInspector(this.selectedAssetId);
    }

    // Redraw Power Chart
    this._drawPowerChart();
  }

  _drawPowerChart() {
    const canvas = this.chartCanvas;
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    const w = Math.max(240, rect.width);
    const h = Math.max(120, rect.height);

    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
    }

    const ctx = this.chartCtx;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);

    const pad = { top: 12, right: 10, bottom: 20, left: 32 };
    const plotW = w - pad.left - pad.right;
    const plotH = h - pad.top - pad.bottom;

    const data = this.telemetry.history;
    const maxVal = 20;
    const minVal = 4;

    // Horizontal gridlines & Y axis labels
    ctx.font = '10px "JetBrains Mono", monospace';
    ctx.fillStyle = '#6f8bad';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.07)';
    ctx.lineWidth = 1;

    for (let i = 0; i <= 4; i++) {
      const y = pad.top + (plotH * i) / 4;
      const val = (maxVal - ((maxVal - minVal) * i) / 4).toFixed(0);
      ctx.beginPath();
      ctx.moveTo(pad.left, y);
      ctx.lineTo(w - pad.right, y);
      ctx.stroke();
      ctx.fillText(`${val}`, 4, y + 3);
    }

    const xAt = (i) => pad.left + (i / (data.length - 1)) * plotW;
    const yAt = (v) => pad.top + plotH * (1 - (Math.max(minVal, Math.min(maxVal, v)) - minVal) / (maxVal - minVal));

    const drawSeries = (key, strokeColor, fillTop, fillBottom) => {
      ctx.beginPath();
      data.forEach((pt, i) => {
        const x = xAt(i);
        const y = yAt(pt[key]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });

      // Area gradient
      ctx.lineTo(xAt(data.length - 1), pad.top + plotH);
      ctx.lineTo(xAt(0), pad.top + plotH);
      ctx.closePath();
      const grad = ctx.createLinearGradient(0, pad.top, 0, pad.top + plotH);
      grad.addColorStop(0, fillTop);
      grad.addColorStop(1, fillBottom);
      ctx.fillStyle = grad;
      ctx.fill();

      // Line stroke
      ctx.beginPath();
      data.forEach((pt, i) => {
        const x = xAt(i);
        const y = yAt(pt[key]);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      });
      ctx.strokeStyle = strokeColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      // Glowing end dot
      const lastX = xAt(data.length - 1);
      const lastY = yAt(data[data.length - 1][key]);
      ctx.beginPath();
      ctx.arc(lastX, lastY, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = strokeColor;
      ctx.fill();
    };

    drawSeries('load', '#00f0ff', 'rgba(0, 240, 255, 0.25)', 'rgba(0, 240, 255, 0.0)');
    drawSeries('green', '#10f5a0', 'rgba(16, 245, 160, 0.22)', 'rgba(16, 245, 160, 0.0)');

    // X-axis sparse timestamps
    ctx.fillStyle = '#6f8bad';
    [0, Math.floor(data.length / 2), data.length - 1].forEach((idx) => {
      const label = data[idx]?.label || '';
      const x = xAt(idx);
      ctx.fillText(label, Math.min(w - 36, Math.max(pad.left, x - 14)), h - 4);
    });
  }
}
