const side = 4;
const crops = {
  cabbage: {name: '白菜', price: 5, skill: '收获后，身价永久 +2'},
  pepper: {name: '辣椒', price: 2, skill: '下一波相邻菜售价 ×2'},
  carrot: {name: '胡萝卜', price: 4, skill: '收获时，邻菜早熟 1 天'},
  melon: {name: '西瓜', price: 12, skill: '两天熟，留甜每天 +10'},
  garlic: {name: '大蒜', price: 2, skill: '复售上一波最贵的邻菜'},
  corn: {name: '玉米', price: 3, skill: '同串每多一株玉米 +3'}
};

function plant(type) {
  return {type, price: crops[type].price, wait: type === 'melon' ? 2 : 0};
}

function neighbors(i) {
  return [i - side, i + side, i - 1, i + 1].filter(j =>
    j >= 0 && j < side * side && Math.abs(i % side - j % side) <= 1);
}

// 先算整串，再计价。只改副本，换起点预览不会消耗一天。
function harvest(field, start) {
  const next = field.map(p => p && {...p});
  const waves = [];
  const picked = new Set();
  let wave = start === null ? [] : [start];
  while (wave.length) {
    waves.push(wave);
    wave.forEach(i => picked.add(i));
    const candidates = new Set();
    for (const i of wave) {
      for (const j of neighbors(i)) {
        if (!next[j] || picked.has(j)) continue;
        if (next[i].type === 'carrot' && next[j].wait) next[j].wait--;
        candidates.add(j);
      }
    }
    wave = [...candidates].filter(i => !next[i].wait);
  }

  const corn = [...picked].filter(i => field[i].type === 'corn').length;
  const price = [], income = [];
  let subtotal = 0;
  waves.forEach((cells, n) => {
    for (const i of cells) {
      const prev = neighbors(i).filter(j => waves[n - 1]?.includes(j));
      const peppers = prev.filter(j => field[j].type === 'pepper').length;
      const p = next[i];
      const bonus = p.type === 'corn' ? 3 * (corn - 1) : 0;
      price[i] = (p.price + bonus) * 2 ** Math.min(2, peppers);
      // 复售只复制售价，不能再复制另一笔复售。
      income[i] = price[i] + (p.type === 'garlic' ? Math.max(0, ...prev.map(j => price[j])) : 0);
      subtotal += income[i];
      if (p.type === 'cabbage') p.price += 2;
      if (p.type === 'melon') p.price = crops.melon.price;
      p.wait = p.type === 'melon' ? 2 : 1;
    }
  });
  return {next, waves, income, subtotal, total: subtotal * (waves.length >= 5 ? 2 : 1)};
}

function morning(field) {
  for (const p of field) {
    if (!p) continue;
    if (p.wait) p.wait--;
    else if (p.type === 'melon') p.price = Math.min(32, p.price + 10);
  }
}

const $ = id => document.getElementById(id);
const board = $('board');
board.style.setProperty('--side', side);
const dialog = document.querySelector('dialog');
const goal = document.querySelector('progress');
const finalDay = 6;
let day, score, garden, offer, seed, field, start, preview, busy, receipts;

function newGame() {
  day = 1;
  score = 0;
  receipts = [];
  document.querySelector('ol').hidden = false;
  garden = Array(side * side).fill(null);
  deal();
}

