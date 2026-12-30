const $ = id => document.getElementById(id);
const board = $('board');
const cropTip = $('cropTip');
const shovel = $('shovel');
const dialog = document.querySelector('dialog');
const goal = document.querySelector('progress');
const finalDay = orders.length * daysPerOrder;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
// 复售和催熟共用 v2 存档，休耕前的 v1 进度原样保留。
const saveKey = 'zhongcai:orders:v2';
const termPattern = new RegExp(Object.keys(keywords).join('|'), 'g');
let effects;
let playSound = () => {}; // 音频不可用时仍可照常种菜和结算。
let day, score, targets, garden, hand, seed, field, routes, activeRound, preview, busy, receipts, ended;
let delivered; // 已交订单的实际交单日，长度即当前订单下标。
let moveFrom = null;
let digging = false;

function newGame() {
  day = 1;
  score = 0;
  targets = orders.map(o => o.goal);
  receipts = [];
  delivered = [];
  garden = Array(side * side).fill(null);
  ended = false;
  if (!available.length) {
    showField();
    $('restart').hidden = $('catalog').hidden = true;
    document.querySelector('.order').hidden = document.querySelector('.panel').hidden = true;
    $('note').textContent = '菜园休耕中，正在培育新菜苗';
    return;
  }
  document.querySelector('ol').hidden = false;
  deal();
}

function deadline() {
  return (delivered.length + 1) * daysPerOrder;
}

function deal() {
  hand = drawSeeds(orders[delivered.length]);
  seed = field = moveFrom = null;
  digging = false;
  routes = [];
  activeRound = 0;
  showCards();
  render();
}

function describe(text) {
  return text
    .replace(/[^，。]+[，。]?/g, '<span class="phrase">$&</span>')
    .replace(/(?:[上下第]一次|最近)收获|不超过 \d+ 株|额外触发|永久|\d+ (?:种蔬果|株玉米|次|步|晚|段|株|天)/g, '<span class="unit">$&</span>')
    .replace(termPattern, '<span class="term">$&</span>')
    .replace(/基础售价|售价|半价|全价/g, '<span class="reminder">$&</span>');
}

function cropSkill(type, power = 1) {
  const {skill, wait} = crops[type];
  if (!skill && wait) return `每 <b>${wait} 天</b>成熟一次。`;
  return skill.replace('{power}', power);
}

function cardFace(type, price, wait, skillId, power) {
  const c = crops[type];
  const ripen = wait ? `<span class="ripen">${wait === 1 ? '明天' : wait + ' 天后'}成熟</span>` : '';
  return `${icon(type)}<span class="copy">
    <strong>${c.name}<small><i class="coin"></i>${price}</small>${ripen}</strong>
    <span class="desc" id="${skillId}">${describe(cropSkill(type, power))}</span>
  </span>`;
}

function showCards() {
  $('choices').innerHTML = hand.map(t => {
    const c = crops[t];
    return `<button class="seed crop-card" data-type="${t}" data-grade="${c.grade}"
        aria-describedby="skill-${t}" aria-label="${c.name}，${c.price} 金币，品质${'白绿蓝紫橙'[c.grade - 1]}${c.wait ? '，' + c.wait + ' 天后成熟' : ''}">
      ${cardFace(t, c.price, c.wait, 'skill-' + t)}</button>`;
  }).join('');
}

function icon(type) {
  const [x, y] = cropAtlas.frames[type];
  const step = 100 / Math.max(1, cropAtlas.grid - 1);
  return `<span class="veg ${type}" style="background-position:${x * step}% ${y * step}%" aria-hidden="true"></span>`;
}

// 含金桔的结算先落盘再播放，刷新时直接入账，不重新抽取结果。
function save(settlement) {
  try {
    if (ended) return localStorage.removeItem(saveKey);
    const spot = field ? field.findIndex((p, i) => p !== garden[i]) : null;
    localStorage.setItem(saveKey, JSON.stringify({day, score, targets, delivered, receipts, garden, hand, seed, spot, routes, activeRound, settlement}));
  } catch { /* 存储不可用时仍可在当前页面完成一局。 */ }
}

function resume() {
  // 休耕期间不读取旧手牌，也不让空田覆盖原有进度。
  if (!available.length) return newGame();
  try {
    const data = JSON.parse(localStorage.getItem(saveKey));
    if (!data) return newGame();
    ({day, score, targets, receipts, garden, hand, seed, routes} = data);
    if (targets.length !== orders.length || !targets.every(Number.isSafeInteger)) return newGame();
    if (receipts.length !== day - 1 || garden.length !== side ** 2 || !hand.length || hand.length > 3) return newGame();
    delivered = data.delivered;
    if (!delivered) {
      // 旧版每五天交单。昨天已经够钱的旧局直接接新单，保留今天的选苗和操作。
      delivered = Array.from({length: Math.floor((day - 1) / daysPerOrder)}, (_, i) => (i + 1) * daysPerOrder);
      if (!data.settlement && score >= targets[delivered.length]) {
        if (delivered.length === orders.length - 1) {
          day--;
          showOrder();
          return endGame(true);
        }
        delivered.push(day - 1);
        score = 0;
      }
    }
    activeRound = delivered.length && data.activeRound === 1 ? 1 : 0;
    ended = false;
    field = data.spot === null ? null : garden.slice();
    if (field && data.spot >= 0) field[data.spot] = plant(seed);
    showCards();
    render(data.settlement);
  } catch {
    newGame();
  }
}

function popup(title, body, ok, confirm) {
  $('heading').replaceChildren(title);
  $('message').replaceChildren(body);
  // 长图鉴由玩家逐组浏览，打开时只读出概况。
  dialog.setAttribute('aria-describedby', body.className === 'catalog' ? 'catalog-count' : 'message');
  dialog.querySelector('[value=cancel]').hidden = !confirm;
  dialog.querySelector('[value=ok]').textContent = ok;
  dialog.returnValue = '';
  dialog.onclose = () => {
    if (dialog.returnValue === 'ok') confirm?.();
  };
  dialog.showModal();
  $('message').scrollTop = 0;
}

