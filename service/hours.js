import { icon } from './pixels.js';

const periods = ['凌晨', '上午', '下午', '晚上'];
const symbols = ['moon', 'sunrise', 'sun', 'star'];
const pad = (hour) => String(hour).padStart(2, '0');

export function periodOf(hour) {
  return periods[Math.floor(hour / 6)];
}

export function hourLabel(hour) {
  if (hour === 0) return '午夜 0 点';
  if (hour === 12) return '中午 12 点';
  return periodOf(hour) + ' ' + (hour % 12) + ' 点';
}

export function openHours(chart, panel, hours, peak, play) {
  const max = Math.max(1, ...hours);
  const plot = chart.querySelector('.hour-plot');
  const tip = chart.querySelector('.hour-tip');
  const range = panel.querySelector('.hour-range');
  const count = panel.querySelector('.hour-count');
  const highest = panel.querySelector('.hour-peak');
  let pinned = peak,
    current;
  chart.querySelector('.periods').innerHTML = periods
    .map((label, i) => '<span>' + icon(symbols[i]) + label + '</span>')
    .join('');

  function preview(hour) {
    if (current === hour) return;
    if (current !== undefined) plot.children[current].classList.remove('current');
    current = hour;
    plot.children[hour].classList.add('current');
    chart.style.setProperty('--anchor', ((hour + 0.5) / 24) * 100 + '%');
    tip.textContent = hourLabel(hour);
    range.textContent = pad(hour) + ':00 – ' + pad(hour) + ':59';
    count.textContent = hours[hour].toLocaleString('en-US');
    highest.hidden = hour !== peak;
  }

  function pin(hour) {
    plot.children[pinned].setAttribute('aria-pressed', 'false');
    plot.children[pinned].tabIndex = -1;
    pinned = hour;
    const button = plot.children[hour];
    button.setAttribute('aria-pressed', 'true');
    button.tabIndex = 0;
    preview(hour);
  }

  hours.forEach((value, hour) => {
    const button = document.createElement('button');
    button.tabIndex = -1;
    button.setAttribute('aria-pressed', 'false');
    button.setAttribute('aria-label', hourLabel(hour) + '，' + value + ' 条消息');
    button.innerHTML = '<i></i><span>' + pad(hour) + '</span>';
    button.style.setProperty('--height', (100 * value) / max + '%');
    button.style.setProperty('--delay', hour * 0.016 + 's');
    button.onpointerenter = (event) => {
      if (event.pointerType === 'mouse') preview(hour);
    };
    button.onclick = () => {
      pin(hour);
      play();
    };
    plot.append(button);
  });
  plot.onpointerleave = () => preview(pinned);
  pin(peak);
  return (key) => {
    if (key !== 'ArrowLeft' && key !== 'ArrowRight') return false;
    pin((current + (key === 'ArrowLeft' ? 23 : 1)) % 24);
    if (plot.contains(document.activeElement)) plot.children[pinned].focus({ preventScroll: true });
    play();
    return true;
  };
}
