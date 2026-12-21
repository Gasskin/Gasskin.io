import xiaoman from './characters/xiaoman/config.js?v=octagon';
import moying from './characters/moying/config.js?v=octagon';
import { reset, step } from './physics.js?v=octagon';
import './skyline.js';

const play = document.querySelector('#play');
const setup = document.querySelector('#setup');
const match = document.querySelector('.match');
const controls = document.querySelector('#battle-controls');
const result = document.querySelector('#result');
const players = [xiaoman, moying];
const teams = [[xiaoman], [moying]];
const balls = [];
const teamColors = ['#30e4ea', '#ff5575', '#ffda49', '#9c8aff', '#63e8a3', '#ff945a'];

function clone(id) {
  return document.getElementById(id).content.firstElementChild.cloneNode(true);
}

for (const player of players) {
  try { player.photo = localStorage.getItem('qqfight:avatar:' + player.id); } catch { /* Storage may be disabled. */ }
}

function setAvatar(el, player) {
  const photo = player.photo || (player.avatar && 'characters/' + player.id + '/' + encodeURIComponent(player.avatar));
  el.style.setProperty('--color', player.color);
  el.style.setProperty('--photo', photo ? 'url("' + photo + '")' : 'none');
}

function bindAvatar(card, player) {
  setAvatar(card, player);
  const input = card.querySelector('input');
  const upload = card.querySelector('.upload');
  const clear = card.querySelector('.clear');
  const key = 'qqfight:avatar:' + player.id;
  clear.hidden = !player.photo;
  const label = player.photo || player.avatar ? '更换头像' : '上传头像';
  upload.querySelector('span').textContent = label;
  upload.setAttribute('aria-label', '为' + player.name + label);
  clear.setAttribute('aria-label', '为' + player.name + '恢复默认头像');
  upload.onclick = () => input.click();
  clear.onclick = () => {
    player.photo = null;
    renderSetup();
    try { localStorage.removeItem(key); } catch { /* Session only. */ }
  };
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    input.value = '';
    upload.disabled = true;
    try {
      const image = await createImageBitmap(file);
      const side = Math.min(image.width, image.height);
      const canvas = document.createElement('canvas');
      canvas.width = canvas.height = 256;
      canvas.getContext('2d').drawImage(image, (image.width - side) / 2, (image.height - side) / 2,
        side, side, 0, 0, 256, 256);
      image.close();
      const photo = canvas.toDataURL('image/webp', 0.9);
      player.photo = photo;
      renderSetup();
      try { localStorage.setItem(key, photo); } catch {
        alert('浏览器无法保存头像，本次替换仅在当前页面有效。');
      }
    } catch {
      alert('无法读取这张图片，请换一张图片重试。');
    } finally {
      upload.disabled = false;
    }
  };
}

function teamPanel(index) {
  const panel = clone('team');
  panel.style.setProperty('--team', teamColors[index] ?? 'hsl(' + index * 137.5 + ' 85% 70%)');
  panel.querySelector('h3').textContent = '第 ' + (index + 1) + ' 队';
  return panel;
}

function renderSetup() {
  const list = document.querySelector('#teams');
  list.replaceChildren();
  document.querySelector('#summary').textContent = teams.length + ' 队 · ' + teams.flat().length + ' 人';
  teams.forEach((members, i) => {
    const panel = teamPanel(i);
    const removeTeam = panel.querySelector('.delete-team');
    removeTeam.hidden = teams.length <= 2;
    removeTeam.onclick = () => {
      teams.splice(i, 1);
      renderSetup();
    };
    members.forEach((player, j) => {
      const card = clone('player');
      bindAvatar(card, player);
      const select = card.querySelector('select');
      select.setAttribute('aria-label', '第' + (i + 1) + '队队员' + (j + 1));
      for (const p of players) select.add(new Option(p.name, p.id, false, p === player));
      select.onchange = () => {
        members[j] = players[select.selectedIndex];
        renderSetup();
      };
      const remove = card.querySelector('.remove');
      remove.hidden = members.length === 1;
      remove.setAttribute('aria-label', '移除' + player.name);
      remove.onclick = () => {
        members.splice(j, 1);
        renderSetup();
      };
      panel.querySelector('.members').append(card);
    });
    panel.querySelector('.add-player').onclick = () => {
      members.push(players.find(player => !members.includes(player)) || players[0]);
      renderSetup();
    };
    list.append(panel);
  });
}

