const candy = {
  interval: 1, // 秒
  speed: 1.5, // 每秒移动的擂台宽度比例
};

export default {
  id: 'zhuren', name: '主任', color: '#ffda49',
  candy,
  skillDescription: `糖：锁定最近的敌人，每${candy.interval}秒发射一颗追踪糖果，命中造成一次普攻伤害，不会击退目标。目标阵亡后重新锁定。`,
  maxHp: 100,
  attack: 3,
  moveSpeed: 0.5, // 初始速度，每秒移动的擂台宽度比例
  collisionForce: 1, // 相对碰撞力度，越大越难被撞开
};