$('explain').onclick = () => {
  const sources = new Map();
  for (const type of hand) {
    const c = crops[type];
    const words = new Set(cropSkill(type).match(termPattern));
    if (c.wait) words.add('成熟');
    for (const word of words) {
      if (!sources.has(word)) sources.set(word, []);
      sources.get(word).push(type);
    }
  }
  const list = document.createElement('dl');
  list.className = 'keywords';
  list.innerHTML = [...sources].map(([word, types]) => `
    <dt><strong>${word}</strong>${types.map(t => `<span>${icon(t)}${crops[t].name}</span>`).join('')}</dt>
    <dd>${keywords[word]}</dd>`).join('');
  popup('关键词说明', list, '知道了');
};

$('restart').onclick = () => popup('重新开局？', '将清空本局进度，回到第 1 天。', '重新开始', newGame);

$('catalog').onclick = () => {
  const title = document.createElement('span');
  title.innerHTML = `<svg viewBox="0 0 32 32" aria-hidden="true"><use href="#album"/></svg>蔬果图鉴
    <small id="catalog-count">共 ${available.length} 种蔬果</small>`;
  const book = document.createElement('div');
  book.className = 'catalog';
  book.innerHTML = `
    <div class="catalog-filters" role="group" aria-label="按构筑筛选">
      <button type="button" data-group="全部" aria-pressed="true">全部<small>${available.length}</small></button>
      ${cropGroups.map(([name, , types]) => `
        <button type="button" data-group="${name}" aria-pressed="false">
          ${icon(types[0])}${name}<small>${types.length}</small>
        </button>`).join('')}
    </div>
    <div class="catalog-pages" tabindex="0" role="region" aria-label="蔬果卡牌">
      ${cropGroups.map(([name, note, types]) => `
        <section data-group="${name}" aria-label="${name}">
          <h3>${name}<small>${types.length} 种</small><span>${note}</span></h3>
          <div class="catalog-cards">
            ${types.map(t => {
              const c = crops[t];
              return `<article class="crop-card" data-grade="${c.grade}" data-type="${t}">
                <span class="sr">${'白绿蓝紫橙'[c.grade - 1]}卡</span>
                ${cardFace(t, c.price, c.wait, 'catalog-' + t)}
              </article>`;
            }).join('')}
          </div>
        </section>`).join('')}
    </div>`;
  const filters = book.querySelector('.catalog-filters');
  const pages = book.querySelector('.catalog-pages');
  filters.onclick = event => {
    const button = event.target.closest('button');
    if (!button) return;
    const group = button.dataset.group;
    for (const tab of filters.children) tab.setAttribute('aria-pressed', tab === button);
    for (const section of pages.children) section.hidden = group !== '全部' && section.dataset.group !== group;
    pages.scrollTop = 0;
  };
  popup(title, book, '返回菜园');
};

// 保留地块和贴纸节点，选菜时不打断手势或重播整片菜地的动画。
const plots = Array.from({length: side * side}, (_, i) => {
  const cell = document.createElement('button');
  cell.dataset.cell = i;
  board.append(cell);
  return cell;
});

// 地块和队列都按同一株读取预览，保留成长后的售价、催熟进度与复售收入。
function plotInfo(i) {
  const p = (field || garden)[i];
  const k = preview?.rounds.findIndex(r => r.route.includes(i)) ?? -1;
  const round = preview?.rounds[k];
  const n = round?.route.indexOf(i) ?? -1;
  const wait = round ? 0 : preview?.rounds[activeRound].wait[i] ?? p?.wait;
  const price = round ? round.prices[n] : p?.price;
  const resale = round ? round.echoes[n].reduce((sum, s) => sum + s.amount, 0) : 0;
  const power = preview?.rounds[activeRound].power[i] ?? p?.power;
  return {p, k, n, wait, price, resale, power};
}

function resaleDetail(round, n) {
  const {from, harvest, half, percent, amount} = round.echoes[n][0];
  const name = crops[field[harvest?.target ?? round.route[from]].type].name;
  const factor = percent > 100 ? ' ×' + percent / 100 : '';
  const source = harvest ? '额外收获的' : `第 ${from + 1} 株`;
  return `${half ? '半价' : '全价'}复售${source}${name}${factor}，+${amount}`;
}

let tipTimer;
function closeTipOnEscape(event) {
  if (event.key === 'Escape') hideCropTip();
}

function hideCropTip() {
  clearTimeout(tipTimer);
  if (cropTip.hidden) return;
  cropTip.hidden = true;
  window.frameElement?.ownerDocument.removeEventListener('keydown', closeTipOnEscape);
}

function showCropTip(anchor) {
  const i = Number(anchor.dataset.cell);
  const {p, k, n, price, wait, resale, power} = plotInfo(i);
  if (!p || busy || drag || dialog.open || !anchor.isConnected) return;
  cropTip.dataset.grade = crops[p.type].grade;
  cropTip.innerHTML = cardFace(p.type, price, wait, 'tip-skill', power);
  if (n >= 0) {
    const details = [];
    if (resale) details.push(resaleDetail(preview.rounds[k], n));
    for (const g of preview.growth[i] || []) {
      const name = crops[field[g.target].type].name;
      details.push(g.amount ? `${name}多收 ${g.days} 次，+${g.amount}` : `${name}提前 ${g.days} 天`);
    }
    if (crops[p.type].wait) {
      const days = preview.next[i].wait;
      details.push(days ? `下一茬还需 ${days} 天` : '下一茬已熟，明天可再摘');
    }
    cropTip.querySelector('.copy').insertAdjacentHTML('beforeend',
      `<span class="tip-detail">第 ${k + 1} 轮 · 第 ${n + 1} 株${details.map(text => `<b>${text}</b>`).join('')}</span>`);
  }
  const box = anchor.getBoundingClientRect();
  const top = Math.min(box.top, anchor.querySelector('.veg').getBoundingClientRect().top);
  const center = box.left + box.width / 2;
  const area = anchor.closest('section').getBoundingClientRect();
  cropTip.hidden = false;
  // 刚从站点侧栏进入时，键盘焦点还在外页。只在浮卡可见时监听外页的 Esc。
  window.frameElement?.ownerDocument.addEventListener('keydown', closeTipOnEscape);
  const {offsetWidth: width, offsetHeight: height} = cropTip;
  const minX = area.width >= width ? Math.max(12, area.left) : 12;
  const maxX = Math.min(area.right, document.documentElement.clientWidth - 12) - width;
  const left = Math.max(minX, Math.min(center - width / 2, maxX));
  const below = top < height + 24 && innerHeight - box.bottom > top;
  const y = below ? box.bottom + 15 : top - height - 15;
  cropTip.classList.toggle('below', below);
  cropTip.style.left = left + 'px';
  cropTip.style.top = Math.max(10, Math.min(y, innerHeight - height - 14)) + 'px';
  cropTip.style.setProperty('--anchor', center - left + 'px');
}

