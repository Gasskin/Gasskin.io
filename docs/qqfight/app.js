import xiaoman from './characters/xiaoman/config.js?v=tiers1';
import moying from './characters/moying/config.js?v=tiers1';
import zhuren from './characters/zhuren/config.js?v=tiers1';
import erciyuan from './characters/erciyuan/config.js?v=tiers1';
import jiangjun from './characters/jiangjun/config.js?v=tiers1';
import laotou from './characters/laotou/config.js?v=tiers1';
import ciwei from './characters/ciwei/config.js?v=tiers1';
import { applyTier } from './tiers.js?v=tiers1';
import { reset, step } from './physics.js?v=quills';
import { drawWater, drawSplash } from './water.js';
import './skyline.js';

const start = document.querySelector('#start');
const play = document.querySelector('#play');
const speed = document.querySelector('#speed');
const setup = document.querySelector('#setup');
const roster = document.querySelector('#players');
const profile = document.querySelector('#profile');
const list = document.querySelector('#teams');
const match = document.querySelector('.match');
const controls = document.querySelector('#battle-controls');
const result = document.querySelector('#result');
const players = [xiaoman, moying, zhuren, erciyuan, jiangjun, laotou, ciwei].map(applyTier);
let selected = players[0];
const teams = [[], []];
const balls = [];
const panels = [];
const candies = document.querySelector('#candies');
const water = document.querySelector('#water').getContext('2d');
water.scale(water.canvas.width, water.canvas.height);
const teamColors = ['#30e4ea', '#ff5575', '#ffda49', '#9c8aff', '#63e8a3', '#ff945a'];

function clone(id) {
  return document.getElementById(id).content.firstElementChild.cloneNode(true);
}

function setAvatar(el, player) {
  el.style.setProperty('--color', player.color);
  el.style.setProperty('--photo', player.avatar ? `url("${player.avatar}")` : 'var(--avatar-' + player.id + ', none)');
}

// 所有头像共用同一图片；网页上传优先，目录图片不可用时沿用纯色。
async function loadAvatar(player) {
  const property = '--avatar-' + player.id;
  if (player.photo) {
    document.documentElement.style.setProperty(property, 'url("' + player.photo + '")');
    return;
  }
  document.documentElement.style.removeProperty(property);
  for (const ext of ['jpg', 'png']) {
    const image = new Image();
    image.src = 'characters/' + player.id + '/avatar.' + ext;
    try { await image.decode(); } catch { continue; }
    if (!player.photo) document.documentElement.style.setProperty(property, 'url("' + image.src + '")');
    return;
  }
}

const input = profile.querySelector('input');
const upload = profile.querySelector('.upload');
const clear = profile.querySelector('.clear');
upload.onclick = () => input.click();
clear.onclick = () => {
  selected.photo = null;
  loadAvatar(selected);
  clear.hidden = true;
  try { localStorage.removeItem('qqfight:avatar:' + selected.id); } catch { /* Session only. */ }
};
input.onchange = async () => {
  const player = selected;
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
    loadAvatar(player);
    if (player === selected) clear.hidden = false;
    try { localStorage.setItem('qqfight:avatar:' + player.id, photo); } catch {
      alert('浏览器无法保存头像，本次替换仅在当前页面有效。');
    }
  } catch {
    alert('无法读取这张图片，请换一张图片重试。');
  } finally {
    upload.disabled = false;
  }
};

function selectPlayer(player) {
  selected = player;
  for (const card of roster.children) card.setAttribute('aria-pressed', card.dataset.id === player.id);
  profile.querySelector('h2').textContent = player.name;
  clear.hidden = !player.photo;
  for (const stat of profile.querySelectorAll('dd')) stat.textContent = player[stat.id].toFixed(1);
  profile.querySelector('h3').textContent = [player.skillName || '普攻', player.role, player.tier + ' 档'].filter(Boolean).join(' · ');
  profile.querySelector('#skill').textContent = player.skillDescription ||
    '撞上敌人时造成 ' + player.attack.toFixed(1) + ' 点伤害。穿过队友时不会造成伤害。';
  for (const button of list.querySelectorAll('.add-player')) button.textContent = '＋ 加入' + player.name;
}

function addMember(index, player) {
  teams[index].push(player);
  renderTeams();
}

