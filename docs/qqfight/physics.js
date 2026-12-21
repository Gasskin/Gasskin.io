// Positions and velocities use the side of the square as one unit.
export function reset(balls) {
  const count = balls.length;
  const radius = Math.min(0.064, 0.26 * Math.sin(Math.PI / count));
  balls.forEach((ball, i) => {
    const angle = 0.58 + i * Math.PI * 2 / count;
    const direction = angle - 0.13 + 0.06 * Math.sin(i);
    Object.assign(ball, {
      radius,
      x: 0.5 - 0.32 * Math.cos(angle),
      y: 0.5 - 0.32 * Math.sin(angle),
      vx: 0.38 * Math.cos(direction),
      vy: 0.38 * Math.sin(direction),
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
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    reflect(ball);
  }
  for (let i = 0; i < balls.length; i++) {
    const a = balls[i];
    for (let j = i + 1; j < balls.length; j++) {
      const b = balls[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const distance = Math.hypot(dx, dy);
      const overlap = a.radius + b.radius - distance;
      if (overlap <= 0) continue;

      // Separate the pair, then exchange their normal velocities only if approaching.
      const nx = distance ? dx / distance : 1;
      const ny = distance ? dy / distance : 0;
      a.x -= nx * overlap / 2;
      a.y -= ny * overlap / 2;
      b.x += nx * overlap / 2;
      b.y += ny * overlap / 2;
      const speed = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
      if (speed > 0) {
        a.vx -= speed * nx;
        a.vy -= speed * ny;
        b.vx += speed * nx;
        b.vy += speed * ny;
      }
      reflect(a);
      reflect(b);
    }
  }
}
