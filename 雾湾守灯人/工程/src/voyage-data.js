export const STATIONS = [
  {name:'灰烬渡口', x:2, z:26, spell:1, key:'frost', title:'扑灭渡口余火', instruction:'用霜流或水涌浇灭灯座旁的火。', cue:'对准红炭，持续引水或降霜', colour:'#a9e8fd', seconds:1.1},
  {name:'藤桥灯台', x:7.5, z:14.8, spell:3, key:'growth', title:'让断藤托起灯芯', instruction:'用新芽催生藤蔓，接起折断的灯架。', cue:'对准枯藤，持续施放新芽', colour:'#bdd885', seconds:1.4},
  {name:'听风石岬', x:18, z:12.4, spell:2, key:'wind', title:'校准岬口风铃', instruction:'用风息蓄力，刻度进入金色区域时松开。', cue:'对准风铃，蓄到金色区间后松开', colour:'#f6cc83'}
];
export const SLOT_NAMES = ['焰火','霜流','风息','新芽','爆裂','奇点','龙卷','回溯','斩切','水涌','引雷','岩阶'];
export const STORAGE = 'stormward-voyage-v1';
export function readStage() {
  try { const s = JSON.parse(localStorage.getItem(STORAGE)); return s?.v === 1 && Number.isInteger(s.stage) && s.stage >= 0 && s.stage <= 4 ? s.stage : 0; } catch { return 0; }
}
export function saveStage(stage) { try { localStorage.setItem(STORAGE, JSON.stringify({v:1,stage})); } catch {} }
