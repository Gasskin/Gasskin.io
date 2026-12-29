const side = 4;
const dailyLimit = 10;
const daysPerOrder = 5;
const orders = [
  {goal:   85, rows: 3, cols: 3, weights: [60, 30, 10,  0,  0]},
  {goal:  400, rows: 3, cols: 4, weights: [40, 30, 25,  5,  0]},
  {goal:  700, rows: 4, cols: 4, weights: [20, 20, 32, 19,  9]},
  {goal: 1000, rows: 4, cols: 4, weights: [15, 15, 30, 28, 12]}
];

const keywords = {
  收获: '点「下一天」后按选中顺序结算，每株每天限一次。上一次和下一次只看本轮。',
  本轮: `每轮从第 1 次收获重新计数。第 ${daysPerOrder + 1} 天起每天最多两轮，合计最多收获 ${dailyLimit} 株。`,
  成熟: '生长天数减到 0 就能收获。收获后通常次日再次成熟，西瓜需要两天。',
  催熟: '缩短生长时间，提前成熟的蔬果当天就能收获。今天已收获过的蔬果不能催熟。',
  相邻: '两块地共用一条边就算相邻。只在角上接触不算。',
  接力: '本轮连续两次收获的蔬果相邻且品种不同，算接力 1 步。同品种或不相邻时，连续步数归零。',
  复售: '按指定蔬果的售价再获得一次收入，半价时舍去小数。复售不算新的收获。',
  留田: '当天收获结束时，只统计留在田里且已成熟的蔬果。',
  收工奖励: '当天收获结束后额外获得的金币，不参与满篮翻倍或复售。',
  满篮: '本轮收获至少 5 株，整轮售价和复售收入合计翻倍一次。收获的蔬果中有椰子时，只需 4 株。',
  交单日: `每 ${daysPerOrder} 天结算一张订单，当天收入也计入本单。达标后保留蔬果，下一单从 0 金币开始。`
};