document.querySelector('#add-team').onclick = () => {
  teams.push([players[teams.length % players.length]]);
  renderSetup();
  document.querySelector('#teams').lastElementChild.scrollIntoView({ block: 'nearest' });
};

document.querySelector('#start').onclick = () => {
  setup.hidden = true;
  match.hidden = controls.hidden = false;
  balls.length = 0;
  document.querySelector('#balls').replaceChildren();
  for (const side of match.querySelectorAll('.side')) side.replaceChildren();
  teams.forEach((members, i) => {
    const panel = teamPanel(i);
    panel.querySelector('.delete-team').remove();
    panel.querySelector('.add-player').remove();
    document.querySelector(i % 2 ? '#right' : '#left').append(panel);
    members.forEach((player, j) => {
      const row = clone('health');
      const el = document.createElement('div');
      el.className = 'ball';
      el.style.setProperty('--team', panel.style.getPropertyValue('--team'));
      const repeated = members.indexOf(player) !== members.lastIndexOf(player);
      const name = repeated ? player.name + ' #' + (j + 1) : player.name;
      if (repeated) el.dataset.slot = j + 1;
      el.title = '第' + (i + 1) + '队 · ' + name;
      setAvatar(el, player);
      setAvatar(row, player);
      document.querySelector('#balls').append(el);
      row.querySelector('strong').textContent = name;
      const bar = row.querySelector('progress');
      bar.setAttribute('aria-label', el.title + '血量');
      bar.max = player.maxHp;
      panel.querySelector('.members').append(row);
      balls.push({ ...player, el, bar, amount: row.querySelector('span'), team: i });
    });
  });
  restart();
  setRunning(true);
};

let running = false;
let frame;
let previous;
let elapsed = 0;
const dt = 1 / 120;

function draw() {
  for (const { el, x, y, radius, hp, bar, amount } of balls) {
    if (bar.value !== hp) {
      if (hp < bar.value) el.animate([{ filter: 'brightness(2)' }, { filter: 'none' }], 180);
      bar.value = hp;
      amount.textContent = hp + ' / ' + bar.max;
      el.hidden = hp === 0;
    }
    if (!hp) continue;
    const scale = 100 / (2 * radius);
    el.style.transform = 'translate(' + (x * scale - 50) + '%, ' + (y * scale - 50) + '%)';
  }
}

function tick(now) {
  elapsed += Math.min((now - previous) / 1000, 0.1);
  previous = now;
  while (elapsed >= dt) {
    step(balls, dt);
    elapsed -= dt;
  }
  draw();
  const survivor = balls.find(ball => ball.hp > 0);
  if (!survivor || !balls.some(ball => ball.hp > 0 && ball.team !== survivor.team)) {
    setRunning(false);
    result.textContent = survivor ? '第 ' + (survivor.team + 1) + ' 队获胜' : '平局';
    result.hidden = false;
    play.textContent = '再来一局';
    return;
  }
  frame = requestAnimationFrame(tick);
}

function restart() {
  setRunning(false);
  result.hidden = true;
  elapsed = 0;
  play.textContent = '开始对战';
  reset(balls);
  for (const ball of balls) {
    ball.el.style.width = ball.radius * 200 + '%';
  }
  draw();
}

function setRunning(value) {
  running = value;
  play.classList.toggle('running', running);
  play.textContent = running ? '暂停' : '继续对战';
  if (running) {
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  } else {
    cancelAnimationFrame(frame);
  }
}
play.onclick = () => {
  if (!result.hidden) restart();
  setRunning(!running);
};
document.querySelector('#reset').onclick = restart;
document.querySelector('#edit').onclick = () => {
  setRunning(false);
  match.hidden = controls.hidden = true;
  setup.hidden = false;
};
renderSetup();
