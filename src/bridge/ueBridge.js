/**
 * UE5 WebBrowser <-> Web 统一通信桥接模块
 * 同时兼容虚幻引擎 5.4 三种常见读取方式（无需额外插件即可使用前两种）：
 * 1. OnConsoleMessage（最推荐，纯蓝图可用）：输出 `UE_MSG:{JSON}`
 * 2. OnUrlChanged（纯蓝图可用）：更新 hash `#ue_msg=action|target|value|seq`
 * 3. BindUObject / WebUI 插件（C++ 或插件）：自动调用 `window.ue.interface.broadcast` / `window.ue.bridge.onMessage`
 */

class UEBridge {
  constructor() {
    this.seq = 0;
    this.lastMessage = null;
    this.history = [];
    this.panel = this._detectPanel();
    this.handlers = {};
  }

  _detectPanel() {
    try {
      const part = new URLSearchParams(window.location.search).get('part');
      return part || 'full';
    } catch {
      return 'full';
    }
  }

  /**
   * 发送按钮/交互事件给 UE5 WebBrowser
   * @param {Object} eventData
   * @param {string} eventData.action   事件类型，如 camera / select_asset / toggle_layer / change_theme / twin_control / resolve_alert / focus_alert / toggle_hud / toggle_ue_transparent
   * @param {string} eventData.id       按钮唯一标识
   * @param {string} [eventData.target] 目标对象（如 A1、B1、labels、night）
   * @param {*}      [eventData.value]  当前值或开关状态（如 true/false、A1、day）
   * @param {string} [eventData.label]  按钮显示名称（中文）
   * @param {Object} [eventData.extra]  附加字段
   */
  send(eventData) {
    this.seq += 1;
    const payload = {
      action: eventData.action || 'unknown',
      id: eventData.id || '',
      target: eventData.target !== undefined ? eventData.target : '',
      value: eventData.value !== undefined ? eventData.value : '',
      label: eventData.label || '',
      panel: this.panel,
      seq: this.seq,
      timestamp: Date.now(),
      ...(eventData.extra || {})
    };

    const jsonStr = JSON.stringify(payload);
    this.lastMessage = payload;
    this.history.push(payload);
    if (this.history.length > 50) this.history.shift();

    // 通道 1：UE5 WebBrowser -> OnConsoleMessage（纯蓝图推荐）
    try {
      console.log(`UE_MSG:${jsonStr}`);
    } catch {
      // ignore
    }

    // 通道 2：UE5 BindUObject / WebUI 插件（window.ue）
    try {
      const ue = window.ue;
      if (ue) {
        if (ue.interface && typeof ue.interface.broadcast === 'function') {
          ue.interface.broadcast(payload.action, jsonStr);
        } else if (ue.bridge && typeof ue.bridge.onMessage === 'function') {
          ue.bridge.onMessage(jsonStr);
        } else if (typeof ue.onWebMessage === 'function') {
          ue.onWebMessage(jsonStr);
        }
      }
    } catch {
      // ignore
    }

    // 通道 3：UE5 WebBrowser -> OnUrlChanged（通过 Hash 变化触发，不刷新页面）
    try {
      const valStr = typeof payload.value === 'object' ? JSON.stringify(payload.value) : String(payload.value);
      const compact = [payload.action, payload.target, valStr, payload.id, String(payload.seq)]
        .map((s) => encodeURIComponent(String(s || '')))
        .join('|');
      window.location.hash = `ue_msg=${compact}`;
    } catch {
      // ignore
    }

    return payload;
  }

  /**
   * 注册供 UE5 通过 ExecuteJavascript 反向调用网页的处理器
   */
  registerIncomingHandlers(handlers = {}) {
    this.handlers = { ...this.handlers, ...handlers };

    window.AetherTwinUE = {
      // UE 调用网页：选中某个建筑并在右侧面板展示详情
      selectAsset: (assetId) => {
        this.handlers.selectAsset?.(assetId || null);
      },
      // UE 调用网页：切换光照主题按钮高亮（night / dusk / day）
      setTheme: (themeKey) => {
        this.handlers.setTheme?.(themeKey);
      },
      // UE 调用网页：切换双向控制状态
      toggleControl: (controlId) => {
        this.handlers.toggleControl?.(controlId);
      },
      // UE 调用网页：处理指定预警
      resolveAlert: (alertId) => {
        this.handlers.resolveAlert?.(alertId);
      },
      // UE 查询最近一次按钮消息（返回 JSON 字符串）
      getLastMessage: () => JSON.stringify(this.lastMessage || {}),
      // UE 查询历史消息记录
      getHistory: () => JSON.stringify(this.history),
      // 手动测试向 UE 发送一条消息
      emitTest: (msg = 'hello_ue') =>
        this.send({
          action: 'test',
          id: 'manual-test',
          target: 'ue',
          value: msg,
          label: '通信测试'
        })
    };
  }
}

export const ueBridge = new UEBridge();
