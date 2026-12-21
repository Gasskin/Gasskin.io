// 配置始终保存 B 档基准，选人和模拟在载入时各换算一次。
export function applyTier(player) {
  const tier = player.tier ?? 'B';
  const percent = { A: 120, B: 100, C: 80 }[tier];
  if (!Number.isFinite(percent)) throw Error(player.id + ' 档位无效');
  // 刺猬的反伤取决于实际承伤。只调生命，避免同时放大多项收益。
  const stat = player.shell || !player.attack ? 'maxHp' : 'attack';
  return { ...player, tier, [stat]: Math.round(player[stat] * percent / 10) / 10 };
}
