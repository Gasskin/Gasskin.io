// 两路独立混音。音量跟随浏览器，重开游戏不会重置。
(() => {
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  if (!AudioEngine) return;
  const button = $('sound');
  const key = 'zhongcai:audio:v1';
  const levels = {music: 38, effects: 70};
  const restore = {...levels};
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    for (const channel in levels) {
      const v = saved?.[channel];
      if (Number.isInteger(v) && v >= 0 && v <= 100) levels[channel] = v;
    }
  } catch { /* 隐私模式下沿用默认音量。 */ }

  // 同一条音效带上的起点，单位为秒。短音之间留有静音区。
  const cues = {
    tap: 0, card: .5, plant: 1, move: 1.5, pick: 2, pull: 2.5, coin: 3,
    echo: 3.5, basket: 4, payout: 5, deal: 6, stamp: 6.5, order: 7
  };
  const length = {basket: .9, payout: .9, order: 1.95};
  let context, music, effects, loop, bank;
  let visible = true;
  const audible = () => visible && !document.hidden && (levels.music || levels.effects);
  const read = file => fetch('assets/audio/' + file).then(r => r.arrayBuffer()).catch(() => null);
  // 只预取短音。等玩家操作后才创建音频上下文、加载长配乐。
  const clips = levels.effects && read('sounds.mp3');

  function volume() {
    button.classList.toggle('muted', !levels.music && !levels.effects);
    if (!context) return;
    music.gain.setTargetAtTime(levels.music * .0065, context.currentTime, .035);
    effects.gain.setTargetAtTime(levels.effects / 100, context.currentTime, .012);
  }

  function sync() {
    if (!context) return;
    if (!audible()) {
      context.suspend().catch(() => {});
      return;
    }
    if (context.state !== 'running') context.resume().catch(() => {});
    if (levels.effects && !bank) {
      bank = (clips || read('sounds.mp3')).then(data => context.decodeAudioData(data)).catch(() => null);
    }
    if (levels.music && !loop) {
      loop = read('garden.mp3').then(data => context.decodeAudioData(data)).then(buffer => {
        const source = context.createBufferSource();
        source.buffer = buffer;
        source.loop = true;
        source.connect(music);
        source.start();
      }).catch(() => { loop = null; });
    }
  }

  function unlock() {
    if (!audible()) return;
    if (!context) {
      try {
        context = new AudioEngine();
        music = context.createGain();
        effects = context.createGain();
        music.connect(context.destination);
        effects.connect(context.destination);
        music.gain.value = effects.gain.value = 0;
        volume();
      } catch {
        button.hidden = true;
        return;
      }
    }
    sync();
  }
  // 兼顾鼠标、触屏松手和键盘激活。切到同站点的其他工具时，菜园 iframe 会被隐藏。
  for (const event of ['pointerdown', 'pointerup', 'keydown']) {
    document.addEventListener(event, () => {
      if (context?.state !== 'running') unlock();
    }, true);
  }
  document.addEventListener('visibilitychange', sync);
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    sync();
  }).observe(document.documentElement);

  playSound = (name, rate = 1) => {
    if (!audible() || !levels.effects || !bank) return;
    const time = performance.now();
    bank.then(buffer => {
      if (!buffer || !audible() || !levels.effects || performance.now() - time > 300) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      source.playbackRate.value = rate;
      source.connect(effects);
      source.start(0, cues[name], length[name] || .45);
    });
  };

  button.hidden = false;
  volume();
  button.onclick = () => {
    const mixer = document.createElement('div');
    mixer.className = 'mixer';
    for (const [channel, label] of [['music', '背景音乐'], ['effects', '操作音效']]) {
      const row = document.createElement('div');
      row.innerHTML = `<label for="${channel}">${label}</label><span></span>
        <input id="${channel}" type="range" min="0" max="100"><button type="button"></button>`;
      const slider = row.querySelector('input');
      const toggle = row.querySelector('button');
      function display() {
        const level = levels[channel];
        slider.value = level;
        slider.setAttribute('aria-valuetext', level + '%');
        row.querySelector('span').textContent = level + '%';
        toggle.textContent = level ? '静音' : '开启';
        toggle.setAttribute('aria-label', (level ? '关闭' : '开启') + label);
      }
      function adjust(value) {
        levels[channel] = value;
        display();
        volume();
        unlock();
        if (!audible()) sync();
        try { localStorage.setItem(key, JSON.stringify(levels)); } catch { /* 仅本次页面生效。 */ }
      }
      slider.oninput = () => adjust(Number(slider.value));
      slider.onchange = () => { if (channel === 'effects') playSound('pick'); };
      toggle.onclick = () => {
        if (levels[channel]) restore[channel] = levels[channel];
        adjust(levels[channel] ? 0 : restore[channel]);
        if (channel === 'effects') playSound('pick');
      };
      display();
      mixer.append(row);
    }
    popup('声音设置', mixer, '完成');
  };
})();
