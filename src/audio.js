import { $, iconButton } from './ui.js';
export function setupAudio(save, persist) {
  const sounds = {};
  for (const [id, volume] of Object.entries({
    night: 0.32,
    step: 0.42,
    tap: 0.38,
    star: 0.52,
    win: 0.66,
    warp: 0.4,
  })) {
    const a = new Audio(MEDIA[id + '.mp3']);
    a.volume = volume;
    a.loop = id === 'night';
    sounds[id] = a;
  }
  let active = false;
  function play(key) {
    if (!save.sound || document.hidden) return;
    const a = sounds[key];
    if (key === 'night') {
      if (!a.paused) return;
    } else a.currentTime = 0;
    a.play().catch(() => {});
  }
  function activate(e) {
    if (e.target.closest?.('#audio')) return;
    active = true;
    play('night');
  }
  window.addEventListener('pointerdown', activate);
  window.addEventListener('keydown', activate);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) Object.values(sounds).forEach((a) => a.pause());
    else if (active) play('night');
  });
  function updateAudio() {
    iconButton($('#audio'), save.sound ? 'volume' : 'mute', save.sound ? '关闭声音' : '打开声音');
  }
  updateAudio();
  $('#audio').onclick = () => {
    save.sound = !save.sound;
    if (save.sound) {
      active = true;
      play('night');
      play('tap');
    } else Object.values(sounds).forEach((a) => a.pause());
    updateAudio();
    persist();
  };
  return play;
}
