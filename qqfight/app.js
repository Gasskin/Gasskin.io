import xiaoman from './characters/xiaoman/config.js';
import moying from './characters/moying/config.js';
import { reset, step } from './physics.js';
import './skyline.js';

const play = document.querySelector('#play');
const players = [xiaoman, moying];
const balls = players.map((player, index) => {
  const card = document.querySelector('#player').content.firstElementChild.cloneNode(true);
  card.querySelector('h2').textContent = player.name;
  card.querySelector('b').textContent = 'P' + (index + 1);
  document.querySelector(index % 2 ? '#right' : '#left').append(card);
  const el = document.createElement('div');
  el.className = 'ball';
  document.querySelector('#balls').append(el);
  el.style.setProperty('--color', player.color);
  card.style.setProperty('--color', player.color);

  const input = card.querySelector('input');
  const upload = card.querySelector('.upload');
  const clear = card.querySelector('.clear');
  const key = 'qqfight:avatar:' + player.id;
  function showAvatar(photo) {
    const image = photo ? 'url("' + photo + '")' : 'none';
    el.style.setProperty('--photo', image);
    card.style.setProperty('--photo', image);
    clear.hidden = !photo;
    const label = photo ? '更换头像' : '上传头像';
    upload.querySelector('span').textContent = label;
    upload.setAttribute('aria-label', '为' + player.name + label);
    clear.setAttribute('aria-label', '为' + player.name + '恢复纯色');
  }
  let saved;
  try { saved = localStorage.getItem(key); } catch { /* Storage may be disabled. */ }
  showAvatar(saved);
  upload.onclick = () => input.click();
  clear.onclick = () => {
    showAvatar(null);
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
      showAvatar(photo);
      try { localStorage.setItem(key, photo); } catch {
        alert('浏览器无法保存头像，本次替换仅在当前页面有效。');
      }
    } catch {
      alert('无法读取这张图片，请换一张图片重试。');
    } finally {
      upload.disabled = false;
    }
  };
  return { el };
});

let running = false;
let frame;
let previous;
let elapsed = 0;
const dt = 1 / 120;

function draw() {
  for (const { el, x, y, radius } of balls) {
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
  frame = requestAnimationFrame(tick);
}

function restart() {
  cancelAnimationFrame(frame);
  running = false;
  elapsed = 0;
  play.classList.remove('running');
  play.textContent = '开始对战';
  reset(balls);
  for (const ball of balls) ball.el.style.width = ball.radius * 200 + '%';
  draw();
}

play.onclick = () => {
  running = !running;
  play.classList.toggle('running', running);
  play.textContent = running ? '暂停' : '继续对战';
  if (running) {
    previous = performance.now();
    frame = requestAnimationFrame(tick);
  } else {
    cancelAnimationFrame(frame);
  }
};
document.querySelector('#reset').onclick = restart;
restart();
