const $ = id => document.getElementById(id);
const board = $('board');
const dialog = document.querySelector('dialog');
const goal = document.querySelector('progress');
const finalDay = orders.length * daysPerOrder;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
const saveKey = 'zhongcai:orders:v1';
let effects;
let day, score, garden, hand, seed, field, route, preview, busy, receipts, moveFrom, moved, ended;

function newGame() {
  day = 1;
  score = 0;
  receipts = [];
  garden = Array(side * side).fill(null);
  ended = false;
  document.querySelector('ol').hidden = false;
  deal();
}

function orderIndex() {
  return Math.floor((day - 1) / daysPerOrder);
}

function deal() {
  hand = drawSeeds(orders[orderIndex()]);
  seed = field = moved = moveFrom = null;
  route = [];
  showCards();
  render();
}

function showCards() {
  $('choices').innerHTML = hand.map(t => {
    const c = crops[t];
    const wait = c.wait ? `<em>${c.wait}天熟</em>` : '';
    return `<button class="seed" data-type="${t}" data-grade="${c.grade}">
      ${icon(t)}<span class="copy">
        <strong>${c.name}<small><i class="coin"></i>${c.price}</small></strong>
        <span class="desc">${wait}${c.skill}</span>
        <span class="sr">品质 ${'白绿蓝紫橙'[c.grade - 1]}</span>
      </span></button>`;
  }).join('');
}

function icon(type) {
  const index = fruitTypes.indexOf(type);
  const tile = index < 0 ? '' : ` style="--x:${index % 6 * -100}%;--y:${Math.floor(index / 6) * -100}%"`;
  return `<span class="veg ${type}${index < 0 ? '' : ' fruit'}"${tile} aria-hidden="true"></span>`;
}

// 只存已确定的状态。播放过程中刷新会恢复待确认队列，不重发候选、不重复入账。
function save() {
  try {
    if (ended) return localStorage.removeItem(saveKey);
    const spot = field ? field.findIndex((p, i) => p !== garden[i]) : null;
    localStorage.setItem(saveKey, JSON.stringify({day, score, receipts, garden, hand, seed, spot, moved, route}));
  } catch { /* 存储不可用时仍可在当前页面完成一局。 */ }
}

function resume() {
  try {
    const data = JSON.parse(localStorage.getItem(saveKey));
    if (!data) return newGame();
    ({day, score, receipts, garden, hand, seed, moved, route} = data);
    if (receipts.length !== day - 1 || garden.length !== side ** 2 || hand.length !== 3) return newGame();
    moveFrom = null;
    field = data.spot === null ? null : garden.slice();
    if (field && data.spot >= 0) field[data.spot] = plant(seed);
    showCards();
    render();
  } catch {
    newGame();
  }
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
  popup('疯狂菜园手册', `<p>${finalDay} 天，${orders.length} 张订单。每 ${daysPerOrder} 天交单，依次赚够 ${orders.map(o => o.goal).join('、')} 金币。菜和身价保留，金币从新订单重新累计。</p>
    <p><b>选苗</b>　底板品质从白、绿、蓝、紫到橙。点卡再点地，或直接拖种。没写天数就当天成熟。已有作物后可以跳过种植。</p>
    <p><b>换位</b>　种菜前每天一次。先点田里的菜，再点空地移栽或点另一株互换，也可以拖动。第 6、11 天扩地。</p>
    <p><b>收菜</b>　点选或划过任意熟菜，最多 ${basketSize} 株。点队尾撤回。「下一天」确认结算，没选就留田。收后次日再熟，西瓜要两天。</p>
    <p><b>计价</b>　复售只复制售价，半价向下取整。满 5 株整篮翻倍，日终奖励另加。共边指地块共用一条边。</p>
    <details><summary>查看全部 ${Object.keys(crops).length} 种蔬果</summary>
      ${Object.entries(crops).map(([t, c]) => `<div class="line">${icon(t)}<b>${c.name}</b><span>${c.wait ? c.wait + '天熟，' : ''}${c.skill}</span></div>`).join('')}
    </details>
    ${ended ? '' : '<button id="restart">重新开局</button>'}`, '知道了');
  if ($('restart')) $('restart').onclick = () => {
    dialog.close();
    dialog.addEventListener('close', () => popup('重新开局？', '将清空本局进度，回到第 1 天。', '重新开始', newGame), {once: true});
  };
};

