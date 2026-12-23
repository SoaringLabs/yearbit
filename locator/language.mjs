// The locator is distributed separately, without the web assets.
const translations = {
  '会话 + 归档（同时选中）': [
    'Sessions + archives (select both)',
    '会話と保管分を同時選択',
    '대화 + 보관함 동시 선택',
    '對話 + 歸檔（同時選取）',
  ],
  会话: ['Sessions', '会話', '대화', '對話'],
  归档: ['Archives', '保管分', '보관함', '歸檔'],
  项目: ['Projects', 'プロジェクト', '프로젝트', '專案'],
  '↑ ↓ 或输入编号选择   Enter 定位   Q 退出': [
    '↑ ↓ or number to select   Enter to reveal   Q to quit',
    '↑ ↓ または番号で選択   Enter で表示   Q で終了',
    '↑ ↓ 또는 번호 선택   Enter로 열기   Q로 종료',
    '↑ ↓ 或輸入編號選擇   Enter 定位   Q 退出',
  ],
  编号无效: ['Invalid number', '番号が無効です', '잘못된 번호', '編號無效'],
  路径: ['path', 'パス', '경로', '路徑'],
  '只列出候选目录，不打开文件管理器': [
    'List folders without opening the file manager',
    '候補だけを表示して終了',
    '파일 관리자를 열지 않고 목록만 표시',
    '只列出候選目錄，不開啟檔案管理器',
  ],
  跳过运行中程序的文件路径检测: [
    'Skip path detection for running apps',
    '実行中アプリのパス検出を省略',
    '실행 중인 앱 경로 탐색 생략',
    '跳過執行中程式的檔案路徑檢測',
  ],
  '补充含 sessions 或 archived_sessions 的目录': [
    'Add a root containing sessions or archived_sessions',
    'sessions または archived_sessions の親フォルダを追加',
    'sessions 또는 archived_sessions 상위 폴더 추가',
    '補充含 sessions 或 archived_sessions 的目錄',
  ],
  '补充含 projects 的目录': [
    'Add a root containing projects',
    'projects の親フォルダを追加',
    'projects 상위 폴더 추가',
    '補充含 projects 的目錄',
  ],
  年度存档定位器: ['Archive locator', '記録検索ツール', '기록 찾기', '年度存檔定位器'],
  '只在本机查找目录，不读取对话正文，不上传。': [
    'Local folder search only. No chat content read or uploaded.',
    '端末内のフォルダだけを検索。会話本文の読み取りや送信はありません。',
    '로컬 폴더만 찾아요. 대화 내용을 읽거나 전송하지 않아요.',
    '只在本機尋找資料夾，不讀取對話正文，不上傳。',
  ],
  当前终端可用的命令: [
    'Available commands',
    '利用可能なコマンド',
    '사용 가능한 명령',
    '目前終端機可用的指令',
  ],
  '未检测到，仍可使用本地存档': [
    'None detected. Local archives still work.',
    '未検出。ローカル記録は利用可能です。',
    '없음. 로컬 기록은 사용할 수 있어요.',
    '未檢測到，仍可使用本地存檔',
  ],
  '没有找到可识别的存档。可用 --codex-home 或 --claude-home 指定数据根目录。': [
    'No archives found. Specify a root with --codex-home or --claude-home.',
    '記録なし。--codex-home または --claude-home でルートを指定してください。',
    '기록 없음. --codex-home 또는 --claude-home으로 상위 폴더를 지정하세요.',
    '沒有找到可識別的存檔。可用 --codex-home 或 --claude-home 指定資料根目錄。',
  ],
  '个文件   最近修改': [
    'files   Last modified',
    'ファイル   最終更新',
    '개 파일   최종 수정',
    '個檔案   最近修改',
  ],
  '提示：Codex 归档单独存放，可分别导入会话和归档。': [
    'Codex archives are separate. Import sessions and archives individually.',
    'Codex の保管分は別の場所にあります。会話と別々に読み込めます。',
    'Codex 보관함은 별도 폴더에 있어요. 대화와 따로 가져올 수 있어요.',
    '提示：Codex 歸檔單獨存放，可分別匯入對話和歸檔。',
  ],
  '无法自动打开，请手动选择': [
    'Could not open. Select manually',
    '開けません。手動で選択してください',
    '열지 못했어요. 직접 선택하세요',
    '無法自動開啟，請手動選擇',
  ],
  和: ['and', 'と', '및', '和'],
  '已请求 Finder 同时选中 sessions 和 archived_sessions，可一起拖入支持多目录导入的网页。': [
    'Asked Finder to select sessions and archived_sessions. Drag both into the page.',
    'Finder に sessions と archived_sessions の同時選択を依頼しました。両方をページへドラッグできます。',
    'Finder에 sessions와 archived_sessions 선택을 요청했어요. 둘 다 웹페이지로 드래그하세요.',
    '已請求 Finder 同時選取 sessions 和 archived_sessions，可一起拖入支援多目錄匯入的網頁。',
  ],
  '请将 {0} 拖入网页导入区。': [
    'Drag {0} into the import area on the page.',
    '{0} をページの読込欄にドラッグしてください。',
    '{0} 폴더를 웹페이지로 드래그하세요.',
    '請將 {0} 拖入網頁匯入區。',
  ],
  进程线索: ['Running app', '実行中のアプリ', '실행 중인 앱', '執行中的程式'],
  指定目录: ['Custom folder', '指定フォルダ', '지정 폴더', '指定目錄'],
  默认目录: ['Default folder', '標準フォルダ', '기본 폴더', '預設目錄'],
  无法访问: ['Cannot access', 'アクセス不可', '접근 불가', '無法存取'],
  部分文件或目录无法读取: [
    'Some files or folders could not be read',
    '一部のファイルやフォルダが読めません',
    '일부 파일 또는 폴더를 읽을 수 없음',
    '部分檔案或目錄無法讀取',
  ],
  '未找到匹配的存档，请检查': [
    'No matching archives. Check',
    '一致する記録なし。要確認',
    '일치하는 기록 없음. 확인하세요',
    '未找到匹配的存檔，請檢查',
  ],
};
const { language, script, region } = new Intl.Locale(
  new Intl.DateTimeFormat().resolvedOptions().locale,
);
export const locale =
  language === 'zh'
    ? script === 'Hant' || (!script && ['TW', 'HK', 'MO'].includes(region))
      ? 'zh-Hant'
      : 'zh-CN'
    : ['ja', 'ko'].includes(language)
      ? language
      : 'en';
const index = ['en', 'ja', 'ko', 'zh-Hant'].indexOf(locale);
export function t(key, path) {
  const value = translations[key]?.[index] ?? key;
  return path === undefined ? value : value.replace('{0}', () => path);
}
