import { achievements } from './achievements.mjs';
import { REPORT_YEAR } from './files.mjs';

const key = 'yearbit.recap';
const version = 1;

export function clearRecap() {
  try {
    localStorage.removeItem(key);
  } catch {
    // Storage may be unavailable even when the page itself can run.
  }
}

export function saveRecap(report) {
  if (report.example) return false;
  // Keep only the report fields used by the experience, never the input files or events.
  const { cutoff, sources, hours, dates, diary, stats, projects, badges, title, coverage } = report;
  try {
    localStorage.setItem(
      key,
      JSON.stringify({
        version,
        achievements: report.achievements,
        achievementProgress: report.achievementProgress,
        cutoff,
        sources,
        hours,
        dates,
        diary,
        stats,
        projects,
        badges,
        title,
        coverage,
      }),
    );
    return true;
  } catch {
    clearRecap();
    return false;
  }
}

function validProfile(p) {
  if (p === undefined) return true; // Existing version-one snapshots.
  const count = (n) => Number.isSafeInteger(n) && n >= 0;
  return (
    p &&
    Array.isArray(p.matches) &&
    p.matches.length > 0 &&
    p.matches.length <= 4 &&
    p.matches.every((id) => count(id) && id < 12) &&
    new Set(p.matches).size === p.matches.length &&
    typeof p.light === 'boolean' &&
    (!p.light || (p.matches.length === 1 && p.matches[0] === 3)) &&
    [
      'agentDays',
      'night',
      'weekends',
      'multi',
      'gap',
      'back',
      'pictures',
      'longest',
      'shared',
      'depth',
      'eligible',
      'months',
      'focus',
    ].every((k) => count(p[k])) &&
    (p.trend === null ||
      (Array.isArray(p.trend) && p.trend.length === 2 && p.trend.every(count))) &&
    Array.isArray(p.stops) &&
    p.stops.length <= 4 &&
    p.stops.every(
      (row) =>
        Array.isArray(row) &&
        row.length === 4 &&
        ['main', 'span', 'peak', 'return', 'other'].includes(row[0]) &&
        row.slice(1).every(count),
    )
  );
}

function valid(data) {
  const strings = (row) => Array.isArray(row) && row.every((v) => typeof v === 'string');
  const { stats, sources, hours, dates, diary, projects, badges } = data;
  return (
    data.version === version &&
    validProfile(stats?.profile) &&
    (data.achievements === undefined ||
      (strings(data.achievements) &&
        data.achievements.every((id) => Object.hasOwn(achievements, id)))) &&
    (data.achievementProgress === undefined ||
      (data.achievementProgress !== null &&
        typeof data.achievementProgress === 'object' &&
        !Array.isArray(data.achievementProgress) &&
        Object.entries(data.achievementProgress).every(
          ([id, value]) => Object.hasOwn(achievements, id) && Number.isFinite(value) && value >= 0,
        ))) &&
    typeof data.cutoff === 'string' &&
    /^\d{4}-\d{2}-\d{2}$/.test(data.cutoff) &&
    Number(data.cutoff.slice(0, 4)) === REPORT_YEAR &&
    strings(sources) &&
    sources.length &&
    sources.every((s) => ['Codex', 'Claude Code'].includes(s)) &&
    typeof data.title === 'string' &&
    Number.isFinite(data.coverage?.read) &&
    Array.isArray(hours) &&
    hours.length === 24 &&
    hours.every(Number.isFinite) &&
    typeof dates === 'string' &&
    /^[01]{1,366}$/.test(dates) &&
    dates.includes('1') &&
    Array.isArray(diary) &&
    diary.length === dates.length &&
    diary.every((day, i) => (dates[i] === '0' ? day === null : Number.isFinite(day?.count))) &&
    Array.isArray(projects) &&
    projects.length > 0 &&
    projects.length <= 4 &&
    projects.every((row) => strings(row) && row.length === 3) &&
    Array.isArray(badges) &&
    badges.length === 4 &&
    badges.every((row) => strings(row) && row.length === 4) &&
    strings(stats?.overview) &&
    stats.overview.length === 2 &&
    typeof stats.streakDate === 'string' &&
    [
      'days',
      'messages',
      'threads',
      'peakHour',
      'midnights',
      'streak',
      'streakStart',
      'commands',
      'nonzero',
      'gitStatus',
      'rawTokens',
      'rawCached',
      'subagentPercent',
    ].every((field) => Number.isFinite(stats[field]))
  );
}

export function restoreRecap(navigationType) {
  if (navigationType === 'reload') {
    clearRecap();
    return null;
  }
  try {
    const data = JSON.parse(localStorage.getItem(key));
    if (!data) return null;
    if (valid(data)) return data;
  } catch {
    // Ignore corrupt or inaccessible snapshots.
  }
  clearRecap();
  return null;
}
