import { TelemetryEngine } from './data/telemetry.js';
import { DigitalTwinScene } from './scene/DigitalTwinScene.js';
import { DashboardUI } from './ui/DashboardUI.js';

function isWebGLAvailable() {
  try {
    const canvas = document.createElement('canvas');
    return !!(window.WebGLRenderingContext && (canvas.getContext('webgl2') || canvas.getContext('webgl')));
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

function boot() {
  if (!isWebGLAvailable()) {
    document.getElementById('loading-screen')?.classList.add('hidden');
    document.getElementById('webgl-fallback')?.classList.remove('hidden');
    return;
  }

  setLoadingProgress(25, '正在加载园区数字孪生资产拓扑与遥测引擎...');
  const telemetry = new TelemetryEngine();

  let ui = null;
  let twinScene = null;

  setLoadingProgress(60, '正在构建三维工业园区、微电网与动态粒子系统...');
  const container = document.getElementById('canvas-container');
  twinScene = new DigitalTwinScene(container, telemetry.assets, {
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
  });

  setLoadingProgress(88, '正在连接实时数据大屏与双向控制总线...');
  ui = new DashboardUI(telemetry, {
    onSelectAsset: (assetId) => {
      twinScene.selectAsset(assetId);
    },
    onToggleLayer: (layerName, enabled) => {
      twinScene.setLayer(layerName, enabled);
    },
    onChangeTheme: (themeKey) => {
      twinScene.setTheme(themeKey);
    },
    onToggleTwinControl: (controlId, toastMsg) => {
      telemetry.toggleControl(controlId);
      twinScene.syncControls(telemetry.controls);
      ui.renderAlerts();
      const snapshot = telemetry.step();
      ui.updateTelemetry(snapshot);
      if (toastMsg) ui.showToast(toastMsg);
    },
    onResolveAlert: (alertId) => {
      telemetry.resolveAlert(alertId);
      twinScene.syncControls(telemetry.controls);
      ui.renderAlerts();
      const snapshot = telemetry.step();
      ui.updateTelemetry(snapshot);
      ui.showToast('预警已联动处置，三维现场设备已自动响应');
    }
  });

  // Initial sync & render
  twinScene.syncControls(telemetry.controls);
  ui.updateTelemetry(telemetry.step());
  twinScene.start();

  // Live telemetry tick every 2 seconds
  setInterval(() => {
    const snapshot = telemetry.step();
    ui.updateTelemetry(snapshot);
  }, 2000);

  setLoadingProgress(100, '数字孪生引擎就绪');
  setTimeout(() => {
    document.getElementById('loading-screen')?.classList.add('fade-out');
  }, 380);
}

boot();