// 用同一套指针事件处理鼠标和触屏，轻点时保留按钮原本的点击行为。
function startDrag(event, player) {
  if (event.button !== 0 || !event.isPrimary) return;
  const card = event.currentTarget;
  card.setPointerCapture(event.pointerId);
  let ghost, target;
  card.onpointermove = move => {
    if (move.pointerId !== event.pointerId) return;
    if (!ghost) {
      if (Math.hypot(move.clientX - event.clientX, move.clientY - event.clientY) < 6) return;
      selectPlayer(player);
      ghost = document.createElement('div');
      ghost.className = 'avatar drag-avatar';
      setAvatar(ghost, player);
      document.body.append(ghost);
    }
    ghost.style.left = move.clientX + 'px';
    ghost.style.top = move.clientY + 'px';
    target?.classList.remove('drop-target');
    target = document.elementFromPoint(move.clientX, move.clientY)?.closest('#teams .team');
    target?.classList.add('drop-target');
  };
  card.onpointerup = card.onlostpointercapture = end => {
    if (end.pointerId !== event.pointerId) return;
    card.onpointermove = card.onpointerup = card.onlostpointercapture = null;
    ghost?.remove();
    target?.classList.remove('drop-target');
    if (ghost && end.type === 'pointerup') {
      const panel = document.elementFromPoint(end.clientX, end.clientY)?.closest('#teams .team');
      if (panel) addMember(Number(panel.dataset.team), player);
    }
  };
}

for (const player of players) {
  try { player.photo = localStorage.getItem('qqfight:avatar:' + player.id); } catch { /* Storage may be disabled. */ }
  loadAvatar(player);
  const card = clone('player');
  card.dataset.id = player.id;
  card.dataset.tier = player.tier;
  card.querySelector('strong').textContent = player.name;
  setAvatar(card, player);
  card.onclick = () => selectPlayer(player);
  card.onpointerdown = event => startDrag(event, player);
  roster.append(card);
}

function teamPanel(index) {
  const panel = clone('team');
  panel.style.setProperty('--team', teamColors[index] ?? 'hsl(' + index * 137.5 + ' 85% 70%)');
  panel.querySelector('h3').textContent = '第 ' + (index + 1) + ' 队';
  return panel;
}

function canStart() {
  return teams.length >= 2 && teams.every(members => members.length > 0);
}

function renderTeams() {
  list.replaceChildren();
  start.disabled = !canStart();
  start.title = start.disabled ? '至少两支队伍，每队至少一人' : '';
  document.querySelector('#summary').textContent = teams.length + ' 队 · ' + teams.flat().length + ' 人';
  teams.forEach((members, i) => {
    const panel = teamPanel(i);
    panel.dataset.team = i;
    const removeTeam = panel.querySelector('.delete-team');
    removeTeam.hidden = teams.length <= 2;
    removeTeam.onclick = () => {
      teams.splice(i, 1);
      renderTeams();
    };
    if (!members.length) panel.querySelector('.members').textContent = '请至少添加一名群友';
    members.forEach((player, j) => {
      const card = clone('member');
      setAvatar(card, player);
      card.querySelector('strong').textContent = player.name;
      card.querySelector('.identity').onclick = () => selectPlayer(player);
      const remove = card.querySelector('.remove');
      remove.setAttribute('aria-label', '移除' + player.name);
      remove.onclick = () => {
        members.splice(j, 1);
        renderTeams();
      };
      panel.querySelector('.members').append(card);
    });
    const add = panel.querySelector('.add-player');
    add.textContent = '＋ 加入' + selected.name;
    add.onclick = () => addMember(i, selected);
    list.append(panel);
  });
}

document.querySelector('#add-team').onclick = () => {
  teams.push([]);
  renderTeams();
  list.lastElementChild.scrollIntoView({ block: 'nearest' });
};

function mountBall(ball) {
  const panel = panels[ball.team];
  const row = clone('health');
  const el = document.createElement('div');
  el.className = 'ball';
  el.style.setProperty('--team', panel.style.getPropertyValue('--team'));
  const name = ball.slot ? ball.name + ' #' + ball.slot : ball.name;
  if (ball.slot) el.dataset.slot = ball.slot;
  el.title = '第' + (ball.team + 1) + '队 · ' + name;
  el.style.width = ball.radius * 200 + '%';
  setAvatar(el, ball);
  setAvatar(row, ball);
  if (ball.shell) {
    ball.quills = document.createElement('span');
    ball.quills.className = 'quills';
    el.append(ball.quills);
  }
  if (ball.burn) {
    const aura = document.createElement('div');
    aura.className = 'burn';
    aura.style.width = ball.burnRadius * 200 + '%';
    document.querySelector('#balls').prepend(aura);
    ball.aura = aura;
  }
  document.querySelector('#balls').append(el);
  row.querySelector('strong').textContent = name;
  const bar = row.querySelector('progress');
  bar.setAttribute('aria-label', el.title + '血量');
  bar.max = ball.maxHp;
  panel.querySelector('.members').append(row);
  Object.assign(ball, { el, row, bar, amount: row.querySelector('span') });
}