// 保留地块和贴纸节点，选菜时不打断手势或重播整片菜地的动画。
const plots = Array.from({length: side * side}, (_, i) => {
  const cell = document.createElement('button');
  cell.dataset.cell = i;
  board.append(cell);
  return cell;
});

function showField() {
  const order = orders[orderIndex()];
  board.style.setProperty('--cols', order.cols);
  board.style.setProperty('--rows', order.rows);
  board.classList.toggle('planting', !field && (!!seed || moveFrom !== null));
  board.classList.toggle('picking', !!field);
  let options = 0;
  plots.forEach((cell, i) => {
    cell.hidden = i % side >= order.cols || i >= order.rows * side;
    if (cell.hidden) {
      cell.disabled = true;
      cell.replaceChildren();
      return;
    }
    const p = (field || garden)[i];
    const n = route.indexOf(i);
    const tail = i === route.at(-1);
    const wait = n >= 0 ? 0 : (preview?.next || garden)[i]?.wait;
    const ready = field && n < 0 && wait === 0 && route.length < basketSize;
    const badge = n >= 0 ? n + 1 : p && field && p !== garden[i] ? '新' : '';
    const label = p ? crops[p.type].name + (wait ? `还差 ${wait} 天` : `售价 ${p.price}`) : '空地';
    cell.title = p ? label + ' · ' + crops[p.type].skill : label;
    if (n >= 0) cell.title = `第 ${n + 1} 株 · ${cell.title}`;
    if (tail) cell.title += ' · 点击撤回';
    cell.setAttribute('aria-label', `第${Math.floor(i / side) + 1}行第${i % side + 1}列，${cell.title}`);
    cell.disabled = ended || (field ? !ready && !tail : !seed && (!!moved || (!p && moveFrom === null)));
    if (ready) options++;
    cell.className = ['plot', wait && 'growing', ready && 'ready', n >= 0 && 'marked',
      tail && 'tail', moveFrom === i && 'moving', !field && !seed && !moved && p && 'movable'].filter(Boolean).join(' ');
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
  return options;
}

function displayScore(value) {
  $('score').textContent = value;
  $('gap').textContent = value >= goal.max ? '订单已达成' : `还差 ${goal.max - value} 金币`;
  goal.value = value;
}

function render() {
  const index = orderIndex();
  const due = (index + 1) * daysPerOrder;
  $('day').textContent = `第 ${day} / ${finalDay} 天`;
  $('due').textContent = `第 ${index + 1} 单 · ${due === day ? '今天' : '第 ' + due + ' 天'}交单`;
  goal.max = orders[index].goal;
  $('target').textContent = goal.max;
  displayScore(score);
  document.querySelectorAll('ol li').forEach((li, i) => {
    if (i === (field ? 1 : 0)) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  });
  preview = field && harvest(field, route, day);
  const options = showField();
  const count = route.length;
  const moving = moveFrom !== null;
  $('pickHint').hidden = !moving && (!field || (!options && !count));
  $('pickHint').textContent = moving ? '点空地移栽，点另一株互换' :
    count ? (count === basketSize ? '菜篮已满，点最后一株撤回' : '再点最后一株可撤回') : '点选任意熟菜，安排顺序';
  const yesterday = receipts.at(-1);
  $('note').textContent = yesterday ? `昨天收了 ${yesterday.count} 株，赚了 ${yesterday.total} 金币` :
    '收菜顺序由你定，满 5 株收益翻倍！';
  if (day > 1 && day % daysPerOrder === 1) {
    const o = orders[index];
    $('note').textContent = `第 ${index} 单完成！` + (index < 3 ? `菜地已扩至 ${o.rows}×${o.cols}` : '还有 5 天，冲刺最后一单！');
  }
  if (due === day) {
    const gap = goal.max - score - (preview?.total || 0);
    $('note').textContent = !field ? '今天交单，点「下一天」结算本单' :
      gap > 0 ? `今天交单，按此顺序还差 ${gap} 金币` : '本单已达标，点「下一天」交单';
  }
  $('choices').hidden = !!field;
  $('summary').hidden = !field;
  save();
  if (!field) {
    const full = garden.every(Boolean);
    $('prompt').textContent = seed ? (full ? `点旧株换种${crops[seed].name}` : `点一块地种下${crops[seed].name}`) :
      moving ? `移动${crops[garden[moveFrom].type].name} · 再点取消` : full ? '满田了，可换种或跳过' : '选一株，拖到地里';
    for (const card of $('choices').children) card.setAttribute('aria-pressed', card.dataset.type === seed);
    if (!garden.some(Boolean)) {
      $('actions').innerHTML = seed ? '<p>再点一次卡片可取消选择</p>' : '<p>也可以先点菜苗，再点一块地</p>';
      return;
    }
    const action = moved ? '<button id="undo">撤销换位</button>' : moving ? '<button id="cancelMove">取消换位</button>' :
      seed ? '<p>再点卡片取消</p>' : '<p>点田里的菜换位</p>';
    $('actions').innerHTML = action + '<button id="skip">跳过种植</button>';
    if (moved) $('undo').onclick = () => {
      const [a, b] = moved;
      [garden[a], garden[b]] = [garden[b], garden[a]];
      moved = null;
      render();
    };
    if (moving) $('cancelMove').onclick = () => { moveFrom = null; render(); };
    $('skip').onclick = () => { moveFrom = seed = null; field = garden; render(); };
    return;
  }

  // 进入收菜阶段再加载渲染器，选菜和种植不必等待它。
  if (!reduceMotion.matches) {
    effects ??= import('./harvest.js').catch(error => {
      console.warn('收菜动画不可用，将直接结算', error);
      return null;
    });
  }
  $('prompt').textContent = count ? `收菜顺序 · ${count} / ${basketSize}` : options ? '从哪一株开始收？' : '今天还没有熟菜';
  if (count) {
    const bonus = preview.rewards.map(r => `${crops[r.type].name} +${r.amount}`).join('、');
    const paid = preview.multiplier > 1;
    let hint = paid ? (count === 4 ? '椰子凑满篮，收益翻倍！' : '已选满 5 株，收益翻倍！') :
      options ? '按选中顺序收菜，满 5 株翻倍' : '只收选中的菜，其余留在地里';
    if (count > 1) {
      const prior = harvest(field, route.slice(0, -1), day);
      if (prior.total > preview.total) {
        $('pickHint').textContent = `多收这株少赚 ${prior.total - preview.total}，再点可撤回`;
        const lost = [];
        if (count <= 4 && field[route.at(-2)].type === 'orange') lost.push('橙子压轴');
        if (prior.rewards.some(r => r.type === 'pineapple')) lost.push('菠萝三株奖');
        hint = lost.length ? `${lost.join('、')}失效` : '留在田里的熟菜变少，日终奖励降低';
      }
    }
    const total = (paid ? preview.subtotal + ' × 2' : preview.subtotal) + (preview.bonus ? ' + ' + preview.bonus : '');
    $('summary').innerHTML = `<div class="chain">${route.map((i, n) => {
      const type = field[i].type;
      const detail = preview.echoes[n].length ? ` · 复售 +${preview.income[i] - preview.prices[n]}` : '';
      return `<span title="${crops[type].name}${detail}" aria-label="${crops[type].name} +${preview.income[i]}${detail}">${icon(type)}<b>+${preview.income[i]}</b></span>`;
    }).join('')}</div>
      <p>${hint}</p>
      ${bonus ? `<p class="reward">日终 · ${bonus}</p>` : ''}
      <p class="total" aria-live="polite">${paid || bonus ? total + ' = ' : '预计 +'}${preview.total} 金币</p>`;
  } else {
    $('summary').innerHTML = options ?
      `${seed ? `<div class="planted">${icon(seed)}<b>已种下${crops[seed].name}</b> · ${crops[seed].skill}</div>` : ''}
      <p>点「下一天」按顺序收菜。${due === day ? '没选就直接交单。' : '没选就全部留到明天。'}</p>` :
      `<p>最快还有 ${Math.min(...field.filter(Boolean).map(p => p.wait))} 天成熟。${due === day ? '今天仍需交单。' : ''}</p>`;
  }
  $('actions').innerHTML = '<button class="primary" id="collect">下一天</button>';
  $('collect').onclick = collect;
}

function bounce(el, from) {
  if (!reduceMotion.matches) el.animate({scale: [from, 1.16, .96, 1]}, {duration: 340, easing: 'ease-out'});
}

function place(i, type) {
  if (field || busy || ended || plots[i].hidden) return;
  const apply = () => {
    moveFrom = null;
    seed = type;
    field = garden.slice();
    field[i] = plant(type);
    render();
    plots[i].classList.add('planted-now');
    bounce(plots[i].querySelector('.veg'), .12);
  };
  if (garden[i]) {
    popup(`换掉这株${crops[garden[i].type].name}？`, `旧株当前身价 ${garden[i].price}。改种${crops[type].name}后，旧株的成长会清空，也没有收获收益。`, '换种', apply);
  } else apply();
}

function movePlant(from, to) {
  if (moved || field || !garden[from] || plots[to].hidden) return;
  moveFrom = null;
  if (from !== to) {
    [garden[from], garden[to]] = [garden[to], garden[from]];
    moved = [from, to];
  }
  render();
  bounce(plots[to].querySelector('.veg'), .67);
}

function pickCell(i, tap = false) {
  if (!field || busy || plots[i].disabled) return;
  if (i === route.at(-1)) {
    if (!tap) return;
    route.pop();
  } else route.push(i);
  render();
  bounce(plots[i].querySelector('.veg'), .86);
}

$('choices').onclick = event => {
  const card = event.target.closest('.seed');
  if (!card || field || busy) return;
  moveFrom = null;
  seed = seed === card.dataset.type ? null : card.dataset.type;
  render();
};

board.onclick = event => {
  const cell = event.target.closest('.plot');
  // 收菜时的指针操作由手势处理，保留键盘和辅助设备的点击。
  if (!cell || cell.disabled || busy || (field && event.detail)) return;
  const i = Number(cell.dataset.cell);
  if (field) pickCell(i, true);
  else if (seed) place(i, seed);
  else if (moveFrom !== null) movePlant(moveFrom, i);
  else if (garden[i] && !moved) {
    moveFrom = i;
    render();
  }
};

// 移动超过阈值才开始拖放或连选，抬手不结算。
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
    if (!field) {
      drag.ghost = drag.source.querySelector('.veg').cloneNode();
      drag.ghost.classList.add('ghost');
      document.body.append(drag.ghost);
      drag.source.classList.add('lifted');
      board.classList.add('planting');
    } else {
      pickCell(Number(drag.source.dataset.cell));
    }
  }
  const cell = cellAt(event);
  if (drag.ghost) {
    drag.ghost.style.transform = `translate(${x}px, ${y}px) translate(-50%, -80%) rotate(8deg)`;
    if (cell !== drag.target) {
      drag.target?.classList.remove('target');
      cell?.classList.add('target');
      drag.target = cell;
    }
  } else if (cell) pickCell(Number(cell.dataset.cell));
}