function deal() {
  const pool = Object.keys(crops);
  offer = Array.from({length: 3}, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  resetChoice();
}

function resetChoice() {
  seed = field = start = preview = null;
  render();
}

function icon(type) {
  return `<svg class="veg" aria-hidden="true"><use href="#${type}"/></svg>`;
}

function popup(title, body, ok, confirm) {
  $('heading').textContent = title;
  $('message').innerHTML = body;
  dialog.querySelector('[value=ok]').textContent = ok;
  dialog.querySelector('[value=cancel]').hidden = !confirm;
  dialog.returnValue = '';
  dialog.onclose = () => {
    if (confirm && dialog.returnValue === 'ok') confirm();
  };
  dialog.showModal();
}

$('help').onclick = () => {
  popup('菜园手册', `<p>${finalDay} 天赚到 ${goal.max} 金币。从空地开始，每天选一株，种到空地或替换旧菜。地里有菜后也能跳过种植。</p>
    <p>点一株熟菜预览，再确认收获。共边的熟菜会一波波跟着收，只碰到角的不算。满 5 波整串翻倍！每天只能起收一次。</p>
    <p>收后留根，次日再熟。西瓜需两天，熟着过夜最多增值 20。辣椒最多叠到 4 倍。</p>
    ${Object.entries(crops).map(([type, c]) => `<div class="line">${icon(type)}<b>${c.name}</b>${c.skill}</div>`).join('')}`, '知道了');
};

function showField() {
  board.classList.toggle('planting', !!seed && !field);
  board.innerHTML = (field || garden).map((p, i) => {
    const n = preview ? preview.waves.findIndex(w => w.includes(i)) : -1;
    const fresh = p && field && p !== garden[i];
    const badge = n >= 0 ? n + 1 : fresh ? '新' : '';
    const label = p ? crops[p.type].name + (p.wait ? `还差 ${p.wait} 天` : `售价 ${p.price}`) : '空地';
    let value = p?.wait ? `${p.wait}天熟` : `<i class="coin"></i>${p?.price}`;
    if (n >= 0) value = `+${preview.income[i]}`;
    const title = p ? label + ' · ' + crops[p.type].skill : label;
    const disabled = field ? !p || p.wait : !seed;
    const classes = [p?.wait && 'growing', n >= 0 && 'marked', i === start && 'start'].filter(Boolean);
    return `<button class="plot ${classes.join(' ')}" data-cell="${i}" title="${title}"
      aria-label="第${Math.floor(i / side) + 1}行第${i % side + 1}列，${title}" ${disabled ? 'disabled' : ''}>${p ?
        `<span class="crop">${icon(p.type)}<small>${value}</small>${badge ? `<b class="badge">${badge}</b>` : ''}</span>` : ''}</button>`;
  }).join('');
}

function render() {
  $('day').textContent = `第 ${day} / ${finalDay} 天`;
  $('score').textContent = score;
  $('gap').textContent = score >= goal.max ? '订单已达成' : `还差 ${goal.max - score} 金币`;
  goal.value = score;
  const stage = field ? 2 : seed ? 1 : 0;
  document.querySelectorAll('li').forEach((li, i) => {
    if (i === stage) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  });
  showField();
  const ripe = field && field.some(p => p && !p.wait);
  $('pickHint').hidden = !ripe || !!preview;
  const yesterday = receipts.at(-1);
  $('note').textContent = yesterday ? `昨天收获 ${yesterday.waves} 波，赚了 ${yesterday.total} 金币` :
    '共边的熟菜会一起收，满 5 波金币翻倍！';
  $('choices').hidden = !!field;
  $('summary').hidden = !field;
  if (!field) {
    $('prompt').textContent = seed ? `点一块地，种下${crops[seed].name}` : '今日选苗 · 三选一';
    $('choices').innerHTML = offer.map(t => `<button class="seed" data-type="${t}" aria-pressed="${t === seed}">
      ${icon(t)}<span><strong>${crops[t].name}<small><i class="coin"></i>${crops[t].price}</small></strong>
      <span class="desc">${crops[t].skill}</span></span></button>`).join('');
    if (!garden.some(Boolean)) {
      $('actions').innerHTML = seed ? '<p>点其他菜苗可以换选</p>' : '<p>菜地是空的，选一株开始种吧！</p>';
      return;
    }
    $('actions').innerHTML = '<button id="skip">今天不种，直接收菜</button>';
    $('skip').onclick = () => { seed = null; field = garden; render(); };
    return;
  }

  $('prompt').textContent = preview ? `从${crops[field[start].type].name}开始 · ${preview.waves.length} 波` :
    ripe ? '点击成熟蔬菜，选择收菜起点' : '今天还没有熟菜';
  if (preview) {
    $('summary').innerHTML = preview.waves.map((cells, n) =>
      `<div class="line">${n + 1} 波 ${cells.map(i => (field[i].wait ? '催熟' : '') + icon(field[i].type)).join('')}
        <strong>+${cells.reduce((sum, i) => sum + preview.income[i], 0)}</strong></div>`).join('') +
      `<p class="total">${preview.waves.length >= 5 ? preview.subtotal + ' × 2 = ' : '预计 +'}${preview.total} 金币</p>`;
  } else {
    $('summary').innerHTML = ripe ?
      `${seed ? `<div class="planted">${icon(seed)}<b>已种下${crops[seed].name}</b> · ${crops[seed].skill}</div>` : ''}
      <p>先预览这串菜的收益，再点「从这里收」确认。每天只能收一串。</p>` :
      `<p>最快还有 ${Math.min(...field.filter(Boolean).map(p => p.wait))} 天成熟。可以重新选菜，或等它长大。</p>`;
  }
  $('actions').innerHTML = (preview ? '<button class="primary" id="collect">从这里收</button>' : '') +
    `<button id="undo">重新选菜</button><button id="hold">${day === finalDay ? '不收，直接交单' : '留到明天'}</button>`;
  $('undo').onclick = resetChoice;
  $('hold').onclick = () => {
    const hold = () => finish(harvest(field, null));
    if (day === finalDay && score < goal.max) {
      popup('还有机会收菜', `还差 ${goal.max - score} 金币，现在交单会失败。`, '仍然交单', hold);
    } else hold();
  };
  if (preview) $('collect').onclick = collect;
}

$('choices').onclick = event => {
  const card = event.target.closest('button');
  if (!card || field || busy) return;
  seed = card.dataset.type;
  render();
  $('choices').querySelector('[aria-pressed=true]').focus({preventScroll: true});
};

board.onclick = event => {
  const cell = event.target.closest('button');
  if (!cell || cell.disabled || busy) return;
  const i = Number(cell.dataset.cell);
  if (field) {
    start = i;
    preview = harvest(field, start);
    render();
    board.children[i].focus({preventScroll: true});
    return;
  }
  const place = () => {
    field = garden.slice();
    field[i] = plant(seed);
    render();
  };
  if (garden[i]) {
    popup(`换掉这株${crops[garden[i].type].name}？`, `种下${crops[seed].name}后，旧株的成长会清空，也没有收获收益。当天确认前仍可重新选菜。`, '换种', place);
  } else place();
};

function collect() {
  if (busy || !preview) return;
  busy = true;
  $('help').disabled = true;
  board.inert = true;
  $('actions').innerHTML = '<button id="fast">跳过动画</button>';
  const result = preview;
  let timer, n = 0;
  function done() {
    clearTimeout(timer);
    $('payout').hidden = true;
    finish(result);
  }
  function play() {
    if (n === result.waves.length) {
      $('payout').textContent = `+${result.total} 金币`;
      $('payout').hidden = false;
      timer = setTimeout(done, 750);
      return;
    }
    $('prompt').textContent = `正在收获 · 第 ${n + 1} 波`;
    for (const i of result.waves[n++]) {
      const cell = board.children[i];
      cell.classList.remove('growing');
      cell.classList.add('pop');
      cell.querySelector('small').textContent = '+' + result.income[i];
    }
    timer = setTimeout(play, 340);
  }
  $('fast').onclick = done;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) done();
  else play();
}

function finish(result) {
  score += result.total;
  garden = result.next;
  receipts.push({waves: result.waves.length, total: result.total});
  busy = false;
  board.inert = false;
  $('help').disabled = false;
  if (day < finalDay) {
    day++;
    morning(garden);
    deal();
    return;
  }

  field = seed = start = preview = null;
  render();
  document.querySelector('ol').hidden = true;
  $('prompt').textContent = score >= goal.max ? '大丰收！订单完成' : '本次订单未完成';
  $('choices').hidden = true;
  $('summary').hidden = false;
  $('summary').innerHTML = receipts.map((r, i) =>
    `<div class="line">第 ${i+1} 天 · ${r.waves} 波 <strong>+${r.total}</strong></div>`).join('') +
    `<p class="total">${finalDay} 天收入 ${score} 金币</p>`;
  $('note').textContent = score >= goal.max ? '订单已交付！再试试其他组合吧' : '试试从辣椒起收，让相邻的高价菜翻倍。';
  $('actions').innerHTML = '<button class="primary" id="retry">再玩一局</button>';
  $('retry').onclick = newGame;
}

newGame();
