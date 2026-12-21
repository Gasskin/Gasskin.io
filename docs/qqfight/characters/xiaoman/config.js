const bite = {
  hits: 5,
  interval: 0.4, // 秒，持续时间 = 次数 × 间隔
  damagePercent: 25, // 每段按自身攻击力计算
  healPercent: 50, // 按目标实际损失的血量计算
};

export default {
  id: 'xiaoman', name: '小满', color: '#30e4ea',
  bite,
  skillDescription: `撕咬目标，造成${bite.hits}次${bite.damagePercent}%攻击力的伤害，并恢复造成伤害${bite.healPercent}%的血量`,
  maxHp: 100,
  attack: 20,
  moveSpeed: 0.5, // 初始速度，每秒移动的擂台宽度比例
  collisionForce: 1, // 相对碰撞力度，越大越难被撞开
};
