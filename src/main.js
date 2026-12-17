import { TelemetryEngine } from './data/telemetry.js';
import { DigitalTwinScene } from './scene/DigitalTwinScene.js';
import { Fallback2DScene } from './scene/Fallback2DScene.js';
import { DashboardUI } from './ui/DashboardUI.js';
import { ueBridge } from './bridge/ueBridge.js';

function isWebGLAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return !!(
      window.WebGLRenderingContext &&
      (canvas.getContext('webgl2') || canvas.getContext('webgl') || canvas.getContext('experimental-webgl'))
    );
  } catch {
    return false;
  }
}

function setLoadingProgress(pct, text) {
  const bar = document.getElementById('loading-bar-fill');
  const label = document.getElementById('loading-percent');
  const status = document.getElementById('loading-status');
  if (bar) bar.style.width = `${pct}%`;
  if (label) label.textContent = `${pct}%`;
  if (status && text) status.textContent = text;
}

function hideLoadingScreen() {
  const el = document.getElementById('loading-screen');
  if (el) el.classList.add('fade-out');
}

function setUETransparentMode(enabled) {
  document.documentElement.classList.toggle('ue-transparent', enabled);
  document.body.classList.toggle('ue-transparent', enabled);
  const btn = document.getElementById('btn-toggle-ue');
  if (btn) btn.classList.toggle('active', enabled);
}

