const summon = {
  interval: 3, // 秒
  maxActive: 5,
  hpPercent: 30,
  statPercent: 100, // 攻击力、移动速度、碰撞力度
  avatars: ['pink.webp', 'blue.webp', 'gold.webp'],
};

export default {
  id: 'moying', name: '陌影', color: '#ff5575',
  summon,
  skillDescription: `每隔${summon.interval}秒召唤一只莺燕，每个陌影最多同时拥有${summon.maxActive}只。莺燕继承陌影${summon.hpPercent}%的最大生命值和${summon.statPercent}%的其他属性，只会普攻。`,
  maxHp: 100,
  attack: 10,
  moveSpeed: 0.5, // 初始速度，每秒移动的擂台宽度比例
  collisionForce: 1, // 相对碰撞力度，越大越难被撞开
};
