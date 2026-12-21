// node qqfight/Readme/balance.mjs [每组单挑局数]
import { readdirSync } from 'node:fs';
import { reset, step } from '../physics.js';
import { applyTier } from '../tiers.js';

const rounds = Number(process.argv[2] ?? 100);
if (!Number.isSafeInteger(rounds) || rounds < 2 || rounds % 2) throw Error('局数应为正偶数');
const players = [];
for (const dir of readdirSync(new URL('../characters/', import.meta.url), { withFileTypes: true })) {
  if (dir.isDirectory()) players.push(applyTier((await import('../characters/' + dir.name + '/config.js')).default));
}
const stats = new Map(players.map(p => [p, { 单挑: [], 双人组队: [] }]));
const mean = values => values.reduce((a, b) => a + b, 0) / values.length;
const fixed = n => Number.isFinite(n) ? n.toFixed(1) : '—';
const dummy = { maxHp: 100, attack: 0, moveSpeed: .5, collisionForce: 1 };
const hz = 120;

// 仅本命令行进程使用固定随机序列。每个种子交换双方出生位置再打一次。
let seed;
Math.random = () => {
  seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
  return seed / 2 ** 32;
};
function fight(left, right, i) {
  seed = Math.imul(2131 + (i >> 1), 2654435761) >>> 0;
  const balls = [...left.map(p => ({ ...p, team: 0 })), ...right.map(p => ({ ...p, team: 1 }))];
  const target = right[0] === dummy && balls.at(-1);
  // 双人组队轮换队内站位，避免总是同一对角色对角出生。
  if (balls.length === 4) {
    if (i & 2) [balls[0], balls[1]] = [balls[1], balls[0]];
    if (i & 4) [balls[2], balls[3]] = [balls[3], balls[2]];
  }
  if (i % 2) balls.reverse();
  reset(balls);
  let first;
  for (let tick = 1; tick <= hz * 60; tick++) {
    step(balls, 1 / hz);
    if (target && target.hp < target.maxHp) first ??= tick / hz;
    let alive = 0;
    for (let j = balls.length - 1; j >= 0; j--) {
      const b = balls[j];
      if (b.hp) alive |= 1 << b.team;
      else if (b.id === 'yingyan') balls.splice(j, 1);
    }
    if (alive !== 3) return { score: alive === 1 ? 1 : alive === 2 ? 0 : .5, time: tick / hz, first };
  }
  return { score: .5, timeout: true, first };
}

// 无间断单目标基准。随机替代攻击按剩余生命逐档求期望命中次数，计入尾击溢出。
function sustained(p) {
  const skill = p.bite || p.burn || p.candy;
  if (!skill) return { 持续DPS: '—', 持续击杀秒: '—' };
  const hit = percent => Math.round(Math.round(p.attack * 10) * percent / 100);
  const normal = hit(skill.damagePercent ?? 100);
  const special = hit(skill.chocolateDamagePercent ?? 100);
  const chance = (skill.chocolateChance ?? 0) / 100;
  const shots = [0];
  for (let hp = 1; hp <= dummy.maxHp * 10; hp++) {
    shots[hp] = 1 + (1 - chance) * shots[Math.max(0, hp - normal)] + chance * shots[Math.max(0, hp - special)];
  }
  return {
    持续DPS: fixed((normal * (1 - chance) + special * chance) / 10 / skill.interval),
    持续击杀秒: fixed((shots.at(-1) - 1) * skill.interval),
  };
}

const pairs = players.flatMap((a, i) => players.slice(i + 1).map(b => [a, b]));
const teams = [];
for (const [i, a] of pairs.entries()) {
  for (const b of pairs.slice(i + 1)) {
    if (!b.some(p => a.includes(p))) teams.push([a, b]);
  }
}
function tournament(mode, matches, count) {
  let timeouts = 0, draws = 0;
  for (const [a, b] of matches) {
    for (let i = 0; i < count; i++) {
      const result = fight(a, b, i);
      if (result.timeout) timeouts++;
      else if (result.score === .5) draws++;
      for (const p of a) stats.get(p)[mode].push(result.score);
      for (const p of b) stats.get(p)[mode].push(1 - result.score);
    }
  }
  console.log(mode, matches.length * count, '局，平局', draws, '局，60 秒未决', timeouts, '局');
}
tournament('单挑', pairs.map(([a, b]) => [[a], [b]]), rounds);
tournament('双人组队', teams, 2 * Math.ceil(rounds / 20));
console.table(players.map(p => {
  const runs = Array.from({ length: rounds }, (_, i) => fight([p], [dummy], i));
  const kills = runs.filter(r => r.score === 1);
  const scores = stats.get(p);
  return {
    角色: p.name, 档位: p.tier, ...sustained(p),
    移动靶击杀数: kills.length + '/' + rounds,
    等待首伤秒: fixed(mean(kills.map(r => r.first))),
    首伤至击杀秒: fixed(mean(kills.map(r => r.time - r.first))),
    单挑得分率: fixed(100 * mean(scores.单挑)), 组队得分率: fixed(100 * mean(scores.双人组队)),
  };
}));
