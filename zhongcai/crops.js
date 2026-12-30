const side = 4;
const dailyLimit = 10;
const daysPerOrder = 5;
const lycheeGrowth = 2;
const pomeloStep = 25;
const kumquatChance = 50;
const orders = [
  {goal:   85, rows: 3, cols: 3, weights: [60, 30, 10,  0,  0]},
  {goal:  550, rows: 3, cols: 4, weights: [40, 30, 25,  5,  0]},
  {goal: 1000, rows: 4, cols: 4, weights: [20, 20, 32, 19,  9]},
  {goal: 1500, rows: 4, cols: 4, weights: [15, 15, 30, 28, 12]}
];

const keywords = {
  收获: '按点选顺序结算，每株每天限一次。上一次和下一次只看本轮。永久涨价从下一天起生效。',
  本轮: `每轮从第 1 次收获重新计数。第 ${daysPerOrder + 1} 天起每天最多两轮，合计最多收获 ${dailyLimit} 株。`,
  成熟: '生长天数减到 0 就能收获。这批蔬果收获后，次日再次成熟。',
  催熟: '缩短生长时间，提前成熟的蔬果当天就能收获。今天已收获过的蔬果不能催熟。',
  相邻: '两块地共用一条边就算相邻。只在角上接触不算。',
  接力: '本轮连续收获两株相邻且品种不同的蔬果，算接力 1 步。接上第 1 步就算 1 段，断开后再接另起一段，步数从 1 重新算。收获芒果的这轮只要换品种就能接力。',
  复售: '按目标本轮的售价再赚一笔，不能把它的复售收入也卖出去。每笔算完倍率后舍去小数。复售不算收获，不改变收获顺序。金桔额外触发的复售能让荔枝涨价、累积柚子加成，但不会再触发金桔。',
  留田: '成熟后没有收获，留在地里的蔬果。留田计价用田里的标价，过夜后才涨价。',
  收工奖励: '当天收获结束后额外获得的金币，不参与满篮翻倍或复售。',
  满篮: '本轮收获至少 5 株，售价与复售收入合计翻倍一次。复售不增加收获株数。'
};

// 键名也是存档 ID 和贴纸源文件名。关键词和提醒字自动着色，b 标记效果数值。
const crops = {
  pepper:      {name: '辣椒', grade: 1, price: 2, skill: '下一次收获的售价 <b>×2</b>。'},
  cabbage:     {name: '白菜', grade: 1, price: 5, skill: '收获后，基础售价永久 <b>+1</b>。'},
  carrot:      {name: '胡萝卜', grade: 1, price: 6, skill: '收获时，相邻蔬果催熟 <b>1 天</b>。'},
  melon:       {name: '西瓜', grade: 1, price: 12, wait: 2, skill: '每留田 1 晚，售价 <b>+10</b>，最多 <b>+20</b>。'},
  corn:        {name: '玉米', grade: 1, price: 3, skill: '本轮每收获 1 株玉米，所有玉米售价 <b>+2</b>。'},
  garlic:      {name: '大蒜', grade: 2, price: 2, skill: '全价复售本轮最近收获的相邻蔬果。'},

  strawberry:  {name: '草莓', grade: 1, price: 3, skill: '接力时，售价 <b>+6</b>。'},
  banana:      {name: '香蕉', grade: 1, price: 4, skill: '首次收获时，售价 <b>+4</b>。'},
  orange:      {name: '橙子', grade: 3, price: 6, wait: 1, skill: '本轮收获不超过 3 株，售价 <b>+12</b>。'},
  cherry:      {name: '樱桃', grade: 1, price: 3, skill: '半价复售本轮第一次收获的蔬果。'},
  pear:        {name: '梨', grade: 2, price: 4, skill: '留田时，相邻蔬果售价 <b>+2</b>。'},
  lemon:       {name: '柠檬', grade: 2, price: 3, skill: '本轮每复售 1 次，售价 <b>+3</b>。'},

  plum:        {name: '李子', grade: 2, price: 6, skill: '本轮首次被复售时，收工奖励 <b>+8</b>。'},
  date:        {name: '红枣', grade: 2, price: 3, skill: '本轮每复售 1 种蔬果，收工奖励 <b>+4</b>。'},
  lychee:      {name: '荔枝', grade: 1, price: 6, wait: 1, skill: `每被复售 1 次，基础售价永久 <b>+${lycheeGrowth}</b>。`},
  longan:      {name: '龙眼', grade: 3, price: 4, skill: '半价复售本轮最近收获的蔬果，最多 <b>2 株</b>。'},
  passion:     {name: '百香果', grade: 3, price: 5, skill: '接力时，基础售价永久 <b>+3</b>。'},
  bell:        {name: '彩椒', grade: 2, price: 4, skill: '本轮每接力 1 步，售价 <b>+2</b>。'},

  persimmon:   {name: '柿子', grade: 2, price: 4, skill: '每留田 1 晚，基础售价永久 <b>+3</b>。'},
  fig:         {name: '无花果', grade: 4, price: 4, skill: '收工奖励为留田蔬果的总售价。'},
  kumquat:     {name: '金桔', grade: 5, price: 5, skill: `本轮每次复售有 <b>${kumquatChance}%</b> 概率额外触发 <b>1 次</b>。`},
  pomelo:      {name: '柚子', grade: 4, price: 4, skill: `本轮每复售 1 次，后续复售金额 <b>+${pomeloStep}%</b>。`},
  mango:       {name: '芒果', grade: 4, price: 8, skill: '本轮接力无需相邻。'},
  coconut:     {name: '椰子', grade: 4, price: 2, skill: '本轮收获 <b>3 种</b>蔬果即可满篮。'},

  pineapple:   {name: '菠萝', grade: 5, price: 5, skill: '本轮只收获 3 株且品种各异时，最后一次收获的售价 <b>×4</b>。'},
  dragon:      {name: '火龙果', grade: 5, price: 5, skill: '本轮连续接力从第 <b>3 步</b>起，每步全价复售上一次收获的蔬果。'},
  pomegranate: {name: '石榴', grade: 4, price: 5, skill: '本轮每复售 1 种蔬果，售价 <b>+6</b>。'},
  bayberry:    {name: '杨梅', grade: 5, price: 5, skill: '本轮复售至少 3 种蔬果时，每次复售额外触发 <b>1 次</b>。'},

  pea:         {name: '豌豆', grade: 2, price: 4, skill: '本轮每有 1 段接力，售价 <b>+4</b>。'},
  blueberry:   {name: '蓝莓', grade: 3, price: 5, skill: '本轮连续接力每满 <b>3 步</b>，当次收获的售价 <b>×2</b>。'},
  pumpkin:     {name: '南瓜', grade: 3, price: 6, wait: 1, skill: '每有 1 株相邻蔬果留田，售价 <b>+5</b>。'},
  peach:       {name: '桃子', grade: 3, price: 4, skill: '恰好留田 1 株时，售价 <b>+10</b>。'},
  grape:       {name: '葡萄', grade: 5, price: 5, skill: '收工奖励为留田蔬果中最高售价的 <b>2 倍</b>。'}
};
const cropTypes = Object.keys(crops);

