import { touchesWater } from './water.js';

// 每个出场实例独立抽签，优先级一局内不变，不改变队伍和出生位置的顺序。
export function resetCombat(balls) {
  const priorities = balls.map((_, i) => i + 1);
  for (let i = priorities.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [priorities[i], priorities[j]] = [priorities[j], priorities[i]];
  }
  balls.forEach((ball, i) => {
    ball.skillPriority = priorities[i];
    ball.hp = ball.maxHp;
    ball.biting = null;
    ball.heldBy = null;
    ball.knockback = null;
    ball.skillTime = 0;
    ball.slowPercent = 0;
    ball.soaked = null;
    if (ball.shell) ball.flare = 0;
    if (ball.water) {
      ball.trail = [];
      ball.waterTime = 0;
      ball.wetTime = new WeakMap();
    }
    if (ball.candy) {
      ball.locked = null;
      ball.shots = [];
    }
  });
}

// 伤害与回复按 0.1 结算。返回实际扣除的血量（单位为 0.1），溢出伤害不计入吸血。
function damage(target, attack, percent = 100, knockback) {
  const hp = Math.round(target.hp * 10);
  const lost = Math.min(hp, Math.round(Math.round(attack * 10) * percent / 100));
  target.hp = (hp - lost) / 10;
  if (!target.hp || knockback) {
    if (target.biting) release(target);
    if (target.heldBy) release(target.heldBy);
  }
  if (target.hp && knockback) target.knockback = knockback;
  return lost;
}

function heal(target, tenths) {
  target.hp = Math.min(target.maxHp, (Math.round(target.hp * 10) + Math.round(tenths)) / 10);
}

function release(owner) {
  const { target } = owner.biting;
  target.heldBy = null;
  owner.biting = null;
}

function strike(owner, target, percent, knockback) {
  const lost = damage(target, owner.attack, percent, knockback);
  if (target.shell && lost) {
    target.flare = 1;
    // 反弹只扣血，不再经过 strike，避免两个刺猬相互无限反弹。
    if (owner.hp && !owner.knockback) damage(owner, lost / 10, target.shell.reflectPercent);
  }
  return lost;
}

function trigger(owner, target) {
  if (!owner.hp || !target.hp || owner.knockback || target.knockback) return;
  if (owner.biting || owner.heldBy || owner.summon || owner.candy || owner.burn || owner.water || owner.shell) return;
  if (owner.splash) {
    // 每个目标共用一个冒水计时器。重撞刷新持续时间，不推迟下一跳。
    const state = target.soaked ??= { elapsed: 0, hits: 0, stacks: 0 };
    state.owner = owner;
    state.stacks = Math.min(state.stacks + 1, owner.splash.maxStacks);
    state.expires = state.elapsed + owner.splash.duration;
    return;
  }
  if (!owner.bite) return strike(owner, target);
  if (target.heldBy || target.biting) return;
  owner.biting = {
    target, elapsed: 0, hits: 0,
    dx: target.x - owner.x, dy: target.y - owner.y,
  };
  target.heldBy = owner;
}

export function resolveContacts(actions) {
  // 同一步内先结算普攻和冒水，再施加撕咬。同类按开局优先级执行。
  actions.sort((a, b) => Number(!!a.owner.bite) - Number(!!b.owner.bite)
    || b.owner.skillPriority - a.owner.skillPriority);
  for (const { owner, target } of actions) trigger(owner, target);
}

export function advanceBites(balls, dt) {
  for (const owner of balls) {
    const state = owner.biting;
    if (!state) continue;
    const { target } = state;
    const { hits, interval, damagePercent, healPercent } = owner.bite;
    state.elapsed += dt;
    while (owner.hp > 0 && target.hp > 0 && state.hits < hits && state.elapsed + 1e-9 >= (state.hits + 1) * interval) {
      const lost = strike(owner, target, damagePercent);
      if (owner.hp) heal(owner, lost * healPercent / 100);
      state.hits++;
    }
    if (owner.biting && state.hits >= hits) release(owner);
  }
}

function summonBird(owner) {
  const { hpPercent, statPercent, avatars } = owner.summon;
  const inherit = (value, percent = statPercent) => Math.round(value * percent / 10) / 10;
  const maxHp = inherit(owner.maxHp, hpPercent);
  const moveSpeed = inherit(owner.moveSpeed);
  const angle = Math.random() * 2 * Math.PI;
  const radius = owner.radius * 0.65;
  // 朝场地中心一侧出现，避免在八边形边界外出生。
  const towardCenter = Math.atan2(0.5 - owner.y, 0.5 - owner.x);
  return {
    id: 'yingyan', name: '莺燕', color: owner.color, team: owner.team, summoner: owner,
    avatar: 'characters/' + owner.id + '/' + avatars[Math.floor(Math.random() * avatars.length)],
    maxHp, hp: maxHp, attack: inherit(owner.attack), moveSpeed,
    collisionForce: inherit(owner.collisionForce), skillPriority: Math.random(),
    radius, contacts: new WeakSet(),
    x: owner.x + (owner.radius + radius) * Math.cos(towardCenter),
    y: owner.y + (owner.radius + radius) * Math.sin(towardCenter),
    vx: moveSpeed * Math.cos(angle), vy: moveSpeed * Math.sin(angle),
  };
}

