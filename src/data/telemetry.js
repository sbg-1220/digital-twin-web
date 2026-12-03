export const INITIAL_ASSETS = {
  A1: {
    id: 'A1',
    code: 'A1',
    name: '核心智算中心',
    enName: 'AI Computing & Control HQ',
    category: '算力与中控枢纽',
    status: 'normal',
    description: '园区中央数字孪生大脑与液冷智算集群，承载 2,400 PFLOPS 实时边缘推理与微电网 AI 调度。',
    position: [0, 0, -2],
    labelOffset: [0, 19.5, 0],
    cameraPos: [20, 18, 22],
    cameraTarget: [0, 7, -2],
    metrics: {
      power: 4.65,       // MW
      pue: 1.14,
      temp: 24.2,        // °C
      utilization: 86.4  // %
    },
    controls: [
      { id: 'ai_eco', label: 'AI 节能调度', active: true, toast: 'A1 智算中心已切换 AI 动态节能调度策略' },
      { id: 'radar_boost', label: '全域扫描增强', active: false, toast: 'A1 顶层数字雷达高频扫描已切换' }
    ]
  },
  B1: {
    id: 'B1',
    code: 'B1',
    name: '精密制造车间',
    enName: 'Smart Manufacturing Plant',
    category: '全自动黑灯产线',
    status: 'normal',
    description: '12 条工业机器人协同装配产线，集成视觉质检与数字孪生预测性维护系统。',
    position: [-22, 0, -10],
    labelOffset: [0, 10.5, 0],
    cameraPos: [-38, 17, 14],
    cameraTarget: [-22, 4, -10],
    metrics: {
      power: 5.42,
      oee: 94.2,
      temp: 27.6,
      utilization: 91.8
    },
    controls: [
      { id: 'line_overdrive', label: '产线高速模式', active: false, toast: 'B1 制造车间产线节拍已调整' },
      { id: 'agv_boost', label: 'AGV 加速配送', active: false, toast: 'B1-B2 无人搬运车调度速度已更新' }
    ]
  },
  B2: {
    id: 'B2',
    code: 'B2',
    name: '自动化立体仓储',
    enName: 'Automated Logistics Hub',
    category: '无人智能物流',
    status: 'normal',
    description: '24 米高密度堆垛机立库与 4 台激光 SLAM 无人搬运车（AGV）无缝衔接制造车间物料流转。',
    position: [-21, 0, 14],
    labelOffset: [0, 10.5, 0],
    cameraPos: [-38, 15, 34],
    cameraTarget: [-21, 4, 14],
    metrics: {
      power: 1.84,
      slots: 84.5,
      temp: 21.8,
      utilization: 78.2
    },
    controls: [
      { id: 'agv_boost', label: 'AGV 加速配送', active: false, toast: 'B2 仓储 AGV 编队运行速度已切换' }
    ]
  },
  C1: {
    id: 'C1',
    code: 'C1',
    name: '智慧储能电站',
    enName: 'BESS Energy Storage Station',
    category: '微电网储能集群',
    status: 'normal',
    description: '6 组磷酸铁锂液冷储能集装箱与智能升压站，总容量 24 MWh，实现峰谷套利与毫秒级频率响应。',
    position: [22, 0, 12],
    labelOffset: [0, 8.5, 0],
    cameraPos: [40, 15, 32],
    cameraTarget: [22, 3, 12],
    metrics: {
      power: -2.40,      // negative = discharging to park
      soc: 82.4,
      temp: 29.1,
      utilization: 74.0
    },
    controls: [
      { id: 'bess_charge', label: '切换谷电蓄能', active: false, toast: 'C1 储能集群已切换充放电策略' }
    ]
  },
  C2: {
    id: 'C2',
    code: 'C2',
    name: '冷却微电网',
    enName: 'Cooling & Thermal Center',
    category: '热管理与余热回收',
    status: 'warning',
    description: '双塔闭式循环液冷系统，为智算中心与制造车间提供精准温控及余热梯级利用。',
    position: [21, 0, -14],
    labelOffset: [0, 13.5, 0],
    cameraPos: [40, 18, 6],
    cameraTarget: [21, 5, -14],
    metrics: {
      power: 1.96,
      flow: 485,
      temp: 42.8,
      utilization: 88.5
    },
    controls: [
      { id: 'cooling_boost', label: '启动强冷模式', active: false, toast: 'C2 冷却塔强制换热风扇已切换' }
    ]
  },
  D1: {
    id: 'D1',
    code: 'D1',
    name: '清洁能源矩阵',
    enName: 'Wind & Solar Generation Array',
    category: '分布式风光发电',
    status: 'normal',
    description: '3 台直驱永磁风电机组与 48 组双面跟踪光伏阵列，实时为园区输送零碳绿电。',
    position: [0, 0, -29],
    labelOffset: [0, 19.0, 0],
    cameraPos: [26, 20, -4],
    cameraTarget: [0, 9, -29],
    metrics: {
      power: 10.15,      // generation MW
      wind: 6.8,
      temp: 22.4,
      utilization: 79.6
    },
    controls: [
      { id: 'turbine_boost', label: '风机满发迎风', active: false, toast: 'D1 风电机组桨距角已切换' }
    ]
  }
};