// 按两张贴纸图的行列排列。关键词和提醒字自动着色，b 标记效果数值。
const crops = {
  pepper:      {name: '辣椒', grade: 1, price: 2, skill: '收获时，下一次收获的售价 <b>×2</b>。'},
  cabbage:     {name: '白菜', grade: 1, price: 5, skill: '每次收获后，基础售价永久 <b>+2</b>。'},
  carrot:      {name: '胡萝卜', grade: 1, price: 4, skill: '收获时，为相邻的蔬果催熟 <b>1 天</b>。'},
  melon:       {name: '西瓜', grade: 1, price: 12, wait: 2, skill: '成熟后每留田 1 晚，售价 <b>+10</b>，最多 <b>+20</b>。'},
  corn:        {name: '玉米', grade: 1, price: 3, skill: '本轮每多收获 1 株玉米，所有玉米的售价 <b>+3</b>。'},
  garlic:      {name: '大蒜', grade: 1, price: 2, skill: '收获时，按全价复售上一次收获的蔬果。'},

  strawberry:  {name: '草莓', grade: 1, price: 3, skill: '若与上一次收获的蔬果相邻，售价 <b>+6</b>。'},
  banana:      {name: '香蕉', grade: 1, price: 3, skill: '首次收获这株香蕉时，售价 <b>+4</b>。'},
  orange:      {name: '橙子', grade: 3, price: 6, wait: 1, skill: '若本轮只收获 1 至 3 株且橙子排在最后，售价 <b>+12</b>。'},
  cherry:      {name: '樱桃', grade: 1, price: 3, skill: '本轮已有收获时，按半价复售最先收获的蔬果，最多 <b>+12</b>。'},
  pear:        {name: '梨', grade: 2, price: 4, skill: '若当天有收获且有成熟的梨留田，收工奖励 <b>+2</b>。每天限 1 次。'},
  lemon:       {name: '柠檬', grade: 2, price: 3, skill: '收获时，下一次收获的售价 <b>+2</b>。'},

  plum:        {name: '李子', grade: 2, price: 6, skill: '被复售后，收工奖励 <b>+6</b>。每株每天限 1 次。'},
  date:        {name: '红枣', grade: 2, price: 3, skill: '交单日收获时，售价 <b>+10</b>。'},
  lychee:      {name: '荔枝', grade: 3, price: 6, wait: 1, skill: '被复售后，基础售价永久 <b>+3</b>，最高 <b>15</b>。每株每天限 1 次。'},
  longan:      {name: '龙眼', grade: 3, price: 4, skill: '本轮已收获至少 2 株时，按半价复售最近两次收获的蔬果，每株最多 <b>+8</b>。'},
  passion:     {name: '百香果', grade: 3, price: 5, skill: '收获时，若已连续接力至少 2 步，售价 <b>+12</b>。'},
  bell:        {name: '彩椒', grade: 2, price: 4, skill: '从本轮第 3 次收获起，彩椒的售价 <b>+5</b>。'},

  persimmon:   {name: '柿子', grade: 2, price: 4, skill: '成熟后留田 1 晚，售价变为 <b>12</b>。收获后重置。'},
  fig:         {name: '无花果', grade: 4, price: 4, skill: '每有 1 株成熟蔬果留田，收工奖励 <b>+4</b>，最多 <b>+12</b>。'},
  kumquat:     {name: '金桔', grade: 5, price: 5, skill: '按本轮复售过的最高售价计算，收工奖励为该售价的 <b>2 倍</b>，最多 <b>+96</b>。'},
  pomelo:      {name: '柚子', grade: 4, price: 4, skill: '若柚子不在本轮首尾，上一次收获和下一次收获的售价各 <b>+2</b>。'},
  mango:       {name: '芒果', grade: 4, price: 5, skill: '本轮每换 1 次品种，芒果的售价 <b>+3</b>，最多 <b>+15</b>。'},
  coconut:     {name: '椰子', grade: 4, price: 2, skill: '若本轮收获的蔬果中有椰子，满篮只需 <b>4 株</b>。'},

  pineapple:   {name: '菠萝', grade: 5, price: 5, skill: '本轮只收获 3 株且品种各异时，收工奖励为最后一次收获的售价 <b>×4</b>，最多 <b>+144</b>。'},
  dragon:      {name: '火龙果', grade: 5, price: 5, skill: '按本轮最长接力计算，收工奖励每步 <b>+24</b>，最多 <b>+120</b>。'},
  pomegranate: {name: '石榴', grade: 4, price: 5, skill: '本轮每复售 1 种蔬果，石榴的售价 <b>+6</b>，最多 <b>+18</b>。'},
  bayberry:    {name: '杨梅', grade: 5, price: 5, skill: '本轮每复售 1 种蔬果，收工奖励 <b>+32</b>，最多 <b>+128</b>。'}
};
const fruitTypes = Object.keys(crops).slice(6);
const grades = [1, 2, 3, 4, 5].map(g => Object.keys(crops).filter(t => crops[t].grade === g));

function drawSeeds(order) {
  const hand = [];
  while (hand.length < 3) {
    let roll = Math.random() * 100;
    const grade = order.weights.findIndex(weight => (roll -= weight) < 0);
    const pool = grades[grade].filter(t => !hand.includes(t));
    hand.push(pool[Math.floor(Math.random() * pool.length)]);
  }
  return hand;
}

function plant(type) {
  const p = {type, price: crops[type].price, wait: crops[type].wait || 0};
  if (type === 'banana') p.price += 4;
  return p;
}

function neighbors(i) {
  return [i - side, i + side, i - 1, i + 1].filter(j =>
    j >= 0 && j < side * side && Math.abs(i % side - j % side) <= 1);
}

function morning(field) {
  for (const p of field) {
    if (!p) continue;
    if (p.wait) p.wait--;
    else if (p.type === 'melon') p.price = Math.min(32, p.price + 10);
    else if (p.type === 'persimmon') p.price = 12;
  }
}

// 先按时间顺序重放催熟。修改前一轮时，只移除后面失去成熟条件的菜。
function harvest(field, routes, day) {
  const next = field.map(p => p && {...p});
  const picked = new Set(), growth = [];
  const rounds = Array.from({length: day > daysPerOrder ? 2 : 1}, (_, k) => {
    const route = [];
    for (const i of routes[k] || []) {
      if (picked.size === dailyLimit) break;
      const p = next[i];
      if (!p || p.wait || picked.has(i)) continue;
      picked.add(i);
      route.push(i);
      p.wait = p.type === 'melon' ? 2 : 1;
      if (p.type === 'carrot') {
        for (const j of neighbors(i)) {
          if (next[j]?.wait && !picked.has(j)) {
            next[j].wait--;
            (growth[i] ??= []).push(j);
          }
        }
      }
    }
    // 回到第一轮时，不能提前选到第二轮才催熟的菜。
    return {route, wait: next.map(p => p?.wait)};
  });

  const left = next.filter(p => p?.wait === 0);
  const pear = picked.size && left.some(p => p.type === 'pear') ? 2 : 0;
  let total = pear;
  for (const r of rounds) {
    Object.assign(r, scoreRound(next, r.route, day, left.length));
    total += r.total;
  }
  return {next, rounds, growth, count: picked.size, pear, total};
}

