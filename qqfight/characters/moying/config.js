const summon = {
  interval: 3, // 秒
  inheritPercent: 30,
  avatars: ['pink.webp', 'blue.webp', 'gold.webp'],
};

export default {
  id: 'moying', name: '陌影', color: '#ff5575',
  summon,
  skillDescription: `每隔${summon.interval}秒召唤一只莺燕进行助战，莺燕继承${summon.inheritPercent}%的属性，只会普攻。`,
  maxHp: 100,
  attack: 10,
  moveSpeed: 0.5, // 初始速度，每秒移动的擂台宽度比例
  collisionForce: 1, // 相对碰撞力度，越大越难被撞开
};