export const OVERVIEW_CAMERA = {
  pos: [72, 54, 82],
  target: [-3, 2, -4]
};

export const INITIAL_ALERTS = [
  {
    id: 'alt-1',
    assetId: 'C2',
    level: '二级预警',
    time: '19:01:08',
    message: 'C2 冷却塔 #2 出水温度偏高 (42.8°C)，建议启动强冷模式平衡热负荷。',
    resolved: false
  },
  {
    id: 'alt-2',
    assetId: 'B1',
    level: '运行提示',
    time: '18:58:42',
    message: 'B1 制造车间 3 号装配线峰值功率波动，AGV 补料节拍自动同步中。',
    resolved: false
  }
];

function deepClone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

export class TelemetryEngine {
  constructor() {
    this.assets = deepClone(INITIAL_ASSETS);
    this.alerts = deepClone(INITIAL_ALERTS);
    this.controls = {
      ai_eco: true,
      radar_boost: false,
      line_overdrive: false,
      agv_boost: false,
      bess_charge: false,
      cooling_boost: false,
      turbine_boost: false
    };

    // Time-series history for power chart (28 samples)
    this.history = [];
    const now = Date.now();
    for (let i = 27; i >= 0; i--) {
      const t = new Date(now - i * 2000);
      const wave = Math.sin(i * 0.35);
      this.history.push({
        label: t.toTimeString().slice(3, 8),
        load: +(14.2 + wave * 1.1 + (Math.random() - 0.5) * 0.4).toFixed(2),
        green: +(9.8 + Math.cos(i * 0.28) * 1.0 + (Math.random() - 0.5) * 0.35).toFixed(2)
      });
    }

    this.throughput = 1284;
    this.carbonSaved = 38.6;
    this.windSpeed = 6.8;
    this.solarIrradiance = 742;
  }

  toggleControl(controlId) {
    this.controls[controlId] = !this.controls[controlId];

    // Sync across asset control definitions
    Object.values(this.assets).forEach((asset) => {
      asset.controls.forEach((ctrl) => {
        if (ctrl.id === controlId) {
          ctrl.active = this.controls[controlId];
        }
      });
    });

    // If cooling boost is enabled, auto-clear C2 overheating warning smoothly
    if (controlId === 'cooling_boost' && this.controls.cooling_boost) {
      this.assets.C2.status = 'normal';
      this.assets.C2.metrics.temp = 33.4;
      const c2Alert = this.alerts.find((a) => a.assetId === 'C2' && !a.resolved);
      if (c2Alert) c2Alert.resolved = true;
    }

    return this.controls[controlId];
  }

  resolveAlert(alertId) {
    const alert = this.alerts.find((a) => a.id === alertId);
    if (!alert) return;
    alert.resolved = true;
    if (alert.assetId === 'C2') {
      this.assets.C2.status = 'normal';
      this.controls.cooling_boost = true;
      this.assets.C2.controls[0].active = true;
      this.assets.C2.metrics.temp = 34.1;
    }
  }

