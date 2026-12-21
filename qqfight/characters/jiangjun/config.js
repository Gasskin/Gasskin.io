const water = {
  duration: 2, // 每段水流保留的秒数
  slowPercent: 65,
  interval: 0.5,
  damagePercent: 100,
  healPercent: 30,
};

export default {
  tier: 'B',
  id: 'jiangjun', name: '将军', color: '#3c96ff',
  role: '控场辅助',
  water,
  skillName: '踏浪',
  skillDescription: `移动时留下与自身等宽的水流，在 ${water.duration} 秒内逐渐消散。触水的敌人和友军减速 ${water.slowPercent}%。每在水中停留 ${water.interval} 秒，敌人受到将军攻击力 ${water.damagePercent}% 的伤害，友军回复相当于将军攻击力 ${water.healPercent}% 的生命值。将军免疫自己的水流。`,
  maxHp: 120,
  attack: 6,
  moveSpeed: 0.7,
  collisionForce: 1,
};
