const summon = {
  interval: 3, // 秒
  maxActive: 4,
  hpPercent: 22,
  statPercent: 100, // 攻击力、移动速度、碰撞力度
  avatars: ['pink.webp', 'blue.webp', 'gold.webp'],
};

export default {
  tier: 'B',
  id: 'moying', name: '陌影', color: '#ff5575',
  role: '召唤消耗',
  summon,
  skillName: '莺燕助阵',
  skillDescription: `每 ${summon.interval} 秒召唤一只莺燕，每位陌影最多同时拥有 ${summon.maxActive} 只。莺燕只会普攻，继承陌影 ${summon.hpPercent}% 的最大生命值和 ${summon.statPercent}% 的其他属性。陌影阵亡后，莺燕仍会继续战斗。`,
  maxHp: 85,
  attack: 13,
  moveSpeed: 0.5, // 初始速度，每秒移动的擂台宽度比例
  collisionForce: 1, // 相对碰撞力度，越大越难被撞开
};
