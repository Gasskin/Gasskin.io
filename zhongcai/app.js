const side = 4;
const crops = {
  cabbage: {name: '白菜', price: 5, skill: '收获后，身价永久 +2'},
  pepper: {name: '辣椒', price: 2, skill: '下一株售价 ×2'},
  carrot: {name: '胡萝卜', price: 4, skill: '收获时，邻菜早熟 1 天'},
  melon: {name: '西瓜', price: 12, skill: '两天熟，留甜每天 +10'},
  garlic: {name: '大蒜', price: 2, skill: '复售上一株的售价'},
  corn: {name: '玉米', price: 3, skill: '同串每多一株玉米 +3'}
};

function plant(type) {
  return {type, price: crops[type].price, wait: type === 'melon' ? 2 : 0};
}

function neighbors(i) {
  return [i - side, i + side, i - 1, i + 1].filter(j =>
    j >= 0 && j < side * side && Math.abs(i % side - j % side) <= 1);
}

function canPick(field, last, i) {
  return field[i] && !field[i].wait && (last === undefined || neighbors(last).includes(i));
}

// 每次都从种下后的盘面重放路线，撤回时同时撤销催熟、翻倍与成长。
function harvest(field, route) {
  const next = field.map(p => p && {...p});
  const corn = route.filter(i => field[i].type === 'corn').length;
  const income = [];
  let subtotal = 0, last, lastPrice = 0;
  for (const i of route) {
    const p = next[i];
    if (p.type === 'carrot') {
      for (const j of neighbors(i)) {
        if (next[j]?.wait && income[j] === undefined) next[j].wait--;
      }
    }
    const bonus = p.type === 'corn' ? 3 * (corn - 1) : 0;
    const price = (p.price + bonus) * (field[last]?.type === 'pepper' ? 2 : 1);
    // 复售只复制售价，不能再复制另一笔复售。
    income[i] = price + (p.type === 'garlic' ? lastPrice : 0);
    subtotal += income[i];
    lastPrice = price;
    last = i;
    if (p.type === 'cabbage') p.price += 2;
    if (p.type === 'melon') p.price = crops.melon.price;
    p.wait = p.type === 'melon' ? 2 : 1;
  }
  const multiplier = route.length >= 5 ? 2 : 1;
  return {next, income, subtotal, multiplier, total: subtotal * multiplier};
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
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
let day, score, garden, seed, field, route, preview, busy, receipts;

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
  const offer = Array.from({length: 3}, () => pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
  $('choices').innerHTML = offer.map(t => `<button class="seed" data-type="${t}">
    ${icon(t)}<span><strong>${crops[t].name}<small><i class="coin"></i>${crops[t].price}</small></strong>
    <span class="desc">${crops[t].skill}</span></span></button>`).join('');
  resetChoice();
}

function resetChoice() {
  seed = field = null;
  route = [];
  render();
}

function icon(type) {
  return `<span class="veg ${type}" aria-hidden="true"></span>`;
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
  popup('疯狂菜园手册', `<p>${finalDay} 天赚到 ${goal.max} 金币。每天拖一株菜苗到地里，也可以先点菜苗再点地块。可以换掉旧菜，已有菜时可以跳过种植。</p>
    <p>点选或划过熟菜来连线。每一步只走共边的一格，可以转弯，不能斜跨、跳格或重复。胡萝卜催熟的菜也能接上。</p>
    <p>选一株就能确认收菜，满 5 株整串翻倍。每天收一条路线，也可整天留菜。收后留根，次日再熟。西瓜需两天，熟着过夜最多增值 20。</p>
    ${Object.entries(crops).map(([type, c]) => `<div class="line">${icon(type)}<b>${c.name}</b>${c.skill}</div>`).join('')}`, '知道了');
};

// 保留地块和贴纸节点，选路线时不打断手势或重播整片菜地的动画。
const plots = Array.from({length: side * side}, (_, i) => {
  const cell = document.createElement('button');
  cell.dataset.cell = i;
  board.append(cell);
  return cell;
});

function showField() {
  board.classList.toggle('planting', !!seed && !field);
  board.classList.toggle('picking', !!field);
  let options = 0;
  plots.forEach((cell, i) => {
    const p = (field || garden)[i];
    const n = route.indexOf(i);
    const ready = field && canPick(preview.next, route.at(-1), i);
    const wait = n >= 0 ? 0 : (preview?.next || garden)[i]?.wait;
    const badge = n >= 0 ? n + 1 : p && field && p !== garden[i] ? '新' : '';
    const label = p ? crops[p.type].name + (wait ? `还差 ${wait} 天` : `售价 ${p.price}`) : '空地';
    cell.title = p ? label + ' · ' + crops[p.type].skill : label;
    cell.setAttribute('aria-label', `第${Math.floor(i / side) + 1}行第${i % side + 1}列，${cell.title}`);
    cell.disabled = field ? !ready : !seed;
    if (ready) options++;
    cell.className = ['plot', wait && 'growing', ready && 'ready', n >= 0 && 'marked',
      i === route.at(-1) && 'tail'].filter(Boolean).join(' ');
    if (!p) {
      cell.replaceChildren();
      return;
    }
    if (!cell.querySelector('.' + p.type)) {
      cell.innerHTML = `<span class="crop">${icon(p.type)}<small></small><b class="badge"></b></span>`;
    }
    const value = n >= 0 ? `+${preview.income[i]}` : wait ? `${wait}天熟` : `<i class="coin"></i>${p.price}`;
    cell.querySelector('small').innerHTML = value;
    cell.querySelector('.badge').textContent = badge;
  });
  // 箭头以格子为坐标系，随棋盘一起投影，置于相邻两格的共边上。
  const links = board.querySelectorAll('.link');
  for (const [n, link] of links.entries()) {
    if (n + 1 >= route.length) link.remove();
  }
  for (let n = links.length; n + 1 < route.length; n++) {
    const i = route[n];
    const link = document.createElement('i');
    link.className = 'link';
    link.style.gridArea = `${Math.floor(i / side) + 1} / ${i % side + 1} / span 1 / span 1`;
    link.style.rotate = [1, side, -1, -side].indexOf(route[n + 1] - i) * 90 + 'deg';
    board.append(link);
  }
  return options;
}

function displayScore(value) {
  $('score').textContent = value;
  $('gap').textContent = value >= goal.max ? '订单已达成' : `还差 ${goal.max - value} 金币`;
  goal.value = value;
}

function render() {
  $('day').textContent = `第 ${day} / ${finalDay} 天`;
  displayScore(score);
  document.querySelectorAll('li').forEach((li, i) => {
    if (i === (field ? 1 : 0)) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  });
  preview = field && harvest(field, route);
  const options = showField();
  const count = route.length;
  $('pickHint').hidden = !field || (!options && !count);
  $('pickHint').textContent = !count ? '点击或划过熟菜，选择路线' :
    options ? '接着选绿格，或确认收菜' : '路线到头了，确认或撤回';
  const yesterday = receipts.at(-1);
  $('note').textContent = yesterday ? `昨天收了 ${yesterday.count} 株，赚了 ${yesterday.total} 金币` :
    '共边的菜可以连起来，满 5 株整串翻倍！';
  $('choices').hidden = !!field;
  $('summary').hidden = !field;
  if (!field) {
    $('prompt').textContent = seed ? `点一块地种下${crops[seed].name}` : '拖一株菜苗到地里';
    for (const card of $('choices').children) card.setAttribute('aria-pressed', card.dataset.type === seed);
    if (!garden.some(Boolean)) {
      $('actions').innerHTML = '<p>也可以先点菜苗，再点地块</p>';
      return;
    }
    $('actions').innerHTML = '<button id="skip">今天不种，直接收菜</button>';
    $('skip').onclick = () => { seed = null; field = garden; render(); };
    return;
  }

  $('prompt').textContent = count ? `收菜路线 · ${count} 株` : options ? '从哪一株开始收？' : '今天还没有熟菜';
  if (count) {
    const bonus = preview.multiplier > 1;
    $('summary').innerHTML = `<div class="chain">${route.map(i =>
      `<span title="${crops[field[i].type].name}" aria-label="${crops[field[i].type].name} +${preview.income[i]}">${icon(field[i].type)}<b>+${preview.income[i]}</b></span>`
    ).join('')}</div>
      <p>${bonus ? '已达成 5 连，整串翻倍！' : options ? '可以转弯，满 5 株翻倍' : '只收选中的菜，其余留在地里'}</p>
      <p class="total" aria-live="polite">${bonus ? preview.subtotal + ' × 2 = ' : '预计 +'}${preview.total} 金币</p>`;
  } else {
    $('summary').innerHTML = options ?
      `${seed ? `<div class="planted">${icon(seed)}<b>已种下${crops[seed].name}</b> · ${crops[seed].skill}</div>` : ''}
      <p>从一株熟菜出发，沿共边地块连线。选一株也能确认，未选的留在地里。</p>` :
      `<p>最快还有 ${Math.min(...field.filter(Boolean).map(p => p.wait))} 天成熟。可以重新种菜，或等它长大。</p>`;
  }
  $('actions').innerHTML = (count ? '<button class="primary" id="collect">确认收菜</button><button id="back">撤回一步</button>' :
    `<button id="hold">${day === finalDay ? '不收，直接交单' : '留到明天'}</button>`) +
    '<button id="undo">重新种菜</button>';
  $('undo').onclick = resetChoice;
  if (count) {
    $('back').onclick = () => {
      const i = route.pop();
      render();
      bounce(plots[i].querySelector('.veg'), .8);
    };
    $('collect').onclick = collect;
  } else {
    $('hold').onclick = () => {
      const hold = () => finish(preview);
      if (day === finalDay && score < goal.max) {
        popup('还有机会收菜', `还差 ${goal.max - score} 金币，现在交单会失败。`, '仍然交单', hold);
      } else hold();
    };
  }
}

function bounce(el, from) {
  if (!reduceMotion.matches) el.animate({scale: [from, 1.16, .96, 1]}, {duration: 340, easing: 'ease-out'});
}

function place(i, type) {
  if (field || busy) return;
  const apply = () => {
    seed = type;
    field = garden.slice();
    field[i] = plant(type);
    render();
    plots[i].classList.add('planted-now');
    bounce(plots[i].querySelector('.veg'), .12);
  };
  if (garden[i]) {
    popup(`换掉这株${crops[garden[i].type].name}？`, `种下${crops[type].name}后，旧株的成长会清空，也没有收获收益。当天确认前仍可重新种菜。`, '换种', apply);
  } else apply();
}

function appendCell(i) {
  if (!field || busy || !canPick(preview.next, route.at(-1), i)) return;
  route.push(i);
  render();
  bounce(plots[i].querySelector('.veg'), .86);
}

$('choices').onclick = event => {
  const card = event.target.closest('.seed');
  if (!card || field || busy) return;
  seed = card.dataset.type;
  render();
};

board.onclick = event => {
  const cell = event.target.closest('.plot');
  // 路线的指针操作由手势处理，保留键盘和辅助设备的点击。
  if (!cell || cell.disabled || busy || (field && event.detail)) return;
  const i = Number(cell.dataset.cell);
  if (field) appendCell(i);
  else place(i, seed);
};

// 移动超过阈值才开始拖放或划线，抬手不结算路线。
let drag;
function cellAt(event) {
  return document.elementFromPoint(event.clientX, event.clientY)?.closest('.plot');
}

function moveDrag(event) {
  if (drag?.id !== event.pointerId) return;
  const {clientX: x, clientY: y} = event;
  if (!drag.active) {
    if (Math.hypot(x - drag.x, y - drag.y) < 7) return;
    drag.active = true;
    drag.host.setPointerCapture(event.pointerId);
    if (drag.type) {
      drag.ghost = drag.source.querySelector('.veg').cloneNode();
      drag.ghost.classList.add('ghost');
      document.body.append(drag.ghost);
      drag.source.classList.add('lifted');
      board.classList.add('planting');
    } else {
      appendCell(Number(drag.source.dataset.cell));
    }
  }
  const cell = cellAt(event);
  if (drag.type) {
    drag.ghost.style.transform = `translate(${x}px, ${y}px) translate(-50%, -80%) rotate(8deg)`;
    if (cell !== drag.target) {
      drag.target?.classList.remove('target');
      cell?.classList.add('target');
      drag.target = cell;
    }
  } else if (cell) appendCell(Number(cell.dataset.cell));
}

function endDrag(event) {
  if (drag?.id !== event.pointerId) return;
  const {active, type, ghost, source, target} = drag;
  drag = null;
  if (!active) {
    // 刚拖放完就点菜时，触屏浏览器可能省略合成的 click。
    if (!type && event.type === 'pointerup') appendCell(Number(source.dataset.cell));
    return;
  }
  ghost?.remove();
  source.classList.remove('lifted');
  target?.classList.remove('target');
  board.classList.toggle('planting', !!seed && !field);
  if (event.type !== 'pointerup' || busy) return;
  const cell = cellAt(event);
  if (!cell) return;
  const i = Number(cell.dataset.cell);
  if (type) place(i, type);
  else appendCell(i);
}

for (const host of [$('choices'), board]) {
  host.onpointerdown = event => {
    const source = event.target.closest('button');
    if (!source || !event.isPrimary || event.button !== 0 || busy || drag?.active) return;
    if (host === board && (!field || (source.disabled && !source.classList.contains('tail')))) return;
    source.setPointerCapture(event.pointerId);
    drag = {host, source, type: source.dataset.type, id: event.pointerId, x: event.clientX, y: event.clientY};
  };
  host.onpointermove = moveDrag;
  host.onpointerup = host.onpointercancel = endDrag;
  host.onlostpointercapture = event => { if (event.target === host) endDrag(event); };
}

// 使用当前格与钱包的位置，桌面和手机共用同一条飞行曲线。
function flyCoins(cell, balance) {
  const from = cell.getBoundingClientRect();
  const to = document.querySelector('.goal .coin').getBoundingClientRect();
  const x = from.left + from.width / 2, y = from.top + from.height / 2;
  const dx = to.left + to.width / 2 - x, dy = to.top + to.height / 2 - y;
  for (let k = -1; k <= 1; k++) {
    const coin = document.createElement('i');
    coin.className = 'coin flying';
    coin.style.left = x + 'px';
    coin.style.top = y + 'px';
    document.body.append(coin);
    const flight = coin.animate([
      {transform: 'scale(.2)', opacity: 0},
      {transform: `translate(${k * 24}px,-36px) scale(1.2)`, opacity: 1, offset: .24},
      {transform: `translate(${dx * .45 + k * 28}px,${dy * .68 - 40}px) rotate(220deg)`, offset: .62},
      {transform: `translate(${dx}px,${dy}px) rotate(360deg) scale(.65)`, opacity: 1}
    ], {duration: 510, delay: 75 + k * 42, fill: 'backwards', easing: 'ease-in-out'});
    flight.onfinish = () => {
      if (k === 0 && coin.isConnected) {
        displayScore(balance);
        bounce($('score'), 1.4);
      }
      coin.remove();
    };
  }
}

function collect() {
  if (busy || !route.length || drag?.active) return;
  busy = true;
  $('help').disabled = true;
  board.inert = true;
  $('pickHint').hidden = true;
  $('actions').innerHTML = '<button id="fast">跳过动画</button>';
  const result = preview;
  let timer, n = 0, balance = score;
  function done() {
    if (!busy) return;
    clearTimeout(timer);
    document.querySelectorAll('.flying').forEach(coin => coin.remove());
    $('payout').hidden = true;
    finish(result);
  }
  function play() {
    if (n === route.length) {
      $('payout').textContent = `+${result.total} 金币`;
      $('payout').hidden = false;
      timer = setTimeout(done, 750);
      return;
    }
    const cell = plots[route[n]];
    $('prompt').textContent = `正在收菜 · ${n + 1} / ${route.length}`;
    $('summary').querySelector('.chain').children[n].classList.add('sold');
    cell.classList.add('pop');
    balance += result.income[route[n]] * result.multiplier;
    flyCoins(cell, balance);
    n++;
    timer = setTimeout(play, Math.max(160, 340 - n * 30));
  }
  $('fast').onclick = done;
  if (reduceMotion.matches) done();
  else play();
}

function finish(result) {
  score += result.total;
  garden = result.next;
  receipts.push({count: route.length, total: result.total});
  if (result.total) bounce($('score'), 1.4);
  busy = false;
  board.inert = false;
  $('help').disabled = false;
  if (day < finalDay) {
    day++;
    morning(garden);
    deal();
    return;
  }

  resetChoice();
  document.querySelector('ol').hidden = true;
  $('prompt').textContent = score >= goal.max ? '大丰收！订单完成' : '本次订单未完成';
  $('choices').hidden = true;
  $('summary').hidden = false;
  $('summary').innerHTML = receipts.map((r, i) =>
    `<div class="line">第 ${i+1} 天 · ${r.count} 株 <strong>+${r.total}</strong></div>`).join('') +
    `<p class="total">${finalDay} 天收入 ${score} 金币</p>`;
  $('note').textContent = score >= goal.max ? '订单已交付！再试试其他组合吧' : '试试在辣椒后面接一株高价菜，售价翻倍。';
  $('actions').innerHTML = '<button class="primary" id="retry">再玩一局</button>';
  $('retry').onclick = newGame;
}

newGame();