const game = document.querySelector('.game');
game.addEventListener('pointerenter', event => {
  if (event.pointerType !== 'mouse' || event.buttons || !event.target.hasAttribute('data-cell')) return;
  hideCropTip();
  tipTimer = setTimeout(() => showCropTip(event.target), 180);
}, true);
game.addEventListener('pointerleave', event => {
  if (event.target.hasAttribute('data-cell')) hideCropTip();
}, true);
game.addEventListener('focusin', event => {
  if (event.target.matches('[data-cell]:focus-visible')) showCropTip(event.target);
});
game.addEventListener('focusout', hideCropTip);
document.addEventListener('pointerdown', hideCropTip, true);
document.addEventListener('keydown', closeTipOnEscape);
for (const event of ['blur', 'scroll', 'resize', 'pagehide']) window.addEventListener(event, hideCropTip);

function showField() {
  hideCropTip();
  const order = orders[delivered.length];
  shovel.disabled = !!field || ended || !garden.some(Boolean);
  shovel.setAttribute('aria-pressed', digging);
  board.style.setProperty('--cols', order.cols);
  board.style.setProperty('--rows', order.rows);
  board.classList.toggle('planting', !field && (!!seed || moveFrom !== null));
  board.classList.toggle('picking', !!field);
  board.classList.toggle('digging', digging);
  let options = 0;
  plots.forEach((cell, i) => {
    cell.hidden = i % side >= order.cols || i >= order.rows * side;
    if (cell.hidden) {
      cell.disabled = true;
      cell.replaceChildren();
      return;
    }
    const {p, k, n, wait, price, resale, power} = plotInfo(i);
    const ready = field && n < 0 && wait === 0 && preview.count < dailyLimit;
    const badge = n >= 0 ? n + 1 : p && field && p !== garden[i] ? '新' : '';
    let label = p ? crops[p.type].name + (wait ? `，还要 ${wait} 天成熟` : `，售价 ${price} 金币`) : '空地';
    if (n >= 0) {
      label = `第 ${k + 1} 轮第 ${n + 1} 株 · ${label}` + (resale ? `，复售收入 +${resale}` : '') +
        (k === activeRound ? ' · 点击撤回' : '');
    } else if (!field && !ended && !seed) {
      if (digging && p) label += ' · 点击铲除';
      else if (moveFrom !== null) label += i === moveFrom ? ' · 取消换位' : p ? ' · 互换位置' : ' · 移到这里';
      else if (p) label += ' · 点选或拖动换位';
    }
    if (p) label += ' · ' + cropSkill(p.type, power).replace(/<\/?b>/g, '');
    cell.setAttribute('aria-label', `第${Math.floor(i / side) + 1}行第${i % side + 1}列，${label}`);
    cell.disabled = ended || (field ? !ready && k !== activeRound : !seed && !p && moveFrom === null);
    if (ready) options++;
    cell.className = ['plot', wait && 'growing', ready && 'ready', n >= 0 && 'marked',
      !field && !ended && !digging && p && 'movable', moveFrom === i && 'moving',
      k === 1 && 'second', k === activeRound && 'editing'].filter(Boolean).join(' ');
    if (!p) {
      cell.replaceChildren();
      return;
    }
    if (!cell.querySelector('.' + p.type)) {
      cell.innerHTML = `<span class="crop">${icon(p.type)}${power ? '<b class="power"></b>' : ''}<small></small><b class="badge"></b></span>`;
    }
    if (power) cell.querySelector('.power').textContent = `催${power}天`;
    const value = n >= 0 ? `+${preview.rounds[k].income[i]}` : wait ? `剩${wait}天` : `<i class="coin"></i>${p.price}`;
    const tag = cell.querySelector('small');
    if (n >= 0 && tag.textContent.startsWith('+') && tag.textContent !== value) bounce(tag, 1.4);
    tag.innerHTML = value;
    cell.querySelector('.badge').textContent = badge;
  });
  return options;
}

function displayScore(value) {
  $('score').textContent = value;
  $('gap').textContent = value >= goal.max ? '订单已达成' : `还差 ${goal.max - value} 金币`;
  goal.parentElement.classList.toggle('met', value >= goal.max);
  goal.value = value;
}

function showOrder() {
  const index = delivered.length;
  const due = deadline();
  $('day').textContent = `第 ${day} / ${finalDay} 天`;
  $('due').textContent = `第 ${index + 1} 单 · ${due === day ? '今天' : '第 ' + due + ' 天'}截止`;
  goal.max = targets[index];
  $('target').textContent = goal.max;
  displayScore(score);
}