function endDrag(event) {
  if (drag?.id !== event.pointerId) return;
  const {active, type, ghost, source, target} = drag;
  drag = null;
  if (!active) {
    // 刚拖放完就点菜时，触屏浏览器可能省略合成的 click。
    if (field && !type && event.type === 'pointerup') pickCell(Number(source.dataset.cell), true);
    return;
  }
  ghost?.remove();
  source.classList.remove('lifted');
  target?.classList.remove('target');
  board.classList.toggle('planting', !field && (!!seed || moveFrom !== null));
  if (event.type !== 'pointerup' || busy) return;
  const cell = cellAt(event);
  if (!cell) return;
  const i = Number(cell.dataset.cell);
  if (type) place(i, type);
  else if (field) pickCell(i);
  else movePlant(Number(source.dataset.cell), i);
}

for (const host of [$('choices'), board]) {
  host.onpointerdown = event => {
    const source = event.target.closest('button');
    if (!source || !event.isPrimary || event.button !== 0 || busy || drag?.active) return;
    if (host === board && (source.disabled || (!field && (seed || !garden[source.dataset.cell])))) return;
    source.setPointerCapture(event.pointerId);
    drag = {host, source, type: source.dataset.type, id: event.pointerId, x: event.clientX, y: event.clientY};
  };
  host.onpointermove = moveDrag;
  // 阻止浏览器把拖种或连选当成惯性滑动，吞掉紧接着的按钮点击。
  host.addEventListener('touchmove', event => {
    if (drag?.active && event.cancelable) event.preventDefault();
  }, {passive: false});
  host.onpointerup = host.onpointercancel = endDrag;
  host.onlostpointercapture = event => { if (event.target === host) endDrag(event); };
}