// 首尾、接力、复售和满篮按轮计算，留熟数量看全天最后的田地。
function scoreRound(next, route, day, leftCount) {
  const types = route.map(i => next[i].type);
  const count = route.length;
  const corn = types.filter(t => t === 'corn').length;
  const income = [], prices = [], links = [], rewards = [];
  const echoes = types.map((type, n) => {
    if (type === 'garlic' && n) return [n - 1];
    if (type === 'cherry' && n) return [0];
    if (type === 'longan' && n >= 2) return [n - 2, n - 1];
    return [];
  });
  const sold = new Set(echoes.flat());
  const varieties = new Set([...sold].map(n => types[n])).size;
  const adds = route.map(() => 0);
  let changes = 0;
  for (let n = 0; n < count; n++) {
    const change = n > 0 && types[n] !== types[n - 1];
    if (change) changes++;
    links[n] = change && neighbors(route[n]).includes(route[n - 1]) ? links[n - 1] + 1 : 0;
    if (types[n] === 'lemon' && n + 1 < count) adds[n + 1] += 2;
    if (types[n] === 'pomelo' && n > 0 && n + 1 < count) {
      adds[n - 1] += 2;
      adds[n + 1] += 2;
    }
  }

  let subtotal = 0;
  route.forEach((i, n) => {
    const p = next[i];
    let price = p.price + adds[n];
    switch (p.type) {
      case 'corn': price += 3 * (corn - 1); break;
      case 'strawberry': if (n && neighbors(i).includes(route[n - 1])) price += 6; break;
      case 'orange': if (count <= 3 && n === count - 1) price += 12; break;
      case 'date': if (day % daysPerOrder === 0) price += 10; break;
      case 'bell': if (n >= 2) price += 5; break;
      case 'passion': if (links[n] >= 2) price += 12; break;
      case 'mango': price += 3 * Math.min(changes, 5); break;
      case 'pomegranate': price += 6 * Math.min(varieties, 3); break;
    }
    prices[n] = price * (types[n - 1] === 'pepper' ? 2 : 1);
    income[i] = prices[n];
    for (const from of echoes[n]) {
      income[i] += p.type === 'garlic' ? prices[from] :
        Math.min(Math.floor(prices[from] / 2), p.type === 'cherry' ? 12 : 8);
    }
    subtotal += income[i];
    if (p.type === 'cabbage') p.price += 2;
    if (p.type === 'lychee' && sold.has(n)) p.price = Math.min(15, p.price + 3);
    if (['melon', 'banana', 'persimmon'].includes(p.type)) p.price = crops[p.type].price;
  });

  // 日终奖励在满篮之后单独入账，不再参与翻倍或复售。
  types.forEach((type, n) => {
    let amount = 0;
    switch (type) {
      case 'plum': if (sold.has(n)) amount = 6; break;
      case 'fig': amount = Math.min(leftCount, 3) * 4; break;
      case 'kumquat': amount = Math.min(96, 2 * Math.max(0, ...[...sold].map(s => prices[s]))); break;
      case 'bayberry': amount = Math.min(4, varieties) * 32; break;
      case 'pineapple':
        if (count === 3 && new Set(types).size === 3) amount = Math.min(prices[2] * 4, 144);
        break;
      case 'dragon': amount = Math.min(5, Math.max(...links)) * 24; break;
    }
    if (amount) rewards.push({type, amount});
  });
  const multiplier = count >= 5 || (count === 4 && types.includes('coconut')) ? 2 : 1;
  const bonus = rewards.reduce((sum, r) => sum + r.amount, 0);
  return {income, prices, echoes, rewards, bonus, subtotal, multiplier,
    total: subtotal * multiplier + bonus};
}