function render(settlement) {
  const index = delivered.length;
  const due = deadline();
  showOrder();
  if (settlement) return finish(settlement, true);
  document.querySelectorAll('ol li').forEach((li, i) => {
    if (i === (field ? 1 : 0)) li.setAttribute('aria-current', 'step');
    else li.removeAttribute('aria-current');
  });
  preview = field && harvest(field, routes, index);
  if (preview) routes = preview.rounds.map(r => r.route);
  const options = showField();
  const moving = moveFrom !== null;
  $('pickHint').hidden = field ? !options && !preview.count : !moving && !digging;
  const yesterday = receipts.at(-1);
  const more = yesterday?.extraCount ? `，额外收获 ${yesterday.extraCount} 次` : '';
  $('note').textContent = yesterday ? `昨天收了 ${yesterday.count} 株${more}，赚了 ${yesterday.total} 金币` :
    '胡萝卜能催熟相邻的蔬果，刚摘过的也可以。';
  if (yesterday?.chances) $('note').textContent += ` · 金桔触发 ${yesterday.hits}/${yesterday.chances} 次`;
  if (delivered.at(-1) === day - 1) {
    const o = orders[index];
    const unlock = index < 3 ? ` · 扩至 ${o.rows}×${o.cols}${index === 1 ? '，可收两轮' : ''}` : '';
    $('note').textContent = `第 ${index} 单完成！新订单还有 ${due - day + 1} 天${unlock}`;
  }
  // 触屏上没有悬停提示，随点选顺序回看当前蔬果的技能。
  const focus = field && routes[activeRound].at(-1);
  const focusType = field && (field[focus]?.type || (!preview.count && routes.length > 1 && seed));
  if (focusType) {
    const c = crops[focusType];
    $('note').textContent = c.name + ' · ' + cropSkill(focusType, preview.rounds[activeRound].power[focus]).replace(/<\/?b>/g, '');
  }
  if (preview && score + preview.total >= goal.max) {
    $('note').textContent = index === orders.length - 1 ? '今天结算即可完成全部订单！' :
      `今天交单，明天开始第 ${index + 2} 单 · 第 ${due + daysPerOrder} 天截止`;
  } else if (due === day) {
    const gap = goal.max - score - (preview?.total || 0);
    $('note').textContent = !field ? '今天交单，点「下一天」结算本单' :
      `今天交单，${preview.chances ? '保底收入' : '按此顺序'}还差 ${gap} 金币`;
  }
  $('choices').hidden = !!field;
  $('explain').hidden = !!field;
  $('summary').hidden = !field;
  save();
  if (!field) {
    const full = garden.every(Boolean);
    if (digging) $('pickHint').textContent = '点选要铲除的蔬果';
    else if (moving) $('pickHint').textContent = full ? '点另一株互换位置' : '点空地移栽，点另一株互换';
    $('prompt').textContent = seed ? (full ? `选一株换成${crops[seed].name}` : `点一块地种下${crops[seed].name}`) :
      moving ? `移动${crops[garden[moveFrom].type].name}` :
      full && !digging ? '菜地已满' : '';
    for (const card of $('choices').children) card.setAttribute('aria-pressed', card.dataset.type === seed);
    if (!garden.some(Boolean)) {
      $('actions').innerHTML = seed ? '<p>再点一次卡片可取消选择</p>' : '<p>选好菜苗后，点一块地种下</p>';
      return;
    }
    const action = digging ? '再点铲子取消' : seed ? '再点卡片取消' : moving ? '再点原地取消' : '点选或拖动蔬果换位';
    $('actions').innerHTML = `<p>${action}</p><button id="skip">跳过种植</button>`;
    $('skip').onclick = () => { seed = moveFrom = null; digging = false; field = garden; render(); playSound('deal'); };
    return;
  }

  // 进入收菜阶段再加载渲染器，选菜和种植不必等待它。
  if (!reduceMotion.matches) {
    effects ??= import('./harvest.js?v=0.12.0').catch(error => {
      console.warn('收菜动画不可用，将直接结算', error);
      return null;
    });
  }
  showHarvest(options);
  $('actions').innerHTML = '<button class="primary" id="collect">下一天</button>';
  $('collect').onclick = collect;
}

