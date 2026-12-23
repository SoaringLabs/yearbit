#!/usr/bin/env node
import { spawn } from 'node:child_process';
import { emitKeypressEvents, clearLine, cursorTo } from 'node:readline';
import { parseArgs } from 'node:util';
import { stdin, stdout } from 'node:process';
import { choices, locate, revealCommand } from './find.mjs';

import { t, locale } from './language.mjs';
const labels = {
  both: `Codex · ${t('会话 + 归档（同时选中）')}`,
  sessions: `Codex · ${t('会话')}`,
  archived_sessions: `Codex · ${t('归档')}`,
  projects: `Claude Code · ${t('项目')}`,
};
const safe = (text) => text.replace(/[\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/g, '?');
const date = new Intl.DateTimeFormat(locale, {
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
  hour: '2-digit',
  minute: '2-digit',
  hour12: false,
});

async function choose(folders) {
  console.log(`\n${t('↑ ↓ 或输入编号选择   Enter 定位   Q 退出')}`);
  let index = 0,
    digits = '';
  const paint = () => {
    cursorTo(stdout, 0);
    clearLine(stdout, 0);
    const label =
      digits && Number(digits) > folders.length ? t('编号无效') : labels[folders[index].kind];
    stdout.write('▶ ' + (digits || index + 1) + '  ' + label);
  };
  emitKeypressEvents(stdin);
  stdin.setRawMode(true);
  stdin.resume();
  try {
    return await new Promise((resolve) => {
      function keypress(char, key) {
        const finish = (value) => {
          stdin.off('keypress', keypress);
          resolve(value);
        };
        if (key?.ctrl || key?.name === 'escape' || key?.name === 'q') return finish(null);
        if (key?.name === 'return' && Number(digits) <= folders.length)
          return finish(folders[index]);
        if (key?.name === 'up' || key?.name === 'down') {
          digits = '';
          index = (index + (key.name === 'up' ? -1 : 1) + folders.length) % folders.length;
        } else if (/^\d$/.test(char)) {
          digits = (digits + char).slice(-String(folders.length).length).replace(/^0+/, '');
          if (digits && +digits <= folders.length) index = +digits - 1;
        } else if (key?.name === 'backspace') {
          digits = '';
        }
        paint();
      }
      stdin.on('keypress', keypress);
      paint();
    });
  } finally {
    stdin.setRawMode(false);
    stdin.pause();
    stdout.write('\n');
  }
}

async function main() {
  const { values } = parseArgs({
    options: {
      help: { type: 'boolean', short: 'h' },
      list: { type: 'boolean', short: 'l' },
      'no-process': { type: 'boolean' },
      'codex-home': { type: 'string' },
      'claude-home': { type: 'string' },
    },
  });
  if (values.help) {
    console.log(`yearbit [--list] [--no-process] [--codex-home ${t('路径')}] [--claude-home ${t('路径')}]
  --list, -l     ${t('只列出候选目录，不打开文件管理器')}
  --no-process   ${t('跳过运行中程序的文件路径检测')}
  --codex-home   ${t('补充含 sessions 或 archived_sessions 的目录')}
  --claude-home  ${t('补充含 projects 的目录')}`);
    return;
  }
  console.log(
    `\n✦  Yearbit · ${t('年度存档定位器')}\n${t('只在本机查找目录，不读取对话正文，不上传。')}\n`,
  );
  const result = await locate({
    translate: t,
    extra: { codex: values['codex-home'], claude: values['claude-home'] },
    running: values['no-process'] ? [] : undefined,
  });
  const { installed, warnings } = result;
  const folders = choices(result);
  const names = [installed.codex && 'Codex', installed.claude && 'Claude Code'].filter(Boolean);
  console.log(
    `${t('当前终端可用的命令')}  ` + (names.join(' · ') || t('未检测到，仍可使用本地存档')),
  );
  for (const warning of warnings) console.warn('! ' + safe(warning));
  if (!folders.length) {
    console.log(t('没有找到可识别的存档。可用 --codex-home 或 --claude-home 指定数据根目录。'));
    process.exitCode = 1;
    return;
  }
  for (const [i, f] of folders.entries()) {
    console.log(
      '\n  ' +
        (i + 1) +
        '. ' +
        labels[f.kind] +
        '   ' +
        f.count.toLocaleString(locale) +
        (locale === 'en' && f.count === 1 ? ' file   Last modified ' : ` ${t('个文件   最近修改')} `) +
        date.format(f.latest),
    );
    if (f.paths) console.log('     ' + f.paths.map(safe).join('\n     '));
    else
      console.log(
        '     ' + safe(f.path) + '\n     ' + f.sources.map((source) => t(source)).join(' · '),
      );
  }
  if (!folders.some((f) => f.paths) && folders.some((f) => f.kind === 'archived_sessions'))
    console.log(`\n${t('提示：Codex 归档单独存放，可分别导入会话和归档。')}`);
  if (values.list || !stdin.isTTY || !stdout.isTTY) return;
  const folder = await choose(folders);
  if (!folder) return;
  const [bin, args] = revealCommand(folder.paths ?? folder.path);
  await new Promise((resolve, reject) => {
    const child = spawn(bin, args, { stdio: 'ignore' });
    child.once('error', reject);
    child.once('exit', (code) =>
      code === 0 || (process.platform === 'win32' && code === 1)
        ? resolve()
        : reject(new Error('open failed')),
    );
  }).catch(() => {
    throw Error(
      `${t('无法自动打开，请手动选择')} ` +
        (folder.paths ?? [folder.path]).map(safe).join(` ${t('和')} `),
    );
  });
  console.log(
    folder.paths
      ? t('已请求 Finder 同时选中 sessions 和 archived_sessions，可一起拖入支持多目录导入的网页。')
      : t('请将 {0} 拖入网页导入区。', safe(folder.path)),
  );
}

main().catch((err) => {
  console.error(safe(err.message));
  process.exitCode = 1;
});
