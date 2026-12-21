const shell = {
  passive: true,
  interval: 1, // 秒
  heal: 1,
  reflectPercent: 80,
};

export default {
  tier: 'B',
  id: 'ciwei', name: '刺猬', color: '#d89152',
  role: '反伤防守',
  shell,
  skillName: '荆棘甲（被动）',
  skillDescription: `每 ${shell.interval} 秒回复 ${shell.heal} 点生命值。受到伤害时，向伤害来源反弹实际损失生命值的 ${shell.reflectPercent}%。反弹伤害不会再次反弹。`,
  maxHp: 115,
  attack: 10,
  moveSpeed: 0.5,
  collisionForce: 1,
};