function showHarvest(options, settled = false) {
  const {rounds, count, total} = preview;
  const uncertain = preview.chances && !settled;
  const hasTomorrow = day < finalDay && (delivered.length < orders.length - 1 || score + total < goal.max);
  const dual = rounds.length === 2;
  const remaining = dailyLimit - count;
  const current = routes[activeRound];
  $('pickHint').textContent = current.length ? '再点一次，就能取消选择' :
    options ? '点选成熟的蔬果，先点先收' : '切回另一轮就能取消选择';
  if (current.length) {
    const r = rounds[activeRound], i = current.at(-1);
    const type = field[i].type;
    if (r.echoes.at(-1).length) {
      $('pickHint').textContent = resaleDetail(r, current.length - 1);
    } else if (type === 'garlic') {
      $('pickHint').textContent = '本轮还没收过相邻蔬果，大蒜无法复售';
    } else if (type === 'pepper' && options) {
      $('pickHint').textContent = '辣椒让下一次收获的售价翻倍';
    } else if (preview.growth[i]) {
      const days = preview.growth[i].reduce((sum, g) => sum + g.days, 0);
      const benefit = preview.growth[i][0].amount ? `额外收获 ${days} 次` : `共提前 ${days} 天`;
      $('pickHint').textContent = `${crops[type].name}催熟 ${preview.growth[i].length} 株，${benefit}`;
    } else if (type === 'carrot' || type === 'bamboo') {
      $('pickHint').textContent = '相邻蔬果正在生长时才能催熟';
    } else if (type === 'sunflower') {
      $('pickHint').textContent = r.extraCount ? `向日葵额外收获 ${r.extraCount} 次，+${r.extraIncome} 金币` :
        '同轮收胡萝卜或春笋，催熟就能额外收获';
    } else if (type === 'lychee' && options && hasTomorrow) {
      $('pickHint').textContent = '复售荔枝，明天就能涨价';
    } else if (type === 'lemon' && options) {
      $('pickHint').textContent = '每复售一次，柠檬都能涨价';
    } else if (type === 'plum' && options) {
      $('pickHint').textContent = '首次复售这株李子，收工奖励 +8';
    } else if (type === 'date' && options) {
      $('pickHint').textContent = '每多复售一种，红枣多奖 4 金币';
    } else if (type === 'passion' && hasTomorrow && preview.next[i].price > field[i].price) {
      $('pickHint').textContent = '接力成功，百香果明天涨 3 金币';
    } else if (type === 'peach') {
      $('pickHint').textContent = `当前留田 ${preview.left.count} 株，${preview.left.count === 1 ? '桃子售价 +10' : '只留 1 株时桃子加价'}`;
    } else if (type === 'pumpkin') {
      const kept = neighbors(i).filter(j => preview.next[j]?.wait === 0).length;
      $('pickHint').textContent = `南瓜旁有 ${kept} 株留田，${kept ? '售价 +' + 5 * kept : '每留 1 株加 5 金币'}`;
    } else if (current.length === 1 && (type === 'cherry' || type === 'longan')) {
      $('pickHint').textContent = '排第一就无法复售，再点可撤回';
    }
  }
  $('prompt').textContent = count ? `收菜顺序 · ${count} 株` : options ? '从哪一株开始收？' : '还没有蔬果成熟';
  if (dual && (count || options)) {
    $('prompt').innerHTML = `已选 ${count} / ${dailyLimit} 株 <small>${remaining ? '还可选 ' + remaining + ' 株' : '今日已选满'}</small>`;
  }
  const rises = [];
  if (hasTomorrow) preview.next.forEach((p, i) => {
    if (!p) return;
    const price = nextPrice(p);
    if (price > field[i].price) rises.push(`${crops[p.type].name} ${field[i].price}→${price}`);
  });
  const stronger = preview.next.flatMap((p, i) => p?.power > field[i]?.power ? [`${field[i].power}→${p.power} 天`] : []);
  const growth = (stronger.length ? `<p class="growth">春笋催熟能力　${stronger.join('、')}</p>` : '') +
    (rises.length ? `<p class="growth">明天${uncertain ? '保底' : ''}涨价　${rises.join('、')}</p>` : '');
  if (!count && (!dual || !options)) {
    const planted = seed ? `<div class="planted">${icon(seed)}<b>已种下${crops[seed].name}</b><span class="desc">${describe(cropSkill(seed))}</span></div>` : '';
    const hint = options ?
      `点「下一天」按顺序收菜。${day === deadline() ? '没选就直接交单。' : '没选就全部留到明天。'}` :
      `再等 ${Math.min(...field.filter(Boolean).map(p => p.wait))} 天就能收获。${day === deadline() ? '今天仍需交单。' : ''}`;
    $('summary').innerHTML = planted + `<p>${hint}</p>` + growth;
    return;
  }

  const cards = rounds.map((r, k) => {
    const n = r.route.length;
    const name = k ? '第二轮' : '第一轮';
    const clear = `<button type="button" class="clear-round" data-clear="${k}" aria-label="清空${name}选择" ${n ? '' : 'disabled'}>
      <svg viewBox="0 0 24 24" aria-hidden="true" stroke="#773a1f" stroke-width="1.7" stroke-linejoin="round" stroke-linecap="round">
        <path fill="#f58c57" d="M5 7h14l-1 12q-.2 2-2.2 2H8.2Q6.2 21 6 19Z"/>
        <path d="M10 10.5l.3 7m3.7-7-.3 7" stroke="#fff4ce"/>
        <path fill="#ffcc68" d="M4 7a1.5 1.5 0 0 1 0-3h5l1-2h4l1 2h5a1.5 1.5 0 0 1 0 3Z"/>
      </svg>
    </button>`;
    const bonus = r.rewards.map(v => `${crops[v.type].name} +${v.amount}`).join('、');
    const chain = r.route.map((i, j) => {
      const type = field[i].type;
      const detail = r.income[i] > r.prices[j] ? ` · ${r.echoes[j].length ? '复售' : '额外收获'}收入 +${r.income[i] - r.prices[j]} 金币` : '';
      return `<span data-cell="${i}" aria-label="${crops[type].name} +${r.income[i]}${detail}">${icon(type)}<b>+${r.income[i]}</b></span>`;
    }).join('');
    const row = `<span class="chain${n > 7 ? ' long' : ''}">${chain}</span>`;
    const tags = [];
    if (r.extraCount) tags.push(`<span class="special">额外收获 ${r.extraCount} 次 · +${r.extraIncome}</span>`);
    if (r.resales) tags.push(`<span>复售 ${r.resales} 次 · ${r.varieties} 种</span>`);
    if (r.steps && r.relayUsed) tags.push(`<span>接力 ${r.steps} 步${r.segments ? ' · ' + r.segments + ' 段' : ''}</span>`);
    if (r.doubled.length) tags.push(`<span class="special">蓝莓 · 第 ${r.doubled.join('、')} 株 ×2</span>`);
    if (preview.left.count === 1 && r.route.some(i => field[i].type === 'peach')) tags.push('<span class="special">留田 1 株 · 桃子 +10</span>');
    if (r.step && r.resales) tags.push(`<span class="special">柚子 · 每次 +${r.step}%</span>`);
    if (r.chances) tags.push(`<span class="special">金桔 · ${settled ? '额外复售 ' + r.hits + ' 次' : r.chances + ' 笔各有 ' + kumquatChance + '% 概率追加复售'}</span>`);
    if (r.dragonSales) tags.push(`<span class="special">火龙果 +${r.dragonSales} 次</span>`);
    if (r.berrySales) tags.push(`<span class="special">杨梅 +${r.berrySales} 次</span>`);
    if (r.pineapple) tags.push('<span class="special">菠萝 压轴 ×4</span>');
    const combo = tags.length ? `<span class="combo">${tags.join('')}</span>` : '';
    const reward = bonus ? `<span class="reward">收工奖励 · ${bonus}</span>` : '';
    if (!dual) {
      const hint = options ? '按选中顺序收菜，再点一次可撤回' : '只收选中的菜，其余留在地里';
      return `<div class="single-round">${row}${clear}</div>${combo}<p>${hint}</p>${reward}`;
    }
    const empty = !remaining ? '今天已选满，本轮不收' : k !== activeRound ? `点这里安排${name}收菜` :
      options ? '点选成熟的蔬果，加入本轮' : '这一轮没有可收的蔬果';
    return `<div class="basket">
      <label>
        <span class="basket-head">
          <input type="radio" name="round" value="${k}" aria-label="${name}" ${activeRound === k ? 'checked' : ''}>
          <b>${name}</b><span>${n} 株</span>
          <strong>${r.chances && !settled ? '保底 ' : ''}<i class="coin"></i>${r.total}</strong>
        </span>
        ${n ? row : `<span class="empty">${empty}</span>`}
        ${combo}
      </label>
      ${clear}
      ${r.rewards.length > 1 ? `<details class="reward"><summary>收工奖励 +${r.bonus} · 明细</summary>${bonus}</details>` : reward}
    </div>`;
  }).join('');
  const parts = dual ? rounds.filter(r => r.route.length).map(r => r.total) : [rounds[0].subtotal];
  if (!dual && rounds[0].bonus) parts.push(rounds[0].bonus);
  const detail = uncertain ? '保底 +' : settled ? '合计 +' :
    parts.length > 1 ? parts.join(' + ') + ' = ' : '预计 +';
  $('summary').innerHTML = `${cards}${growth}<p class="total" aria-live="polite">${detail}${total} 金币</p>`;
}

