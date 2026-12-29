const side = 4;
const dailyLimit = 10;
const daysPerOrder = 5;
const orders = [
  {goal:   85, rows: 3, cols: 3, weights: [60, 30, 10,  0,  0]},
  {goal:  400, rows: 3, cols: 4, weights: [40, 30, 25,  5,  0]},
  {goal:  700, rows: 4, cols: 4, weights: [20, 20, 32, 19,  9]},
  {goal: 1000, rows: 4, cols: 4, weights: [15, 15, 30, 28, 12]}
];

// 按两张贴纸图的行列排列。品质只决定发牌和选苗卡底色。
const crops = {
  pepper:      {name: '辣椒', grade: 1, price: 2, skill: '下一株售价 ×2'},
  cabbage:     {name: '白菜', grade: 1, price: 5, skill: '每收一次，身价永久 +2'},
  carrot:      {name: '胡萝卜', grade: 1, price: 4, skill: '共边的菜早熟 1 天'},
  melon:       {name: '西瓜', grade: 1, price: 12, wait: 2, skill: '熟后每晚 +10，最多 +20'},
  corn:        {name: '玉米', grade: 1, price: 3, skill: '本轮每多收一株玉米 +3'},
  garlic:      {name: '大蒜', grade: 1, price: 2, skill: '复售上一株的售价'},

  strawberry:  {name: '草莓', grade: 1, price: 3, skill: '与上一株共边，售价 +6'},
  banana:      {name: '香蕉', grade: 1, price: 3, skill: '第一次收获时 +4'},
  orange:      {name: '橙子', grade: 3, price: 6, wait: 1, skill: '本轮收 1–3 株，压轴 +12'},
  cherry:      {name: '樱桃', grade: 1, price: 3, skill: '复售首株半价，最多 +12'},
  pear:        {name: '梨', grade: 2, price: 4, skill: '留熟梨，收其他菜日终 +2，限一次'},
  lemon:       {name: '柠檬', grade: 2, price: 3, skill: '下一株售价 +2'},

  plum:        {name: '李子', grade: 2, price: 6, skill: '被复售过，日终 +6'},
  date:        {name: '红枣', grade: 2, price: 3, skill: '交单日收获，售价 +10'},
  lychee:      {name: '荔枝', grade: 3, price: 6, wait: 1, skill: '被复售后身价 +3，最高 15'},
  longan:      {name: '龙眼', grade: 3, price: 4, skill: '复售前两株半价，各最多 +8'},
  passion:     {name: '百香果', grade: 3, price: 5, skill: '连着两步共边换品种，+12'},
  bell:        {name: '彩椒', grade: 2, price: 4, skill: '第 3 株起收，售价 +5'},

  persimmon:   {name: '柿子', grade: 2, price: 4, skill: '成熟留一晚，下次卖 12'},
  fig:         {name: '无花果', grade: 4, price: 4, skill: '每留一株熟菜日终 +4，最多 +12'},
  kumquat:     {name: '金桔', grade: 5, price: 5, skill: '日终奖被复售的最高售价 ×2，最多 +96'},
  pomelo:      {name: '柚子', grade: 4, price: 4, skill: '夹在中间，前后两株各 +2'},
  mango:       {name: '芒果', grade: 4, price: 5, skill: '每换一次品种 +3，最多 +15'},
  coconut:     {name: '椰子', grade: 4, price: 2, skill: '收它在内的 4 株也能满篮'},

  pineapple:   {name: '菠萝', grade: 5, price: 5, skill: '本轮只收 3 株不同菜，日终奖末株售价 ×4，最多 +144'},
  dragon:      {name: '火龙果', grade: 5, price: 5, skill: '最长共边换种接力，日终每步 +24，最多 +120'},
  pomegranate: {name: '石榴', grade: 4, price: 5, skill: '每有一种菜被复售，+6，最多 +18'},
  bayberry:    {name: '杨梅', grade: 5, price: 5, skill: '每种被复售的菜日终 +32，最多 +128'}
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
