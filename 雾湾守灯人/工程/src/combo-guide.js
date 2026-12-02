// Used on the cover and in the paused battle, so the same recipes are always at hand.
const recipes = [
  {
    name: '水雷连锁',
    sequence: [['X','水涌'],['C','引雷']],
    action: '先浸湿聚在一起的雾灵，再向其中一只引雷。闪电会跳向附近同样浸湿的雾灵。',
  },
  {
    name: '凝霜冰牢',
    sequence: [['X','水涌'],['2','霜流']],
    action: '浸湿一只雾灵，换霜流持续对准它施法，可将它冻在原地约两秒。',
  },
  {
    name: '碎冰风暴',
    sequence: [['','冰牢'],['3','风息']],
    action: '趁目标仍被冰牢困住，对准它用风息蓄力后松手。冰牢碎裂，冰片溅射周围的雾灵。',
  },
  {
    name: '蒸汽冲击',
    sequence: [['X','水涌'],['1','焰火']],
    action: '浸湿雾灵后，对准它施放焰火。松手射出的火球命中时，蒸汽会推退周围的敌人。',
  },
];

export function createComboGuide() {
  const details = document.createElement('details');
  details.className = 'combo-guide';
  const summary = document.createElement('summary');
  summary.textContent = '夜战元素连招';
  const note = document.createElement('p');
  note.textContent = '在守灯夜战对雾灵施法。用下列按键或屏幕纹章换法。';
  const list = document.createElement('dl');
  for (const recipe of recipes) {
    const name = document.createElement('dt');
    const label = document.createElement('strong');
    label.textContent = recipe.name;
    const sequence = document.createElement('span');
    sequence.className = 'combo-sequence';
    for (const [index,[shortcut,spell]] of recipe.sequence.entries()) {
      if (index)sequence.append(' → ');
      if (shortcut) {
        const key = document.createElement('kbd');
        key.textContent = shortcut;
        sequence.append(key);
      }
      sequence.append(spell);
    }
    name.append(label,sequence);
    const action = document.createElement('dd');
    action.textContent = recipe.action;
    list.append(name,action);
  }
  details.append(summary,note,list);
  return details;
}
