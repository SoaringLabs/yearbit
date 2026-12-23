import { languages, locale, t, chooseLanguage } from './i18n.mjs';
import { icon } from '../pixels.js';

export function mountLanguagePicker(bar, change) {
  const picker = document.createElement('div');
  picker.className = 'language';
  picker.innerHTML = `
    <button class="language-trigger" aria-haspopup="menu" aria-expanded="false"
      aria-controls="languages" aria-label="${t('语言')} · ${languages[locale]}">
      <svg viewBox="0 0 16 16" aria-hidden="true" shape-rendering="crispEdges">
        <path fill-rule="evenodd" d="M5 1h6v1h2v1h1v2h1v6h-1v2h-1v1h-2v1H5v-1H3v-1H2v-2H1V5h1V3h1V2h2zM5 3v1H4v1H3v6h1v1h1v1h6v-1h1v-1h1V5h-1V4h-1V3z"/>
        <path d="M2 7h12v2H2zM7 2h2v2H7zM6 4h1v2H6zM5 6h1v4H5zM6 10h1v2H6zM7 12h2v2H7zM9 4h1v2H9zM10 6h1v4h-1zM9 10h1v2H9z"/>
      </svg>
      ${languages[locale]}<i aria-hidden="true"></i>
    </button>
    <div id="languages" role="menu" aria-label="${t('语言')}" hidden></div>`;
  const trigger = picker.querySelector('button');
  const menu = picker.querySelector('[role=menu]');
  const items = Object.entries(languages).map(([code, name]) => {
    const item = document.createElement('button');
    item.type = 'button';
    item.tabIndex = -1;
    item.setAttribute('role', 'menuitemradio');
    item.setAttribute('aria-checked', String(code === locale));
    item.lang = code;
    item.textContent = name;
    if (code === locale) item.insertAdjacentHTML('beforeend', icon('check'));
    item.onclick = () => {
      close(true);
      if (code === locale) return;
      chooseLanguage(code);
      change();
    };
    menu.append(item);
    return item;
  });
  const selected = menu.querySelector('[aria-checked=true]');
  function open() {
    menu.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    selected.focus({ preventScroll: true });
  }
  function close(restoreFocus = false) {
    if (menu.hidden) return;
    menu.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (restoreFocus) trigger.focus({ preventScroll: true });
  }
  trigger.onclick = () => menu.hidden ? open() : close(true);
  // Keep menu interactions out of the game's click and chapter shortcuts.
  picker.onclick = (event) => event.stopPropagation();
  picker.onkeydown = (event) => {
    event.stopPropagation();
    const { key } = event;
    if (key === 'Tab') {
      close(true);
      return;
    }
    if (key === 'Escape') {
      event.preventDefault();
      close(true);
      return;
    }
    const index = items.indexOf(event.target);
    const next = {
      ArrowDown: (index + 1) % items.length,
      ArrowUp: (index + items.length - 1) % items.length,
      Home: 0,
      End: items.length - 1,
    };
    if (!Object.hasOwn(next, key)) return;
    event.preventDefault();
    if (menu.hidden) open();
    else items[next[key]].focus({ preventScroll: true });
  };
  const outside = (event) => {
    if (!picker.contains(event.target)) close();
  };
  bar.querySelector('.volume').before(picker);
  const controller = new AbortController();
  for (const type of ['pointerdown', 'focusin'])
    document.addEventListener(type, outside, { signal: controller.signal });
  return () => controller.abort();
}
