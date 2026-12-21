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
  });
}

// 伤害与回复按 0.1 结算。返回实际扣除的血量（单位为 0.1），溢出伤害不计入吸血。
function damage(target, attack, percent = 100) {
  const hp = Math.round(target.hp * 10);
  const lost = Math.min(hp, Math.round(Math.round(attack * 10) * percent / 100));
  target.hp = (hp - lost) / 10;
  return lost;
}

function release(owner) {
  const { target } = owner.biting;
  target.heldBy = null;
  owner.biting = null;
}

function trigger(owner, target) {
  if (!owner.hp || !target.hp || owner.biting || owner.heldBy) return;
  if (!owner.bite) {
    damage(target, owner.attack);
    if (!target.hp) {
      if (target.biting) release(target);
      if (target.heldBy) release(target.heldBy);
    }
    return;
  }
  if (target.heldBy || target.biting) return;
  owner.biting = {
    target, elapsed: 0, hits: 0,
    dx: target.x - owner.x, dy: target.y - owner.y,
  };
  target.heldBy = owner;
}

export function resolveContacts(actions) {
  // 同一步内先结算瞬发普攻，再施加撕咬。同类按开局优先级执行，不依赖碰撞遍历顺序。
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
      const lost = damage(target, owner.attack, damagePercent);
      const heal = Math.round(lost * healPercent / 100);
      owner.hp = Math.min(owner.maxHp, (Math.round(owner.hp * 10) + heal) / 10);
      state.hits++;
    }
    if (!owner.hp || !target.hp || state.hits >= hits) release(owner);
  }
}