function fireCandy(owner, balls) {
  if (!owner.locked?.hp || owner.locked.knockback) {
    let nearest = Infinity;
    owner.locked = null;
    for (const enemy of balls) {
      if (!enemy.hp || enemy.knockback || enemy.team === owner.team) continue;
      const distance = Math.hypot(enemy.x - owner.x, enemy.y - owner.y);
      if (distance < nearest) {
        owner.locked = enemy;
        nearest = distance;
      }
    }
  }
  if (!owner.locked) return;
  const chocolate = Math.random() * 100 < owner.candy.chocolateChance;
  owner.shots.push({ x: owner.x, y: owner.y, target: owner.locked, chocolate });
}

// 糖果只追踪发射时锁定的目标，不参与小球碰撞或反弹。
function advanceCandy(owner, dt) {
  const travel = owner.candy.speed * dt;
  for (let i = owner.shots.length - 1; i >= 0; i--) {
    const shot = owner.shots[i];
    const target = shot.target;
    const dx = target.x - shot.x;
    const dy = target.y - shot.y;
    const distance = Math.hypot(dx, dy);
    if (!target.hp || target.knockback) {
      owner.shots.splice(i, 1);
    } else if (distance <= target.radius + travel) {
      if (shot.chocolate) {
        const { chocolateDamagePercent, knockbackForce } = owner.candy;
        const angle = distance ? Math.atan2(dy, dx) : Math.atan2(target.y - owner.y, target.x - owner.x);
        strike(owner, target, chocolateDamagePercent, {
          vx: knockbackForce * Math.cos(angle), vy: knockbackForce * Math.sin(angle),
        });
      } else strike(owner, target);
      owner.shots.splice(i, 1);
    } else {
      shot.x += travel * dx / distance;
      shot.y += travel * dy / distance;
    }
  }
}

function advanceSplash(target, dt) {
  const state = target.soaked;
  const { interval, damagePercent, bonusPercent } = state.owner.splash;
  state.elapsed += dt;
  if (state.elapsed + 1e-9 >= (state.hits + 1) * interval) {
    state.hits++;
    if (!target.knockback) {
      const percent = damagePercent * (100 + (state.stacks - 1) * bonusPercent) / 100;
      strike(state.owner, target, percent);
    }
  }
  if (!target.hp || state.elapsed + 1e-9 >= state.expires) target.soaked = null;
}

function applyWater(owner, balls, dt) {
  const { slowPercent, interval, damagePercent, healPercent } = owner.water;
  for (const target of balls) {
    if (target === owner) continue;
    if (!target.hp || target.knockback || !touchesWater(owner, target)) {
      owner.wetTime.delete(target);
      continue;
    }
    target.slowPercent = Math.max(target.slowPercent || 0, slowPercent);
    let elapsed = (owner.wetTime.get(target) || 0) + dt;
    if (elapsed + 1e-9 >= interval) {
      elapsed -= interval;
      if (target.team === owner.team) heal(target, Math.round(owner.attack * 10) * healPercent / 100);
      else strike(owner, target, damagePercent);
    }
    owner.wetTime.set(target, elapsed);
  }
}

export function advanceSkills(balls, dt) {
  // 先结算已发射的糖果，避免本步被击退的角色因遍历顺序不同而触发主动技能。
  for (const owner of balls) {
    if (owner.shots?.length) advanceCandy(owner, dt);
  }
  for (const target of balls) {
    if (target.hp && target.soaked) advanceSplash(target, dt);
  }
  const ready = [];
  for (const owner of balls) {
    owner.slowPercent = 0;
    if (owner.shell) owner.flare = Math.max(0, owner.flare - dt / .28);
    // 已经留下的水流独立消退，施放者阵亡或被控制不影响它。
    if (owner.water) {
      ready.push(owner);
      continue;
    }
    const skill = owner.summon || owner.candy || owner.burn || owner.shell;
    if (!skill || !owner.hp) continue;
    if (!skill.passive && (owner.heldBy || owner.knockback)) continue;
    owner.skillTime += dt;
    if (owner.skillTime + 1e-9 >= skill.interval) {
      owner.skillTime -= skill.interval;
      ready.push(owner);
    }
  }
  ready.sort((a, b) => b.skillPriority - a.skillPriority);
  for (const owner of ready) {
    if (owner.water) {
      applyWater(owner, balls, dt);
      continue;
    }
    if (!owner.hp) continue;
    if (owner.shell) {
      heal(owner, owner.shell.heal * 10);
    } else if (owner.summon) {
      const active = balls.filter(ball => ball.summoner === owner && ball.hp > 0).length;
      if (active < owner.summon.maxActive) balls.push(summonBird(owner));
    } else if (owner.burn) {
      for (const enemy of balls) {
        if (!owner.hp) break;
        if (!enemy.hp || enemy.knockback || enemy.team === owner.team) continue;
        // 敌方球体与火圈相交即命中，莺燕按自身较小的半径计算。
        if (Math.hypot(enemy.x - owner.x, enemy.y - owner.y) <= owner.burnRadius + enemy.radius + 1e-9) {
          strike(owner, enemy, owner.burn.damagePercent);
        }
      }
    } else fireCandy(owner, balls);
  }
}