async function collect() {
  if (!field || busy || drag?.active) return;
  if (!route.length || reduceMotion.matches) return finish(preview);
  busy = true;
  $('help').disabled = true;
  board.inert = true;
  $('pickHint').hidden = true;
  $('note').textContent = '再点「下一天」可跳过动画';
  $('prompt').textContent = '正在收菜…';

  const result = preview;
  let stop, balance = score;
  // 即使模块加载超时、绘制中断或玩家连续跳过，也只交付这一次的预览结果。
  const timeout = setTimeout(done, 9000);
  function done() {
    if (!busy || preview !== result) return;
    clearTimeout(timeout);
    stop?.();
    $('payout').hidden = true;
    finish(result);
  }
  $('collect').onclick = done;
  const fx = await effects;
  if (!fx || preview !== result) return done();

  const steps = route.map((i, n) => ({
    cell: plots[i], type: field[i].type,
    growth: result.growth[i]?.map(j => plots[j]),
    echoes: result.echoes[n],
    income: result.income[i] * result.multiplier
  }));
  try {
    stop = fx.play(steps, {
      multiplier: result.multiplier,
      pick(n) {
        $('prompt').textContent = `正在收菜 · ${n + 1} / ${steps.length}`;
        document.querySelector('.chain').children[n].classList.add('sold');
        steps[n].cell.classList.add('pop');
      },
      credit(n) {
        balance += steps[n].income;
        displayScore(balance);
        bounce($('score'), 1.4);
      },
      payout() {
        if (result.bonus) {
          displayScore(score + result.total);
          bounce($('score'), 1.4);
        }
        $('payout').textContent = `+${result.total} 金币`;
        $('payout').hidden = false;
      },
      done
    });
  } catch (error) {
    console.warn('跳过收菜动画', error);
    done();
  }
}