start.onclick = () => {
  if (!canStart()) return;
  setup.hidden = true;
  match.hidden = controls.hidden = false;
  balls.length = 0;
  panels.length = 0;
  water.canvas.hidden = !teams.some(team => team.some(player => player.water || player.splash));
  document.querySelector('#balls').replaceChildren();
  for (const side of match.querySelectorAll('.side')) side.replaceChildren();
  teams.forEach((members, i) => {
    const panel = teamPanel(i);
    panels.push(panel);
    panel.querySelector('.delete-team').remove();
    panel.querySelector('.add-player').remove();
    document.querySelector(i % 2 ? '#right' : '#left').append(panel);
    members.forEach((player, j) => {
      const repeated = members.indexOf(player) !== members.lastIndexOf(player);
      balls.push({ ...player, team: i, slot: repeated ? j + 1 : null });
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
  if (!water.canvas.hidden) water.clearRect(0, 0, 1, 1);
  let count = 0;
  for (let i = 0; i < balls.length; i++) {
    const ball = balls[i];
    if (ball.id === 'yingyan' && !ball.hp) {
      ball.el?.remove();
      ball.row?.remove();
      balls.splice(i--, 1);
      continue;
    }
    if (!ball.el) mountBall(ball);
    if (ball.trail?.length) drawWater(water, ball);
    if (ball.shots) {
      for (const shot of ball.shots) {
        const candy = candies.children[count++] || candies.appendChild(document.createElement('i'));
        candy.classList.toggle('chocolate', shot.chocolate);
        candy.style.left = shot.x * 100 + '%';
        candy.style.top = shot.y * 100 + '%';
        candy.style.setProperty('--team', ball.el.style.getPropertyValue('--team'));
      }
    }
    const { el, x, y, radius, hp, bar, amount, biting, heldBy, knockback } = ball;
    if (ball.aura) {
      ball.aura.hidden = !hp;
      ball.aura.style.left = x * 100 + '%';
      ball.aura.style.top = y * 100 + '%';
      ball.aura.style.setProperty('--phase', ball.skillTime / ball.burn.interval);
    }
    const status = knockback ? '击退' : biting ? '撕咬' : heldBy ? '被咬住' : ball.slowPercent ? '减速' : '';
    if (status !== el.dataset.status) el.dataset.status = status;
    if (bar.value !== hp) {
      if (hp < bar.value) el.animate([{ filter: 'brightness(2)' }, { filter: 'none' }], 180);
      if (hp > bar.value && bar.value > 0 && (biting || ball.slowPercent || ball.shell)) el.animate([{ filter: 'drop-shadow(0 0 10px #57ff94)' }, { filter: 'none' }], 180);
      bar.value = hp;
      amount.textContent = hp.toFixed(1) + ' / ' + bar.max.toFixed(1);
      el.hidden = hp === 0;
    }
    if (!hp) continue;
    if (ball.quills) {
      ball.quills.style.setProperty('--flare', ball.flare);
      ball.quills.style.rotate = (ball.skillTime / ball.shell.interval * 22.5) + 'deg';
    }
    if (ball.soaked) {
      if (!ball.badge) {
        ball.badge = document.createElement('span');
        ball.badge.className = 'splash-count';
        el.append(ball.badge);
      }
      const label = '×' + ball.soaked.stacks;
      if (ball.badge.textContent !== label) ball.badge.textContent = label;
      drawSplash(water, ball);
    } else if (ball.badge) {
      ball.badge.remove();
      ball.badge = null;
    }
    const scale = 100 / (2 * radius);
    el.style.transform = 'translate(' + (x * scale - 50) + '%, ' + (y * scale - 50) + '%)';
  }
  while (candies.childElementCount > count) candies.lastElementChild.remove();
}

function tick(now) {
  elapsed += Math.min((now - previous) / 1000, 0.1) * Number(speed.value);
  previous = now;
  while (elapsed >= dt) {
    step(balls, dt);
    elapsed -= dt;
  }
  draw();
  const survivor = balls.find(ball => ball.hp > 0);
  if (!survivor || !balls.some(ball => ball.hp > 0 && ball.team !== survivor.team)) {
    setRunning(false);
    candies.replaceChildren();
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
  for (const ball of balls) {
    if (ball.id === 'yingyan') {
      ball.el.remove();
      ball.row.remove();
    }
  }
  reset(balls);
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
renderTeams();
selectPlayer(selected);
