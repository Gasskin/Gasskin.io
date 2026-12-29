const side = 4;
const dailyLimit = 10;
const daysPerOrder = 5;
const orders = [
  {goal:   85, rows: 3, cols: 3, weights: [60, 30, 10,  0,  0]},
  {goal:  400, rows: 3, cols: 4, weights: [40, 30, 25,  5,  0]},
  {goal:  700, rows: 4, cols: 4, weights: [20, 20, 32, 19,  9]},
  {goal: 1000, rows: 4, cols: 4, weights: [15, 15, 30, 28, 12]}
];

// 词条依次给出定义、示例蔬果和算例。复合词优先匹配，如「基础售价」先于「售价」。
const glossary = {
  收获: ['选中成熟的蔬果，点击「下一天」后按顺序结算。每株每天只能收获一次。收获后留根，通常第二天再次成熟，西瓜需要两天。',
    'cabbage', '白菜首次收获卖 5 金币，收获后基础售价升到 <b>7 金币</b>。'],
  上一次收获: ['按本轮收获顺序，指排在当前蔬果前一位的那次收获，与地块位置无关。本轮第一次收获时没有上一次收获。',
    'garlic', '依次收获玉米、白菜、大蒜。大蒜会复售排在它前面的<b>白菜</b>。'],
  下一次收获: ['按本轮收获顺序，指排在当前蔬果后一位的那次收获，与地块位置无关。若已排在最后，效果不会带到下一轮或明天。',
    'pepper', '依次收获辣椒、白菜、玉米。只有白菜的售价翻倍，从 5 变成 <b>10 金币</b>。'],
  本轮: ['当前这一轮收获。前 5 天每天一轮，第 6 天起每天最多两轮。两轮合计最多收获 ' + dailyLimit + ' 株，顺序、接力、复售和满篮都按轮计算。',
    'bell', '第一轮收获了 5 株。第二轮从第 1 次重新计数，彩椒从<b>第 3 次</b>收获起才会加价。'],
  成熟: ['生长所需天数降到 0 后即可收获。未标明成熟时间的蔬果种下当天就成熟。成熟后可以留在田里。',
    'melon', '第 1 天种下西瓜，未经催熟，<b>第 3 天</b>就能收获。'],
  催熟: ['减少尚未成熟的蔬果所需的生长天数。降到 0 后，当天就能收获。催熟不影响今天已经收获过的蔬果。',
    'carrot', '西瓜还差 1 天成熟。先收获相邻的胡萝卜，西瓜就能<b>当天成熟</b>，可以接着收获，也能留到第二轮。'],
  相邻: ['两块地有一条共同的边就算相邻。只在角上接触不算。只有写明相邻或接力的技能才要求位置。',
    'strawberry', '先收获白菜，再收获与它共用一条边的草莓，草莓的售价从 3 变成 <b>9 金币</b>。'],
  接力: ['同一轮里，连续两次收获的蔬果相邻且品种不同，就接力 1 步。可以转弯。遇到同品种或不相邻的地块，连续步数重新计算。',
    'passion', '沿相邻地块依次收获白菜、玉米、百香果，共接力 2 步，百香果<b>售价 +12</b>。'],
  基础售价: ['不含临时加价和翻倍的价格。永久加价只影响这株蔬果，交单后保留，换种后清零。',
    'lychee', '荔枝被复售后，基础售价从 6 变成 <b>9 金币</b>。同一天多次被复售也只涨一次。'],
  售价: ['本次收获一株蔬果可卖出的金币数。先算加价，再算单株翻倍。复售收入、满篮翻倍和收工奖励都不计入单株售价。',
    'lemon', '柠檬之后收获基础售价为 5 的白菜，白菜这次卖 <b>7 金币</b>。'],
  复售: ['按指定蔬果的售价再获得一次收入。全价取原售价，半价取原售价的一半。复售不计入收获次数，不触发收获效果，也不复制之前的复售收入。',
    'garlic', '先收获售价为 5 的白菜，再收获大蒜。大蒜售价 2，加上复售白菜的 5 金币，这次共得 <b>7 金币</b>。'],
  半价: ['以每株售价的一半计算复售收入，分别舍去小数，再应用卡片上的上限。',
    'cherry', '本轮第一次收获的白菜售价为 5，樱桃半价复售可得 <b>2 金币</b>。若售价为 30，受樱桃上限限制，只能获得 <b>12 金币</b>。'],
  留田: ['当天结束时，已成熟但没有收获的蔬果留在地里。当天所有轮次结束后才统计数量，未成熟的蔬果不计入。',
    'fig', '收获无花果后，田里还剩 2 株成熟的蔬果，收工奖励为 <b>8 金币</b>。'],
  收工奖励: ['当天收获结束后额外获得的金币，不参与满篮翻倍或复售。除留田的梨外，提供奖励的蔬果都要收获。「本轮」的条件分轮计算，留田数量按当天最后的状态计算。',
    'pineapple', '本轮只收获菠萝、辣椒、橙子。橙子售价为 36，菠萝的收工奖励为 36 × 4 = <b>144 金币</b>。'],
  满篮: ['同一轮收获至少 5 株，整轮的售价和复售收入合计翻倍一次。收工奖励另算。两轮可以各自满篮。',
    'coconut', '一轮收获 1 株椰子和 3 株胡萝卜，4 株就能满篮，合计获得 <b>28 金币</b>。'],
  交单日: ['每 5 天结算一张订单，当天收获的金币也计入订单。达标后保留田里的蔬果，下一单从 0 金币开始。',
    'date', '第 5、10、15、20 天都是交单日。红枣当天的售价从 3 变成 <b>13 金币</b>。']
};

// 按两张贴纸图的行列排列。技能中的词条自动关联释义，b 标记效果和数值。
const crops = {
  pepper:      {name: '辣椒', grade: 1, price: 2, skill: '收获时，下一次收获的售价 <b>×2</b>。'},
  cabbage:     {name: '白菜', grade: 1, price: 5, skill: '每次收获后，基础售价永久 <b>+2</b>。'},
  carrot:      {name: '胡萝卜', grade: 1, price: 4, skill: '收获时，为相邻的蔬果催熟 <b>1 天</b>。'},
  melon:       {name: '西瓜', grade: 1, price: 12, wait: 2, skill: '成熟后每留田 1 晚，售价 <b>+10</b>，最多 <b>+20</b>。'},
  corn:        {name: '玉米', grade: 1, price: 3, skill: '本轮每多收获 1 株玉米，所有玉米的售价 <b>+3</b>。'},
  garlic:      {name: '大蒜', grade: 1, price: 2, skill: '收获时，按<b>全价</b>复售上一次收获的蔬果。'},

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