// 发牌和图鉴只开放这里列出的 [组名, 说明, 蔬果 ID 列表]。空名单保留所有定义和资源。
const cropGroups = [
  ['复售', '多卖几次，把荔枝越养越贵', ['lychee', 'cherry', 'garlic', 'pomelo', 'kumquat']]
];
const available = cropGroups.flatMap(([, , types]) => types);
// 同品质按蔬果定义顺序抽取，调整图鉴或图集排序不影响发牌。
const grades = [1, 2, 3, 4, 5].map(g => cropTypes.filter(t => crops[t].grade === g && available.includes(t)));

function drawSeeds(order) {
  const hand = [];
  const pools = grades.map(types => types.slice());
  while (hand.length < 3) {
    const weights = order.weights.map((weight, i) => pools[i].length ? weight : 0);
    const total = weights.reduce((sum, weight) => sum + weight, 0);
    if (!total) break;
    let roll = Math.random() * total;
    const pool = pools[weights.findIndex(weight => (roll -= weight) < 0)];
    hand.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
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

function nextPrice(p) {
  if (!p.wait && p.type === 'melon') return Math.min(32, p.price + 10);
  if (!p.wait && p.type === 'persimmon') return p.price + 3;
  return p.price;
}

function morning(field) {
  for (const p of field) {
    if (!p) continue;
    p.price = nextPrice(p);
    if (p.wait) p.wait--;
  }
}

// 先按收获顺序重放催熟，再按当天的留田情况计价。
// 只有点「下一天」才传入随机函数。预览只算保底，不掷骰。
function harvest(field, routes, day, roll) {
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

  const adds = field.map(() => 0);
  const left = {count: 0, value: 0, highest: 0};
  next.forEach((p, i) => {
    if (p?.wait !== 0) return;
    left.count++;
    left.value += p.price;
    left.highest = Math.max(left.highest, p.price);
    for (const j of neighbors(i)) {
      if (p.type === 'pear') adds[j] += 2;
      if (next[j]?.type === 'pumpkin') adds[j] += 5;
    }
  });
  let total = 0, chances = 0, hits = 0;
  for (const r of rounds) {
    Object.assign(r, scoreRound(next, r.route, adds, left, roll));
    total += r.total;
    chances += r.chances;
    hits += r.hits;
  }
  return {next, rounds, growth, left, count: picked.size, total, chances, hits};
}

function scoreRound(next, route, adds, left, roll) {
  const types = route.map(i => next[i].type);
  const count = route.length;
  const mango = types.includes('mango'), dragon = types.includes('dragon');
  const different = new Set(types).size;
  const pineapple = count === 3 && different === 3 && types.includes('pineapple');
  const multiplier = count >= 5 || (different >= 3 && types.includes('coconut')) ? 2 : 1;
  const blueberry = types.includes('blueberry');
  const links = [], sales = [], doubled = [];
  let dragonSales = 0, relayUsed = false;
  // 先确定谁复售谁。此时没有金额，柠檬和石榴也可以成为复售目标。
  types.forEach((type, n) => {
    const link = n && types[n - 1] !== type && (mango || neighbors(route[n]).includes(route[n - 1]));
    links[n] = link ? links[n - 1] + 1 : 0;
    if (!n) return;
    if (type === 'garlic') {
      const adjacent = neighbors(route[n]);
      const from = route.findLastIndex((i, j) => j < n && adjacent.includes(i));
      if (from >= 0) sales.push({at: n, from});
    }
    if (type === 'cherry') sales.push({at: n, from: 0, half: true});
    if (type === 'longan') {
      for (let from = Math.max(0, n - 2); from < n; from++) sales.push({at: n, from, half: true});
    }
    if (dragon && links[n] >= 3) {
      sales.push({at: n, from: n - 1});
      dragonSales++;
    }
  });

  const steps = links.filter(Boolean).length;
  const segments = types.includes('pea') ? links.filter(step => step === 1).length : 0;
  const varieties = new Set(sales.map(s => types[s.from])).size;
  const step = types.filter(t => t === 'pomelo').length * pomeloStep;
  const chances = types.includes('kumquat') ? sales.length : 0;
  const berries = varieties >= 3 ? types.filter(t => t === 'bayberry').length : 0;
  const sold = types.map(() => 0), echoes = types.map(() => []);
  let resales = 0, hits = 0;
  for (const {at, from, half} of sales) {
    const hit = chances && roll && roll() * 100 < kumquatChance;
    if (hit) hits++;
    // 插在原笔之后计次。额外复售也叠加柚子、培养荔枝，但不会再次掷骰。
    for (let i = 0; i <= berries + (hit ? 1 : 0); i++) {
      echoes[at].push({from, half, percent: 100 + step * resales, extra: i > berries});
      sold[from]++;
      resales++;
    }
  }
  const corn = types.filter(t => t === 'corn').length;
  const boosts = [];
  const prices = route.map((i, n) => {
    const p = next[i];
    let price = p.price + adds[i];
    switch (p.type) {
      case 'corn': price += 2 * corn; break;
      case 'strawberry':
        if (links[n]) {
          price += 6;
          relayUsed = true;
        }
        break;
      case 'orange': if (count <= 3) price += 12; break;
      case 'peach': if (left.count === 1) price += 10; break;
      case 'pea': price += 4 * segments; break;
      case 'lemon': price += 3 * resales; break;
      case 'bell':
        price += 2 * steps;
        relayUsed = true;
        break;
      case 'pomegranate': price += 6 * varieties; break;
    }
    let boost = types[n - 1] === 'pepper' ? 2 : 1;
    if (blueberry && links[n] && links[n] % 3 === 0) {
      boost *= 2;
      doubled.push(n + 1);
    }
    if (pineapple && n === 2) boost *= 4;
    boosts.push(boost);
    return price * boost;
  });

  const income = [], rewards = [];
  route.forEach((i, n) => {
    income[i] = prices[n];
    const p = next[i];
    if (p.type === 'cabbage') p.price++;
    if (p.type === 'passion' && links[n]) {
      p.price += 3;
      relayUsed = true;
    }
    if (p.type === 'lychee') p.price += lycheeGrowth * sold[n];
    if (p.type === 'melon' || p.type === 'banana') p.price = crops[p.type].price;
    if (p.type === 'plum' && sold[n]) rewards.push({type: p.type, amount: 8});
    if (p.type === 'date' && varieties) rewards.push({type: p.type, amount: 4 * varieties});
    if (p.type === 'fig' && left.value) rewards.push({type: p.type, amount: left.value});
    if (p.type === 'grape' && left.highest) rewards.push({type: p.type, amount: 2 * left.highest});
  });

  // 复售只读目标售价 prices，绝不读取含复售收入的 income。
  echoes.forEach((list, at) => {
    for (const sale of list) {
      sale.amount = Math.floor(prices[sale.from] * sale.percent / (sale.half ? 200 : 100));
      income[route[at]] += sale.amount;
    }
  });
  const subtotal = route.reduce((sum, i) => sum + income[i], 0);
  const bonus = rewards.reduce((sum, r) => sum + r.amount, 0);
  return {income, prices, boosts, echoes, rewards, bonus, subtotal, multiplier, steps, segments, doubled,
    relayUsed: relayUsed || segments > 0 || doubled.length > 0 || dragonSales > 0, resales, varieties,
    pineapple, chances, hits, dragonSales, step, berrySales: berries * sales.length, total: subtotal * multiplier + bonus};
}
