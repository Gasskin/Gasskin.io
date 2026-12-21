const candy = {
  interval: 0.5, // 秒
  speed: 1.5, // 每秒移动的擂台宽度比例
  chocolateChance: 13, // 每次发射独立判定，单位 %
  chocolateDamagePercent: 600,
  knockbackForce: 5,
};

export default {
  tier: 'B',
  id: 'zhuren', name: '主任', color: '#ffda49',
  role: '远程输出',
  candy,
  skillName: '糖',
  skillDescription: `锁定最近的敌人，每 ${candy.interval} 秒发射一颗追踪糖果，造成一次普攻伤害。每次发射有 ${candy.chocolateChance}% 的概率改为巧克力，造成攻击力 ${candy.chocolateDamagePercent}% 的伤害，并以 ${candy.knockbackForce} 点力度击退目标。`,
  maxHp: 90,
  attack: 3,
  moveSpeed: 1.1, // 初始速度，每秒移动的擂台宽度比例
  collisionForce: 1, // 相对碰撞力度，越大越难被撞开
};
