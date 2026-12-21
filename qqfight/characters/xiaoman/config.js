const bite = {
  hits: 5,
  interval: 0.4, // 秒，持续时间 = 次数 × 间隔
  damagePercent: 25, // 每段按自身攻击力计算
  healPercent: 20, // 按目标实际损失的血量计算
};

export default {
  tier: 'B',
  id: 'xiaoman', name: '小满', color: '#30e4ea',
  role: '近战控制',
  bite,
  skillName: '撕咬',
  skillDescription: `撞上敌人时将其咬住，拖行 ${bite.hits * bite.interval} 秒。每 ${bite.interval} 秒撕咬一次，共 ${bite.hits} 次。每次造成攻击力 ${bite.damagePercent}% 的伤害，并将实际伤害的 ${bite.healPercent}% 转化为自身生命值。`,
  maxHp: 100,
  attack: 16,
  moveSpeed: 1.1, // 初始速度，每秒移动的擂台宽度比例
  collisionForce: 1, // 相对碰撞力度，越大越难被撞开
};
