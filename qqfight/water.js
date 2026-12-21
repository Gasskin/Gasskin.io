// 同速直线合成一段，转弯、变速或中断时另起一段。渲染与触水判定共用这条路线。
export function updateTrail(owner, dt, x, y) {
  const { trail, waterTime: start } = owner;
  const end = owner.waterTime = start + dt;
  const cutoff = end - owner.water.duration;
  while (trail.length && trail[0].end <= cutoff + 1e-9) trail.shift();
  const tail = trail[0];
  if (tail && tail.start < cutoff) {
    tail.x += tail.vx * (cutoff - tail.start);
    tail.y += tail.vy * (cutoff - tail.start);
    tail.start = cutoff;
  }
  if (!owner.hp || owner.heldBy || owner.knockback || (x === owner.x && y === owner.y)) return;
  const vx = (owner.x - x) / dt;
  const vy = (owner.y - y) / dt;
  let head = trail.at(-1);
  if (!head || head.end !== start || head.toX !== x || head.toY !== y ||
      Math.abs(head.vx - vx) > 1e-8 || Math.abs(head.vy - vy) > 1e-8) {
    head = { x, y, vx, vy, start };
    trail.push(head);
  }
  head.toX = owner.x;
  head.toY = owner.y;
  head.end = end;
}

export function touchesWater(owner, target) {
  const reach = owner.radius + target.radius;
  for (const line of owner.trail) {
    const dx = line.toX - line.x;
    const dy = line.toY - line.y;
    const x = target.x - line.x;
    const y = target.y - line.y;
    const t = Math.max(0, Math.min(1, (x * dx + y * dy) / (dx * dx + dy * dy)));
    if ((x - t * dx) ** 2 + (y - t * dy) ** 2 <= reach ** 2 + 1e-12) return true;
  }
  return false;
}

export function drawWater(ctx, owner) {
  const { radius, waterTime, water, trail } = owner;
  const team = owner.el.style.getPropertyValue('--team');
  for (const line of trail) {
    const dx = line.toX - line.x;
    const dy = line.toY - line.y;
    const length = Math.hypot(dx, dy) / radius;
    const fade = 1 - (waterTime - line.start) / water.duration;
    const strength = 1 - (waterTime - line.end) / water.duration;
    ctx.save();
    ctx.translate(line.x, line.y);
    ctx.rotate(Math.atan2(dy, dx));
    ctx.scale(radius, radius);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(length, 0);
    // 以队色标出水岸，水面从球后沿轨迹逐渐变淡。
    for (const [width, color] of [[2, team], [1.9, '#0964c5'], [1.5, '#0ebce8']]) {
      const gradient = ctx.createLinearGradient(0, 0, length, 0);
      gradient.addColorStop(0, `color-mix(in srgb, ${color} ${100 * fade}%, transparent)`);
      gradient.addColorStop(1, `color-mix(in srgb, ${color} ${100 * strength}%, transparent)`);
      ctx.strokeStyle = gradient;
      ctx.lineWidth = width;
      ctx.stroke();
    }
    // 按战斗时间推动波纹，暂停时停在原处。
    ctx.strokeStyle = '#d4ffff';
    ctx.lineWidth = .055;
    const speed = Math.hypot(line.vx, line.vy) / radius;
    const offset = (line.start * speed + waterTime * 1.6) % 1.35;
    for (let x = 1.35 - offset; x < length; x += 1.35) {
      ctx.globalAlpha = .85 * (fade + (strength - fade) * x / length);
      ctx.beginPath();
      ctx.moveTo(x, -.68);
      ctx.quadraticCurveTo(x + .45, -.3, x + .22, .06);
      ctx.moveTo(x + .12, .26);
      ctx.quadraticCurveTo(x + .08, .52, x - .18, .68);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(x - .22, -.29, .07, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }
}

// 水珠跟随受击者，沿抛物线分批喷出。只读战斗时间，不产生水路或额外碰撞。
export function drawSplash(ctx, ball) {
  const { elapsed, stacks } = ball.soaked;
  ctx.save();
  ctx.translate(ball.x, ball.y);
  ctx.scale(ball.radius, ball.radius);
  ctx.lineCap = 'round';
  for (const side of [-1, 1]) {
    const pulse = .5 + .5 * Math.sin(elapsed * 11.3 + side);
    ctx.beginPath();
    ctx.moveTo(0, -.9);
    ctx.quadraticCurveTo(side * .17, -1.25 - pulse * .55, side * (.32 + pulse * .22), -1.22 - pulse * .32);
    ctx.lineWidth = .16;
    ctx.strokeStyle = '#118bdd';
    ctx.stroke();
    ctx.lineWidth = .075;
    ctx.strokeStyle = '#9dfaff';
    ctx.stroke();
  }
  for (let i = 0; i < 5 + stacks; i++) {
    const t = (elapsed * 1.8 + i * .39) % 1;
    const side = i % 2 ? -1 : 1;
    const spread = .45 + (i * .71) % 1.25;
    const height = .75 + (i * .37) % .65;
    const x = side * (.25 + t * spread);
    const y = -.83 - 4 * height * t * (1 - t);
    const size = .08 + .055 * (1 - t);
    ctx.globalAlpha = Math.min(1, 4 * (1 - t));
    const tail = Math.max(0, t - .12);
    ctx.beginPath();
    ctx.moveTo(side * (.25 + tail * spread), -.83 - 4 * height * tail * (1 - tail));
    ctx.lineTo(x, y);
    ctx.lineWidth = size;
    ctx.strokeStyle = '#40caff';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(x, y, size, 0, Math.PI * 2);
    ctx.fillStyle = '#1ebaff';
    ctx.fill();
    ctx.lineWidth = .035;
    ctx.strokeStyle = '#c7fbff';
    ctx.stroke();
    ctx.fillStyle = 'white';
    ctx.beginPath();
    ctx.arc(x - size * .28, y - size * .35, size * .38, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
