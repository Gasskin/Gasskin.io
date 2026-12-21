import { resetCombat, resolveContacts, advanceBites, advanceSkills } from './combat.js?v=quills';
import { updateTrail } from './water.js';

// 击退力度作为初速度，单位为擂台宽度/秒。普通移动不受这两项衰减影响。
const knockbackFriction = 4;
const knockbackWallRetention = 0.9;

// 以擂台对边间距为 1，八条边的外法线每隔 45°，内切圆半径为 0.5。
const walls = Array.from({ length: 8 }, (_, i) => {
  const angle = i * Math.PI / 4;
  return { nx: Math.cos(angle), ny: Math.sin(angle) };
});

export function reset(balls) {
  while (balls.at(-1)?.id === 'yingyan') balls.pop();
  resetCombat(balls);
  const count = balls.length;
  const radius = Math.min(0.064, 0.26 * Math.sin(Math.PI / count));
  balls.forEach((ball, i) => {
    const angle = 0.58 + i * Math.PI * 2 / count;
    const direction = Math.random() * Math.PI * 2;
    // 普通小球直径为 1 米，火圈和碰撞判定共用同一比例。
    if (ball.burn) ball.burnRadius = 2 * radius * ball.burn.radius;
    Object.assign(ball, {
      radius,
      contacts: new WeakSet(),
      x: 0.5 - 0.32 * Math.cos(angle),
      y: 0.5 - 0.32 * Math.sin(angle),
      vx: ball.moveSpeed * Math.cos(direction),
      vy: ball.moveSpeed * Math.sin(direction),
    });
  });
}

function reflect(ball) {
  const bite = ball.biting;
  const velocity = ball.knockback || ball;
  for (const { nx, ny } of walls) {
    const distance = (ball.x - 0.5) * nx + (ball.y - 0.5) * ny;
    // 咬住期间两球作为整体反弹，离墙更近的球先接触边界。
    const extra = bite ? Math.max(0, bite.dx * nx + bite.dy * ny) : 0;
    const overlap = distance + ball.radius + extra - 0.5;
    if (overlap <= 0) continue;
    const outward = velocity.vx * nx + velocity.vy * ny;
    // 击退时只衰减垂直墙面的速度，保留切向速度和本步反弹后的剩余位移。
    const rebound = ball.knockback && outward > 0 ? knockbackWallRetention : 0;
    ball.x -= overlap * (1 + rebound) * nx;
    ball.y -= overlap * (1 + rebound) * ny;
    if (outward > 0) {
      const impulse = (ball.knockback ? 1 + rebound : 2) * outward;
      velocity.vx -= impulse * nx;
      velocity.vy -= impulse * ny;
    }
  }
  if (bite) {
    bite.target.x = ball.x + bite.dx;
    bite.target.y = ball.y + bite.dy;
  }
}

export function step(balls, dt) {
  for (const ball of balls) {
    const { x, y } = ball;
    if (ball.hp <= 0 || ball.heldBy) {
      if (ball.water) updateTrail(ball, dt, x, y);
      continue;
    }
    // 击退速度独立衰减到零，下一步恢复受击前的移动速度与方向。
    if (ball.knockback && !ball.knockback.vx && !ball.knockback.vy) ball.knockback = null;
    const velocity = ball.knockback || ball;
    // 减速只影响本步位移，不修改原始速度，也不影响击退表演。
    const moveTime = ball.knockback ? dt : dt * (1 - (ball.slowPercent || 0) / 100);
    ball.x += velocity.vx * moveTime;
    ball.y += velocity.vy * moveTime;
    reflect(ball);
    if (ball.water) updateTrail(ball, dt, x, y);
    if (ball.knockback) {
      const speed = Math.hypot(velocity.vx, velocity.vy);
      // 高速时阻力较大，接近停下时缓慢收尾。
      const remaining = Math.max(0, 1 - (knockbackFriction + .8 * speed) * dt / speed);
      velocity.vx *= remaining;
      velocity.vy *= remaining;
    }
  }
  // 已经跟随完本步的目标才推进撕咬计时。本步新触发的技能从下一步开始计时。
  advanceSkills(balls, dt);
  advanceBites(balls, dt);
  const actions = [];
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    for (let j = i + 1; a.hp > 0 && j < balls.length; j++) {
      const b = balls[j];
      if (a.team === b.team || b.hp <= 0) continue;
      if (a.knockback || b.knockback) {
        a.contacts.delete(b);
        continue;
      }
      const bodyA = a.heldBy || a;
      const bodyB = b.heldBy || b;
      if (bodyA === bodyB) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      const overlap = a.radius + b.radius - distance;
      if (overlap <= 0) {
        a.contacts.delete(b);
        continue;
      }

      // 按相对力度分摊位移和反弹，切向速度不变。
      const nx = distance ? dx / distance : 1;
      const ny = distance ? dy / distance : 0;
      const shareA = b.collisionForce / (a.collisionForce + b.collisionForce);
      const shareB = 1 - shareA;
      bodyA.x -= nx * overlap * shareA;
      bodyA.y -= ny * overlap * shareA;
      bodyB.x += nx * overlap * shareB;
      bodyB.y += ny * overlap * shareB;
      const speed = (bodyA.vx - bodyB.vx) * nx + (bodyA.vy - bodyB.vy) * ny;
      if (speed > 0) {
        bodyA.vx -= 2 * shareA * speed * nx;
        bodyA.vy -= 2 * shareA * speed * ny;
        bodyB.vx += 2 * shareB * speed * nx;
        bodyB.vy += 2 * shareB * speed * ny;
        if (!a.contacts.has(b)) {
          a.contacts.add(b);
          actions.push({ owner: a, target: b }, { owner: b, target: a });
        }
      }
      reflect(bodyA);
      reflect(bodyB);
    }
  }
  if (actions.length) resolveContacts(actions);
}
