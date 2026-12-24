export const KEY = 'star-isles.v1';
export function decode(raw, total) {
  const save = { level: 0, path: [], best: [], sound: true };
  try {
    const data = JSON.parse(raw);
    if (!data || !Array.isArray(data.best) || !Array.isArray(data.path)) return save;
    save.sound = data.sound !== false;
    for (const steps of data.best.slice(0, total)) {
      if (!Number.isInteger(steps) || steps <= 0 || steps > 60) break;
      save.best.push(steps);
    }
    if (
      Number.isInteger(data.level) &&
      data.level >= 0 &&
      data.level < total &&
      data.level <= save.best.length
    ) {
      save.level = data.level;
      save.path = data.path.slice(0, 60);
    }
    // The first edition saved its last stage even after completion.
    if (total > 24 && save.best.length === 24 && save.level === 23 && !save.path.length && !data.version)
      save.level = 24;
  } catch {}
  return save;
}
export function readSave(total) {
  try {
    return decode(localStorage.getItem(KEY), total);
  } catch {
    return decode(null, total);
  }
}
export function store(save) {
  try {
    localStorage.setItem(KEY, JSON.stringify({ ...save, version: 2 }));
  } catch {}
}
