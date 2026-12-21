const burn = {
  passive: true,
  radius: 2.5, // 米，普通小球直径为 1 米
  interval: 0.5, // 秒
  damagePercent: 50,
};

export default {
  tier: 'B',
  id: 'erciyuan', name: '二次元', color: '#ff803d',
  role: '范围输出',
  burn,
  skillName: '燃烧领域（被动）',
  skillDescription: `周身燃起半径 ${burn.radius} 米的火圈，每 ${burn.interval} 秒对触及火圈的所有敌人造成相当于自身攻击力 ${burn.damagePercent}% 的伤害。即使被咬住或击退，火圈也会随自身移动，持续灼烧。`,
  maxHp: 95,
  attack: 10,
  moveSpeed: 0.5,
  collisionForce: 1,
};
