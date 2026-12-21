const splash = {
  interval: 1, // 秒
  duration: 8,
  damagePercent: 50,
  maxStacks: 5,
  bonusPercent: 30, // 每多一层，增加首层伤害的百分比
};

export default {
  tier: 'B',
  id: 'laotou', name: '老头', color: '#8ae5ff',
  role: '叠层消耗',
  splash,
  skillName: '噗噗冒水',
  skillDescription: `撞上敌人时使其冒水，持续 ${splash.duration} 秒，每 ${splash.interval} 秒造成相当于攻击力 ${splash.damagePercent}% 的伤害。再次碰撞会刷新持续时间并叠加一层，最多 ${splash.maxStacks} 层。每多一层，伤害增加首层伤害的 ${splash.bonusPercent}%。`,
  maxHp: 95,
  attack: 9.5,
  moveSpeed: 0.5,
  collisionForce: 1,
};
