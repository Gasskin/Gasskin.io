// Positions and velocities use the side of the square as one unit.
export function reset(balls) {
  const count = balls.length;
  const radius = Math.min(0.064, 0.26 * Math.sin(Math.PI / count));
  balls.forEach((ball, i) => {
    const angle = 0.58 + i * Math.PI * 2 / count;
    const direction = angle - 0.13 + 0.06 * Math.sin(i);
    Object.assign(ball, {
      radius,
      hp: ball.maxHp,
      contacts: new Set(),
      x: 0.5 - 0.32 * Math.cos(angle),
      y: 0.5 - 0.32 * Math.sin(angle),
      vx: ball.moveSpeed * Math.cos(direction),
      vy: ball.moveSpeed * Math.sin(direction),
    });
  });
}

function reflect(ball) {
  for (const axis of ['x', 'y']) {
    const speed = 'v' + axis;
    if (ball[axis] < ball.radius) {
      ball[axis] = ball.radius;
      ball[speed] = Math.abs(ball[speed]);
    } else if (ball[axis] > 1 - ball.radius) {
      ball[axis] = 1 - ball.radius;
      ball[speed] = -Math.abs(ball[speed]);
    }
  }
}

export function step(balls, dt) {
  for (const ball of balls) {
    if (ball.hp <= 0) continue;
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    reflect(ball);
  }
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    for (let j = i + 1; a.hp > 0 && j < balls.length; j++) {
      const b = balls[j];
      if (a.team === b.team || b.hp <= 0) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      const overlap = a.radius + b.radius - distance;
      if (overlap <= 0) {
        a.contacts.delete(j);
        continue;
      }

      // 按相对力度分摊位移和反弹，切向速度不变。
      const nx = distance ? dx / distance : 1;
      const ny = distance ? dy / distance : 0;
      const shareA = b.collisionForce / (a.collisionForce + b.collisionForce);
      const shareB = 1 - shareA;
      a.x -= nx * overlap * shareA;
      a.y -= ny * overlap * shareA;
      b.x += nx * overlap * shareB;
      b.y += ny * overlap * shareB;
      const speed = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (speed > 0) {
        a.vx -= 2 * shareA * speed * nx;
        a.vy -= 2 * shareA * speed * ny;
        b.vx += 2 * shareB * speed * nx;
        b.vy += 2 * shareB * speed * ny;
        // 同一次接触只结算一次，分开后再次碰撞才扣血。
        if (!a.contacts.has(j)) {
          a.contacts.add(j);
          a.hp = Math.max(0, a.hp - b.attack);
          b.hp = Math.max(0, b.hp - a.attack);
        }
      }
      reflect(a);
      reflect(b);
    }
  }
}
