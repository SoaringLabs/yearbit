import { paths, copy, syncMetadata } from './site.mjs';
import en from './en.mjs';
import ja from './ja.mjs';
import ko from './ko.mjs';
import traditional from './zh-Hant.mjs';

export const languages = {
  'zh-CN': '简体中文',
  'zh-Hant': '繁體中文',
  en: 'English',
  ja: '日本語',
  ko: '한국어',
};
const dictionaries = { en, ja, ko, 'zh-Hant': traditional };

// Workers and the local CLI produce canonical, language-independent snapshots.
export let locale = 'zh-CN';
const listeners = [];
export function onLanguageChange(fn) {
  listeners.push(fn);
  fn();
}
export function setLanguage(code) {
  if (!Object.hasOwn(languages, code)) return;
  locale = code;
  for (const fn of listeners) fn();
}
export function t(key, ...values) {
  return translate(locale, key, ...values);
}
export function translate(code, key, ...values) {
  const dict = dictionaries[code];
  const text = dict && Object.hasOwn(dict, key) ? dict[key] : key;
  if (!values.length) return text;
  // Inflect only units adjacent to a slot in the authored English template.
  // Interpolated project names must never be searched or rewritten.
  const template =
    code === 'en'
      ? text.replace(
          /(\{(\d+)\} (?:weekend |quiet |active )?)(days|messages|commands|times|chats|images|projects|duplicates|tokens|months|files|records)\b/g,
          (_, prefix, i, unit) => prefix + (String(values[i]) === '1' ? unit.slice(0, -1) : unit),
        )
      : text;
  return template.replace(/\{(\d+)\}/g, (_, i) => values[i]);
}

// Only authored unit labels are inflected. Never rewrite names or arbitrary text.
export function unitLabel(key, count, ...values) {
  if (locale !== 'en' || count !== 1) return t(key, ...values);
  const label = t(key).replace(
    /\b(messages|chats|days|commands|images|times|files|records|duplicates|archives|conversations|projects|hours|tokens)\b/,
    (word) => word.slice(0, -1),
  );
  return values.length ? label.replace(/\{(\d+)\}/g, (_, i) => values[i]) : label;
}
const monthFormat = new Intl.DateTimeFormat('en', { month: 'short' });
export function monthLabel(m) {
  if (locale === 'en') return monthFormat.format(new Date(2026, m - 1, 1));
  return m + (locale === 'ko' ? '월' : '月');
}
export function dateLabel(m, d) {
  if (locale === 'en') return monthLabel(m) + ' ' + d;
  if (locale === 'ko') return m + '월 ' + d + '일';
  if (locale === 'ja') return m + '月' + d + '日';
  return m + ' 月 ' + d + ' 日';
}
export function comma() {
  if (locale === 'ja') return '、';
  return locale === 'en' || locale === 'ko' ? ', ' : '，';
}
export function localDate(value) {
  if (!value || locale === 'zh-CN') return value;
  if (locale === 'zh-Hant') return value.replace(/，周[六日]/, (key) => t(key));
  return value
    .replace(/^(\d+) 月 (\d+) 日/, (_, m, d) => dateLabel(+m, +d))
    .replace(/，周[六日]/, (key) => t(key))
    .replace(/(?:凌晨|早上) (\d+):(\d+)/, (_, h, m) =>
      locale === 'en' ? ' ' + (+h || 12) + ':' + m + ' AM' : ' ' + h.padStart(2, '0') + ':' + m,
    );
}

if (typeof document !== 'undefined' && document.body?.hasAttribute('data-import')) {
  // The Worker renders the language for this URL before hydration.
  locale = document.documentElement.lang;
  onLanguageChange(() => {
    syncMetadata(locale);
    for (const el of document.querySelectorAll('[data-copy]'))
      el.textContent = t(copy[el.dataset.copy]);
    for (const el of document.querySelectorAll('[data-aria]'))
      el.setAttribute('aria-label', t(copy[el.dataset.aria]));
  });
}

export function chooseLanguage(code) {
  if (!Object.hasOwn(paths, code)) return;
  history.replaceState(history.state, '', paths[code] + location.search + location.hash);
  setLanguage(code);
}