$('summary').onchange = event => {
  if (!field || busy || event.target.name !== 'round') return;
  activeRound = Number(event.target.value);
  render();
  playSound('card', activeRound ? 1.08 : 1);
  $('summary').querySelector(':checked').focus({preventScroll: true});
};

$('summary').onclick = event => {
  const button = event.target.closest('.clear-round');
  if (!button || button.disabled || !field || busy || drag?.active) return;
  setRoute(Number(button.dataset.clear), []);
  playSound('tap');
  if (!event.detail) ($('summary').querySelector(':checked') || board.querySelector('.ready'))?.focus({preventScroll: true});
};

function bounce(el, from) {
  if (!reduceMotion.matches) el.animate({scale: [from, 1.16, .96, 1]}, {duration: 340, easing: 'ease-out'});
}

// 落苗时从地里扬起几片叶子，交单时从田地两侧撒出彩纸。都不启动收菜画布。
function scatter(cell) {
  if (reduceMotion.matches) return;
  const area = board.parentElement;
  const land = area.getBoundingClientRect();
  const box = cell?.getBoundingClientRect();
  const reach = cell ? box.width * .64 : land.width * .62;
  const colors = cell ? ['#86c538', '#ffe263', '#bef165'] : ['#ffcf34', '#f87c48', '#a1de4d', '#fff2ac', '#58bcb3'];
  for (let i = 0; i < (cell ? 8 : 32); i++) {
    const bit = document.createElement('i');
    bit.className = 'cutout';
    bit.setAttribute('aria-hidden', 'true');
    const side = i % 2 ? -1 : 1;
    const x = cell ? box.left - land.left + box.width / 2 : land.width * (.5 - side * .39);
    const y = cell ? box.top - land.top + box.height / 2 : land.height * .68;
    bit.style.left = x + 'px';
    bit.style.top = y + 'px';
    bit.style.backgroundColor = colors[i % colors.length];
    const dx = side * reach * (.2 + (i * .37) % .7);
    const h = reach * (.3 + (i * .23) % .61);
    area.append(bit);
    bit.animate(Array.from({length: 9}, (_, j) => {
      const t = j / 8;
      return {
        translate: `${dx * t}px ${h * t * (4 * t - 3.7)}px`,
        rotate: side * 360 * t + 'deg', scale: Math.min(1, 6 * t, 4 * (1 - t))
      };
    }), {duration: (cell ? 410 : 980) + i % 5 * 38, delay: i % 4 * 28, fill: 'backwards'}).onfinish = () => bit.remove();
  }
}

function place(i, type) {
  if (field || busy || ended || plots[i].hidden) return;
  const apply = () => {
    moveFrom = null;
    digging = false;
    seed = type;
    field = garden.slice();
    field[i] = plant(type);
    render();
    plots[i].classList.add('planted-now');
    bounce(plots[i].querySelector('.veg'), .12);
    scatter(plots[i]);
    playSound('plant');
  };
  if (garden[i]) {
    popup(`换掉这株${crops[garden[i].type].name}？`, `这株现在值 ${garden[i].price} 金币。改种${crops[type].name}后，原来这株会被移除，拿不到卖菜的钱。`, '换种', apply);
  } else apply();
}

shovel.onclick = () => {
  if (field || ended || busy || drag) return;
  seed = moveFrom = null;
  digging = !digging;
  render();
  playSound('tap');
};

document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && digging && !dialog.open) shovel.click();
});

function uproot(i) {
  const p = garden[i];
  if (!p || field || ended || busy || plots[i].hidden) return;
  const body = document.createElement('div');
  body.className = 'uproot';
  body.innerHTML = `<div class="crop-card" data-grade="${crops[p.type].grade}">
    ${cardFace(p.type, p.price, p.wait, 'uproot-skill', p.power)}</div>
    <span>铲除无法撤销，</span><span>也不会获得金币。</span><span>今天仍可种菜。</span>`;
  popup('确定铲除这株蔬果？', body, '确认铲除', () => {
    garden[i] = null;
    digging = false;
    moveFrom = seed = null;
    render();
    scatter(plots[i]);
    playSound('pull', .8);
  });
}