function finish(result) {
  score += result.total;
  garden = result.next;
  receipts.push({count: route.length, total: result.total});
  if (result.total) bounce($('score'), 1.4);
  busy = false;
  board.inert = false;
  $('help').disabled = false;
  const due = day % daysPerOrder === 0;
  const success = score >= goal.max;
  if (!due || (success && day < finalDay)) {
    if (due) score = 0;
    day++;
    morning(garden);
    deal();
    return;
  }

  ended = true;
  seed = field = moved = moveFrom = preview = null;
  route = [];
  save();
  showField();
  displayScore(score);
  $('pickHint').hidden = true;
  document.querySelector('ol').hidden = true;
  $('prompt').textContent = success ? '大丰收！全部交单' : `第 ${orderIndex() + 1} 单还差 ${goal.max - score} 金币`;
  $('choices').hidden = true;
  $('summary').hidden = false;
  const sum = list => list.reduce((value, r) => value + r.total, 0);
  $('summary').innerHTML = orders.slice(0, orderIndex() + 1).map((o, i) =>
    `<div class="line">第 ${i + 1} 单 <strong>${sum(receipts.slice(i * daysPerOrder, (i + 1) * daysPerOrder))} / ${o.goal}</strong></div>`).join('') +
    `<p class="total">${day} 天收入 ${sum(receipts)} 金币</p>`;
  $('note').textContent = success ? '四张订单都完成了！再试试其他搭配吧' : '试试在辣椒后面接一株高价菜，再用大蒜复售。';
  $('actions').innerHTML = '<button class="primary" id="retry">再玩一局</button>';
  $('retry').onclick = newGame;
}

resume();