  step() {
    const jitter = (scale) => (Math.random() - 0.5) * scale;

    // Environment
    this.windSpeed = Math.max(3.5, Math.min(13.5, +(this.windSpeed + jitter(0.35)).toFixed(1)));
    this.solarIrradiance = Math.max(480, Math.min(960, Math.round(this.solarIrradiance + jitter(18))));

    // Asset telemetry dynamics
    const ecoFactor = this.controls.ai_eco ? 0.92 : 1.06;
    this.assets.A1.metrics.power = +(4.7 * ecoFactor + jitter(0.18)).toFixed(2);
    this.assets.A1.metrics.pue = +(this.controls.ai_eco ? 1.13 + jitter(0.02) : 1.24 + jitter(0.02)).toFixed(2);
    this.assets.A1.metrics.temp = +(24.0 + (this.controls.ai_eco ? 0 : 2.1) + jitter(0.4)).toFixed(1);
    this.assets.A1.metrics.utilization = Math.min(99, Math.max(60, +(86 + jitter(2.2)).toFixed(1)));

    const lineFactor = this.controls.line_overdrive ? 1.18 : 1.0;
    this.assets.B1.metrics.power = +(5.35 * lineFactor + jitter(0.24)).toFixed(2);
    this.assets.B1.metrics.oee = Math.min(99.2, +(94.1 + (this.controls.line_overdrive ? 2.4 : 0) + jitter(0.6)).toFixed(1));
    this.assets.B1.metrics.temp = +(27.4 + (this.controls.line_overdrive ? 2.8 : 0) + jitter(0.5)).toFixed(1);
    this.assets.B1.metrics.utilization = Math.min(99, +(91.2 * lineFactor + jitter(1.8)).toFixed(1));

    this.assets.B2.metrics.power = +(1.82 + (this.controls.agv_boost ? 0.35 : 0) + jitter(0.1)).toFixed(2);
    this.assets.B2.metrics.utilization = +(78.4 + (this.controls.agv_boost ? 8.0 : 0) + jitter(1.5)).toFixed(1);

    // BESS Charge / Discharge
    const bessCharging = this.controls.bess_charge;
    this.assets.C1.metrics.power = +(bessCharging ? 2.6 + jitter(0.15) : -(2.35 + jitter(0.15))).toFixed(2);
    this.assets.C1.metrics.soc = Math.max(
      20,
      Math.min(98, +(this.assets.C1.metrics.soc + (bessCharging ? 0.14 : -0.09)).toFixed(1))
    );
    this.assets.C1.metrics.temp = +(28.8 + jitter(0.4)).toFixed(1);

    // Cooling Tower
    const targetC2Temp = this.controls.cooling_boost ? 32.8 : 42.6;
    this.assets.C2.metrics.temp = +(this.assets.C2.metrics.temp + (targetC2Temp - this.assets.C2.metrics.temp) * 0.18 + jitter(0.35)).toFixed(1);
    this.assets.C2.metrics.power = +(this.controls.cooling_boost ? 2.48 + jitter(0.12) : 1.92 + jitter(0.1)).toFixed(2);
    this.assets.C2.metrics.flow = Math.round(this.controls.cooling_boost ? 620 + jitter(16) : 485 + jitter(12));

    // Clean Energy Generation
    const turbineFactor = this.controls.turbine_boost ? 1.24 : 1.0;
    this.assets.D1.metrics.wind = this.windSpeed;
    this.assets.D1.metrics.power = +((5.4 + this.windSpeed * 0.45 + this.solarIrradiance * 0.0022) * turbineFactor + jitter(0.25)).toFixed(2);
    this.assets.D1.metrics.utilization = Math.min(98, +(78 * turbineFactor + jitter(2.5)).toFixed(1));

    // Aggregate KPIs
    const totalLoad = +(
      this.assets.A1.metrics.power +
      this.assets.B1.metrics.power +
      this.assets.B2.metrics.power +
      this.assets.C2.metrics.power +
      Math.max(0, this.assets.C1.metrics.power)
    ).toFixed(2);

    const greenGen = +(
      this.assets.D1.metrics.power +
      Math.max(0, -this.assets.C1.metrics.power)
    ).toFixed(2);

    const greenRatio = Math.min(100, +((greenGen / Math.max(totalLoad, 1)) * 100).toFixed(1));
    this.throughput += this.controls.agv_boost ? 3 : 1;
    this.carbonSaved = +(this.carbonSaved + 0.02).toFixed(1);

    const timeStr = new Date().toTimeString().slice(3, 8);
    this.history.push({ label: timeStr, load: totalLoad, green: greenGen });
    if (this.history.length > 28) this.history.shift();

    const activeWarnings = this.alerts.filter((a) => !a.resolved).length;
    const healthScore = +(98.5 - activeWarnings * 1.4 + jitter(0.2)).toFixed(1);

    return {
      totalLoad,
      greenGen,
      greenRatio,
      oee: this.assets.B1.metrics.oee,
      carbonSaved: this.carbonSaved,
      bessSoc: this.assets.C1.metrics.soc,
      bessCharging,
      throughput: this.throughput,
      windSpeed: this.windSpeed,
      solarIrradiance: this.solarIrradiance,
      healthScore,
      activeWarnings
    };
  }
}