function movePlant(from, to, dragged = false) {
  if (field || busy || ended || !garden[from] || plots[to].hidden) return;
  moveFrom = null;
  [garden[from], garden[to]] = [garden[to], garden[from]];
  render();
  if (from === to) return;
  playSound('move');
  if (reduceMotion.matches) return;
  const a = plots[from].getBoundingClientRect(), b = plots[to].getBoundingClientRect();
  // 两株沿错开的弧线互换。拖动时第一株已经跟着手指到了目标格。
  function hop(i, dx, dy) {
    const duration = 310;
    plots[i].animate({zIndex: [2, 2]}, duration);
    plots[i].querySelector('.veg').animate({
      translate: [`${dx}px ${dy}px`, `${dx / 2 - dy * .17}px ${dy / 2 + dx * .17 - a.height * .38}px`, '0 0'],
      scale: [1, 1.13, 1], pointerEvents: ['none', 'none']
    }, {duration, easing: 'ease-out'});
  }
  if (dragged) bounce(plots[to].querySelector('.veg'), .7);
  else hop(to, a.left - b.left, a.top - b.top);
  if (garden[from]) hop(from, b.left - a.left, b.top - a.top);
}

function setRoute(k, route) {
  const expected = preview.count - routes[k].length + route.length;
  routes[k] = route;
  render();
  if (preview.count < expected) {
    $('pickHint').hidden = false;
    $('pickHint').textContent = `取消催熟后，已移除 ${expected - preview.count} 株未成熟的蔬果`;
  }
}

function pickCell(i, tap = false) {
  if (!field || busy || plots[i].disabled) return;
  const before = preview;
  const route = routes[activeRound].slice();
  const n = route.indexOf(i);
  if (n >= 0 && !tap) return; // 划过已选作物不会撤回。
  if (n >= 0) route.splice(n, 1);
  else route.push(i);
  setRoute(activeRound, route);
  if (n >= 0) playSound('tap');
  else if (preview.extraCount > before.extraCount) {
    playSound('bonus');
    bounce($('summary').querySelector('.total'), .65);
  } else playSound('pick', 1 + (route.length - 1) * .055);
  if (n < 0 && before.total > preview.total) {
    const prior = before.rounds[activeRound];
    const reason = prior.pineapple ? '菠萝翻倍失效' : field[i].type === 'pear' ? '梨不再留田' :
      route.length === 4 && route.some(j => field[j].type === 'orange') ? '超过 3 株，橙子不再加价' : '收获顺序改变';
    $('pickHint').textContent = `${reason}，少赚 ${before.total - preview.total} 金币`;
  }
  bounce(plots[i].querySelector('.veg'), .86);
}

$('choices').onclick = event => {
  const card = event.target.closest('.seed');
  if (!card || field || busy) return;
  moveFrom = null;
  digging = false;
  seed = seed === card.dataset.type ? null : card.dataset.type;
  render();
  playSound(seed ? 'card' : 'tap');
};

board.onclick = event => {
  const cell = event.target.closest('.plot');
  // 收菜时的指针操作由手势处理，保留键盘和辅助设备的点击。
  if (!cell || cell.disabled || busy || (field && event.detail)) return;
  const i = Number(cell.dataset.cell);
  if (field) pickCell(i, true);
  else if (digging) uproot(i);
  else if (seed) place(i, seed);
  else if (moveFrom !== null) movePlant(moveFrom, i);
  else if (garden[i]) {
    moveFrom = i;
    render();
    playSound('tap');
  }
};

// 移动超过阈值才开始拖放或连选，抬手不结算。
let drag;
function cellAt(event) {
  // 拖种、换位和划选只认地块，避免前排贴纸伸入后排或地缝造成误选。
  return document.elementsFromPoint(event.clientX, event.clientY).find(el => el.classList.contains('plot'));
}

function moveDrag(event) {
  if (drag?.id !== event.pointerId) return;
  const {clientX: x, clientY: y} = event;
  if (!drag.active) {
    if (Math.hypot(x - drag.x, y - drag.y) < 7) return;
    drag.active = true;
    drag.host.setPointerCapture(event.pointerId);
    if (!field) {
      const tool = drag.source === shovel;
      drag.ghost = tool ? shovel.querySelector('.spade').cloneNode(true) : drag.source.querySelector('.veg').cloneNode();
      drag.ghost.classList.add('ghost');
      document.body.append(drag.ghost);
      drag.source.classList.add('lifted');
      board.classList.toggle('digging', tool);
      board.classList.toggle('planting', !tool);
    } else {
      pickCell(Number(drag.source.dataset.cell));
    }
  }
  let cell = cellAt(event);
  if (drag.source === shovel && cell && !garden[cell.dataset.cell]) cell = null;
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
  board.classList.toggle('digging', digging);
  if (event.type !== 'pointerup' || busy) return;
  const cell = cellAt(event);
  if (!cell) return;
  const i = Number(cell.dataset.cell);
  if (source === shovel) uproot(i);
  else if (type) place(i, type);
  else if (field) pickCell(i);
  else movePlant(Number(source.dataset.cell), i, true);
}