function boot() {
  try {
    const params = new URLSearchParams(window.location.search);
    const part = params.get('part'); // header | left | right | dock
    const initialUE = params.get('ue') === '1' || params.get('transparent') === '1' || !!part;
    if (initialUE) {
      setUETransparentMode(true);
    }
    if (part && ['header', 'left', 'right', 'dock'].includes(part)) {
      document.body.classList.add('part-mode', `part-${part}`);
    }

    setLoadingProgress(25, '正在加载园区数字孪生资产拓扑与遥测引擎...');
    const telemetry = new TelemetryEngine();

    let ui = null;
    let twinScene = null;
    let using2DFallback = false;

    const sceneCallbacks = {
      onSelectAsset: (assetId) => {
        ui?.setSelectedAsset(assetId);
      },
      onFrameLabels: (projected) => {
        ui?.updateProjectedLabels(projected);
      },
      onFps: (fps) => {
        ui?.updateFps(fps);
      },
      onPatrolStopped: () => {
        ui?.setPatrolButtonState(false);
      }
    };

    setLoadingProgress(60, '正在构建三维工业园区、微电网与动态粒子系统...');
    const container = document.getElementById('canvas-container');

    if (initialUE) {
      // In UE transparent / split-panel mode, skip heavy WebGL/2D center rendering for instant load
      twinScene = {
        selectAsset: () => {},
        setLayer: () => {},
        setTheme: () => {},
        syncControls: () => {},
        start: () => {}
      };
      hideLoadingScreen();
    } else if (isWebGLAvailable()) {
      try {
        twinScene = new DigitalTwinScene(container, telemetry.assets, sceneCallbacks);
      } catch (webglErr) {
        console.warn('WebGL renderer init failed, falling back to 2D holographic view:', webglErr);
        container.innerHTML = '';
        twinScene = new Fallback2DScene(container, telemetry.assets, sceneCallbacks);
        using2DFallback = true;
      }
    } else {
      twinScene = new Fallback2DScene(container, telemetry.assets, sceneCallbacks);
      using2DFallback = true;
    }

    // Cross-widget sync for UE5 split WebBrowser panels (?part=left/right/dock)
    const syncChannel = typeof BroadcastChannel !== 'undefined' ? new BroadcastChannel('aethertwin-sync') : null;
    if (syncChannel) {
      syncChannel.onmessage = (ev) => {
        const msg = ev.data;
        if (!msg) return;
        if (msg.type === 'selectAsset') {
          ui?.setSelectedAsset(msg.assetId);
        } else if (msg.type === 'toggleControl') {
          telemetry.toggleControl(msg.controlId);
          ui?.renderAlerts();
          ui?.updateTelemetry(telemetry.step());
        } else if (msg.type === 'resolveAlert') {
          telemetry.resolveAlert(msg.alertId);
          ui?.renderAlerts();
          ui?.updateTelemetry(telemetry.step());
        }
      };
    }

    setLoadingProgress(88, '正在连接实时数据大屏与双向控制总线...');
    ui = new DashboardUI(telemetry, {
      onSelectAsset: (assetId, meta = {}) => {
        twinScene.selectAsset(assetId);
        // Update local UI immediately (important in UE split-panel mode where twinScene is stubbed)
        ui.setSelectedAsset(assetId);
        syncChannel?.postMessage({ type: 'selectAsset', assetId });
        ueBridge.send({
          action: meta.action || 'select_asset',
          id: meta.id || (assetId ? `asset-${assetId}` : 'camera-overview'),
          target: meta.target !== undefined ? meta.target : (assetId || 'overview'),
          value: meta.value !== undefined ? meta.value : (assetId || 'overview'),
          label: meta.label || (assetId || '全景总览'),
          extra: meta.extra || {}
        });
      },
      onToggleLayer: (layerName, enabled, meta = {}) => {
        twinScene.setLayer(layerName, enabled);
        ueBridge.send({
          action: 'toggle_layer',
          id: meta.id || `toggle-${layerName}`,
          target: layerName,
          value: enabled,
          label: meta.label || layerName
        });
      },
      onChangeTheme: (themeKey, meta = {}) => {
        twinScene.setTheme(themeKey);
        ueBridge.send({
          action: 'change_theme',
          id: meta.id || `theme-${themeKey}`,
          target: themeKey,
          value: themeKey,
          label: meta.label || themeKey
        });
      },
      onToggleHud: (collapsed) => {
        ueBridge.send({
          action: 'toggle_hud',
          id: 'btn-toggle-hud',
          target: 'hud',
          value: collapsed,
          label: collapsed ? '收起数据面板' : '展开数据面板'
        });
      },
      onToggleTwinControl: (controlId, toastMsg, meta = {}) => {
        const nextState = telemetry.toggleControl(controlId);
        twinScene.syncControls(telemetry.controls);
        ui.renderAlerts();
        const snapshot = telemetry.step();
        ui.updateTelemetry(snapshot);
        syncChannel?.postMessage({ type: 'toggleControl', controlId });
        ueBridge.send({
          action: 'twin_control',
          id: `ctrl-${controlId}`,
          target: meta.assetId || '',
          value: nextState,
          label: meta.label || controlId,
          extra: { controlId }
        });
        if (toastMsg) ui.showToast(toastMsg);
      },
      onResolveAlert: (alertId, meta = {}) => {
        telemetry.resolveAlert(alertId);
        twinScene.syncControls(telemetry.controls);
        ui.renderAlerts();
        const snapshot = telemetry.step();
        ui.updateTelemetry(snapshot);
        syncChannel?.postMessage({ type: 'resolveAlert', alertId });
        ueBridge.send({
          action: 'resolve_alert',
          id: `resolve-${alertId}`,
          target: meta.assetId || '',
          value: true,
          label: meta.label || '一键联动处置',
          extra: { alertId }
        });
        ui.showToast('预警已联动处置，现场设备已自动响应');
      }
    });

    // Register UE -> Web reverse handlers (callable from UE via WebBrowser::ExecuteJavascript)
    ueBridge.registerIncomingHandlers({
      selectAsset: (assetId) => {
        twinScene.selectAsset(assetId);
        ui.setSelectedAsset(assetId);
        syncChannel?.postMessage({ type: 'selectAsset', assetId });
      },
      setTheme: (themeKey) => {
        document.querySelectorAll('[data-theme]').forEach((b) => {
          b.classList.toggle('active', b.dataset.theme === themeKey);
        });
        twinScene.setTheme(themeKey);
      },
      toggleControl: (controlId) => {
        telemetry.toggleControl(controlId);
        twinScene.syncControls(telemetry.controls);
        ui.renderAlerts();
        ui.updateTelemetry(telemetry.step());
        syncChannel?.postMessage({ type: 'toggleControl', controlId });
      },
      resolveAlert: (alertId) => {
        telemetry.resolveAlert(alertId);
        twinScene.syncControls(telemetry.controls);
        ui.renderAlerts();
        ui.updateTelemetry(telemetry.step());
        syncChannel?.postMessage({ type: 'resolveAlert', alertId });
      }
    });

    // UE Transparent Overlay Toggle Button
    const ueBtn = document.getElementById('btn-toggle-ue');
    if (ueBtn) {
      ueBtn.addEventListener('click', () => {
        const next = !document.body.classList.contains('ue-transparent');
        setUETransparentMode(next);
        ueBridge.send({
          action: 'toggle_ue_transparent',
          id: 'btn-toggle-ue',
          target: 'ue_transparent',
          value: next,
          label: next ? '开启UE透明穿透' : '关闭UE透明穿透'
        });
        ui.showToast(next ? '已开启 UE 透明穿透模式（请确保 UMG WebBrowser 勾选 Supports Transparency）' : '已退出透明穿透模式');
      });
    }

    // Initial sync & render
    twinScene.syncControls(telemetry.controls);
    ui.updateTelemetry(telemetry.step());
    twinScene.start();

    // Live telemetry tick every 2 seconds
    setInterval(() => {
      const snapshot = telemetry.step();
      ui.updateTelemetry(snapshot);
    }, 2000);

    setLoadingProgress(100, using2DFallback ? '兼容全息视图引擎就绪（WebGL 已自动降级）' : '数字孪生引擎就绪');
    setTimeout(() => {
      hideLoadingScreen();
      if (using2DFallback && !initialUE) {
        ui.showToast('当前内置浏览器未启用 WebGL，已自动切换全息 2D 兼容视图（点击右上角可开启 UE 透明穿透）');
      }
    }, 320);
  } catch (err) {
    console.error('AetherTwin boot error:', err);
    setLoadingProgress(100, `初始化异常: ${err?.message || err}`);
    setTimeout(hideLoadingScreen, 1200);
  }
}

boot();
