import {readLookSpeed} from './camera-comfort.js';

// The same control appears in the cover settings and in the pause journal.
export function appendLookSetting(container) {
  const label = document.createElement('label');
  label.className = 'look-setting';
  const caption = document.createElement('span');
  caption.textContent = '视角灵敏度';
  const value = document.createElement('output');
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.min = '.45';
  slider.max = '1.6';
  slider.step = '.05';
  slider.value = readLookSpeed();
  slider.setAttribute('aria-label', caption.textContent);
  function showSpeed() {
    value.value = Number(slider.value).toFixed(2) + '×';
    slider.setAttribute('aria-valuetext', value.value);
  }
  slider.addEventListener('input', () => {
    showSpeed();
    try { localStorage.setItem('mist-look-speed', slider.value); } catch {}
    window.dispatchEvent(new Event('mist-look-change'));
  });
  showSpeed();
  label.append(caption, value, slider);
  container.append(label);
}

export function appendFpsSetting(container) {
  const label = document.createElement('label');
  label.className = 'fps-setting';
  const caption = document.createElement('span');
  caption.textContent = '显示帧率';
  const checkbox = document.createElement('input');
  checkbox.type = 'checkbox';
  try { checkbox.checked = localStorage.getItem('mist-show-fps') === 'on'; } catch {}
  checkbox.addEventListener('change', () => {
    try { localStorage.setItem('mist-show-fps',checkbox.checked ? 'on' : 'off'); } catch {}
    window.dispatchEvent(new Event('mist-fps-change'));
  });
  label.append(caption,checkbox);
  container.append(label);
}