for (const host of [$('choices'), board.parentElement]) {
  host.onpointerdown = event => {
    const source = event.target.closest('.seed, .plot, #shovel');
    if (!source || source.disabled || !event.isPrimary || event.button !== 0 || busy || drag?.active) return;
    if (source.classList.contains('plot') && (digging || (!field && !garden[source.dataset.cell]))) return;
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
  if (preview.chances) {
    preview = harvest(field, routes, delivered.length, Math.random);
    const {next, count, extraCount, total, chances, hits} = preview;
    save({next, count, extraCount, total, chances, hits});
    if (!reduceMotion.matches) showHarvest(showField(), true);
  }
  if (!preview.count || reduceMotion.matches) return finish(preview);
  busy = true;
  $('restart').disabled = $('catalog').disabled = true;
  board.inert = true;
  $('summary').inert = true;
  $('pickHint').hidden = true;
  $('note').textContent = '再点「下一天」可跳过动画';
  $('prompt').textContent = '正在收菜…';

  const result = preview;
  let stop, balance = score, paid = false;
  // 即使模块加载超时、绘制中断或玩家连续跳过，也只交付这一次的预览结果。
  const timeout = setTimeout(done, 9000);
  function done() {
    if (!busy || preview !== result) return;
    clearTimeout(timeout);
    stop?.();
    game.classList.remove('settling', 'fade-board');
    $('payout').hidden = true;
    finish(result, paid);
  }
  $('collect').onclick = done;
  const fx = await effects;
  if (!fx || preview !== result) return done();

  const items = $('summary').querySelectorAll('.chain > span');
  const radios = $('summary').querySelectorAll('input[name=round]');
  const steps = result.rounds.flatMap((r, k) => r.route.map((i, n) => ({
    cell: plots[i], type: field[i].type, round: k, number: n + 1,
    growth: result.growth[i]?.map(g => ({...g, cell: plots[g.target]})),
    echoes: r.echoes[n].filter(sale => !sale.extra).map(sale => {
      const from = sale.harvest?.target ?? r.route[sale.from];
      return {cell: plots[from], type: field[from].type};
    }),
    extra: r.echoes[n].some(sale => sale.extra),
    boost: r.boosts[n], income: r.income[i]
  })));

  function settle() {
    if (reduceMotion.matches) return done();
    // 彩纸落完便停画布。再留一拍给总额，淡出期间仍能一键跳过。
    stop();
    const order = orders[delivered.length], next = orders[delivered.length + 1];
    const fadeBoard = score + result.total >= goal.max
      ? !next || next.cols !== order.cols || next.rows !== order.rows
      : day === deadline();
    game.classList.add('settling');
    if (fadeBoard) game.classList.add('fade-board');
    const fade = $('payout').animate({
      opacity: [1, 0], transform: ['translateY(0)', 'translateY(-.52em)']
    }, {duration: 280, delay: 160, easing: 'ease-in', fill: 'forwards'});
    stop = () => fade.cancel();
    fade.onfinish = () => {
      if (preview !== result || !busy) return;
      done();
      if (fadeBoard) board.animate({opacity: [0, 1]}, 340);
      $('note').animate({opacity: [0, 1]}, 260);
      if (ended) {
        $('summary').animate({opacity: [0, 1]}, 300);
        return;
      }
      // 从后排到前排，只让刚收过的蔬果重新长出。留田的蔬果保持原位。
      for (const {cell} of steps) {
        const i = Number(cell.dataset.cell);
        const row = Math.floor(i / side) + i % side;
        cell.querySelector('.crop').animate({
          opacity: [0, 1, 1], scale: [.64, 1.04, 1], translate: ['0 14%', '0 -2%', '0 0']
        }, {duration: 340, delay: row * 32, easing: 'ease-out', fill: 'backwards'});
      }
    };
  }

  try {
    stop = fx.play(steps, {
      pick(n) {
        const {round, number, echoes} = steps[n];
        playSound(echoes.length ? 'echo' : 'pull', 1 + (number - 1) * .035);
        if (number === 1 && radios.length) radios[round].checked = true;
        const label = routes.length > 1 ? `第 ${round + 1} 轮` : '正在收菜';
        $('prompt').textContent = steps[n].extra ? '金桔触发，额外复售 1 次！' : `${label} · ${number} / ${routes[round].length}`;
        items[n].classList.add('sold');
        steps[n].cell.classList.add('pop');
      },
      credit(n) {
        balance += steps[n].income;
        displayScore(balance);
        bounce($('score'), 1.4);
        playSound('coin', 1 + n * .022);
      },
      payout() {
        paid = true;
        playSound('payout');
        if (balance !== score + result.total) {
          displayScore(score + result.total);
          bounce($('score'), 1.4);
        }
        $('payout').textContent = `+${result.total} 金币`;
        $('payout').hidden = false;
      },
      done: settle
    });
  } catch (error) {
    console.warn('跳过收菜动画', error);
    done();
  }
}

function finish(result, paid = false) {
  score += result.total;
  garden = result.next;
  receipts.push({count: result.count, extraCount: result.extraCount, total: result.total, chances: result.chances, hits: result.hits});
  if (result.total && !paid) bounce($('score'), 1.4);
  busy = false;
  board.inert = false;
  $('summary').inert = false;
  $('restart').disabled = $('catalog').disabled = false;
  const success = score >= goal.max;
  if (success || day === deadline()) playSound(success ? 'order' : 'stamp');
  else if (!paid) playSound(result.count ? 'payout' : 'deal');
  if (success ? delivered.length < orders.length - 1 : day < deadline()) {
    if (success) {
      delivered.push(day);
      score = 0;
    }
    day++;
    morning(garden);
    deal();
    if (success) {
      scatter();
      bounce($('note'), .72);
    }
    return;
  }

  endGame(success);
}

function endGame(success) {
  ended = true;
  seed = field = preview = null;
  routes = [];
  save();
  showField();
  displayScore(score);
  $('pickHint').hidden = true;
  document.querySelector('ol').hidden = true;
  $('prompt').textContent = success ? '大丰收！全部交单' : `第 ${delivered.length + 1} 单还差 ${goal.max - score} 金币`;
  $('choices').hidden = true;
  $('summary').hidden = false;
  const sum = list => list.reduce((value, r) => value + r.total, 0);
  $('summary').innerHTML = [...delivered, day].map((end, i) =>
    `<div class="line">第 ${i + 1} 单 · 第 ${end} 天 <strong>${sum(receipts.slice(delivered[i - 1] ?? 0, end))} / ${targets[i]}</strong></div>`).join('') +
    `<p class="total">${day} 天收入 ${sum(receipts)} 金币</p>`;
  $('note').textContent = success ? '四张订单都完成了！再试试其他搭配吧' : '把大蒜种在荔枝旁，先收荔枝，再收樱桃和大蒜。';
  $('actions').innerHTML = '<button class="primary" id="retry">再玩一局</button>';
  $('retry').onclick = newGame;
  if (success) scatter();
}

document.documentElement.style.setProperty('--crop-sheet', `url("${cropAtlas.image}") 0 0 / ${cropAtlas.grid * 100}% auto no-repeat`);
document.querySelector('h1').insertAdjacentHTML('afterbegin', icon('cabbage'));
resume();
