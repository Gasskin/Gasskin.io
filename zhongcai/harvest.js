import { Application, Graphics, GraphicsContext, ImageSource, Rectangle, Sprite, Text, Texture } from './vendor/pixi-8.24.0.min.js';

const canvas = document.getElementById('harvestFx');
const app = new Application();
const textures = {};

async function loadSheet() {
  const sheet = new Image();
  sheet.src = cropAtlas.image;
  await sheet.decode();
  const source = new ImageSource({resource: sheet, autoGenerateMipmaps: true});
  const size = sheet.width / cropAtlas.grid;
  for (const [name, [x, y]] of Object.entries(cropAtlas.frames)) {
    const frame = new Rectangle(x * size, y * size, size, size);
    textures[name] = new Texture({source, frame});
  }
}

await Promise.all([
  loadSheet(),
  app.init({
    canvas, autoStart: false, backgroundAlpha: 0, antialias: true,
    width: 1, height: 1, resolution: Math.min(devicePixelRatio, 2),
    preference: ['webgl', 'canvas'], eventMode: 'none'
  })
]);

const coin = new GraphicsContext()
  .circle(0, 1, 11).fill(0xb46320).stroke({color: 0xfff8d2, width: 2})
  .circle(0, -1, 10).fill(0xffca31)
  .circle(0, -1, 7).fill(0xff9d21).stroke({color: 0xffec69, width: 1.5})
  .star(0, -1, 5, 6, 3.4).fill(0xfff599);
const paper = [0xffda47, 0xfff9cd, 0xff8a42, 0x95da47];
const sparkle = new GraphicsContext().star(0, 0, 4, 11, 3.5).fill(0xffffff);
const scrap = new GraphicsContext().roundRect(-3, -6, 6, 12, 2).fill(0xffffff);
const light = new GraphicsContext()
  .star(0, 0, 12, 60, 31).fill({color: 0xffffff, alpha: .46})
  .star(0, 0, 12, 48, 23, Math.PI / 12).fill({color: 0xffffff, alpha: .75})
  .circle(0, 0, 33).stroke({color: 0xffffff, width: 2});

function sticker(type) {
  const sprite = new Sprite(textures[type]);
  sprite.anchor.set(.5);
  return sprite;
}

// 所有坐标相对于 main，页面滚动时画布、地块和钱包一起移动。
export function play(steps, events) {
  const main = canvas.parentElement;
  const targets = new Map();
  function point(element) {
    if (!targets.has(element)) targets.set(element, {});
    return targets.get(element);
  }
  const wallet = point(main.querySelector('.goal .coin'));
  const center = point(main.querySelector('.field'));
  const positions = steps.map(step => point(step.cell.querySelector('.veg')));
  const labels = [];
  let size, labelScale;
  function measure() {
    const area = main.getBoundingClientRect();
    app.renderer.resize(main.clientWidth, main.clientHeight);
    for (const [element, target] of targets) {
      const r = element.getBoundingClientRect();
      target.width = r.width;
      target.x = r.left - area.left + r.width / 2;
      target.y = r.top - area.top + r.height / 2;
    }
    size = Math.max(38, positions[0].width);
    labelScale = Math.max(.44, size / 102);
    // 同时升起的金额和技能名优先靠近各自地块。预留弹出的宽度，播放时不左右跳动。
    const placed = [];
    for (const item of labels) {
      const {pos, lift, start, width} = item;
      const y = pos.y - lift * size;
      const half = width * labelScale * .58;
      const nearby = placed.filter(p => Math.abs(start - p.start) < 530 && Math.abs(y - p.y) < size * .66);
      const slots = [pos.x, ...nearby.flatMap(p => [p.x - p.half - half - 1, p.x + p.half + half + 1])];
      slots.sort((a, b) => Math.abs(a - pos.x) - Math.abs(b - pos.x));
      item.x = slots.find(x => Math.abs(x - center.x) + half <= center.width / 2 &&
        nearby.every(p => Math.abs(x - p.x) >= half + p.half)) ?? pos.x;
      placed.push({x: item.x, y, start, half});
    }
  }

  const frames = [], cues = [];
  function animate(object, start, duration, draw) {
    object.visible = false;
    app.stage.addChild(object);
    frames.push(time => {
      const t = (time - start) / duration;
      object.visible = t >= 0 && t < 1;
      if (object.visible) draw(object, t);
    });
  }

  function label(pos, start, text, color, lift) {
    const tag = new Text({text, style: {
      fontFamily: ['Arial', 'Microsoft YaHei', 'sans-serif'], fontWeight: '900',
      fontSize: 42, fill: color, stroke: {color: 0x593015, width: 8, join: 'round'},
      dropShadow: {color: 0x682f11, distance: 4, blur: 1, alpha: .65}
    }});
    tag.anchor.set(.5);
    tag.zIndex = 3;
    const item = {pos, start, lift, width: tag.width};
    labels.push(item);
    animate(tag, start, 630, (o, t) => {
      const scale = labelScale * (1 - (1 - t) ** 12 + .22 * Math.sin(Math.min(t * 3, 1) * Math.PI));
      o.scale.set(scale);
      o.position.set(item.x, pos.y - size * (lift + .67 * (1 - (1 - t) ** 3)));
      o.alpha = Math.min(1, (1 - t) * 4);
    });
  }

  // 纸屑沿抛物线散开，收尾时从整块田的中心撒出。
  function burst(pos, start, colors, finale = false) {
    const count = finale ? 30 : 11;
    for (let j = 0; j < count; j++) {
      const angle = j * 2.4;
      const piece = new Graphics(j % 3 ? scrap : sparkle);
      piece.tint = colors[j % colors.length];
      animate(piece, start, finale ? 740 : 485, (o, t) => {
        const r = size * (finale ? 3.3 : 1.12);
        const d = (1 - (1 - t) ** 2) * r * (.62 + .19 * (j % 3));
        o.position.set(pos.x + Math.cos(angle) * d,
          pos.y + Math.sin(angle) * d * .62 + r * (t * t - t * 1.24));
        o.rotation = angle + t * (j % 2 ? 5 : -5);
        const s = Math.max(.62, size / 68) * (1 - t ** 3);
        o.scale.set(j % 3 ? s * Math.cos(angle + t * 8) : s, s);
      });
    }
  }

  function flash(pos, start, color, finale = false) {
    const rays = new Graphics(light);
    rays.tint = color;
    animate(rays, start, finale ? 740 : 420, (o, t) => {
      o.position.set(pos.x, pos.y - (finale ? 0 : size * .45));
      o.rotation = t * .44;
      o.scale.set((finale ? center.width / 164 : size / 64) * (1 - (1 - t) ** 4));
      o.alpha = 1 - t ** 1.6;
    });
  }

  // 沿弧线传递技能。复售用被复售蔬果的半透明贴纸，催熟用绿叶。
  function send(from, to, start, duration, object, color, width) {
    const arc = (o, t) => {
      const dx = to.x - from.x, dy = to.y - from.y;
      const bend = Math.sin(Math.PI * t);
      o.position.set(from.x + dx * t + dy * .24 * bend,
        from.y + dy * t - size * .55 * (1 - t) - Math.min(size, Math.abs(dx) * .42) * bend);
    };
    for (let k = 1; k <= 7; k++) {
      const spark = new Graphics(sparkle);
      spark.tint = color;
      animate(spark, start + k * 19, duration, (o, t) => {
        arc(o, t);
        o.scale.set(Math.min(1, size / 60) * (12 - k) / 11);
        o.alpha = (1 - t ** 4) * (1 - k * .09);
      });
    }
    object.zIndex = 2;
    const originalWidth = object.getLocalBounds().width;
    animate(object, start, duration, (o, t) => {
      arc(o, t);
      o.scale.set(width * size / originalWidth * (.55 + .55 * Math.sin(Math.PI * t)));
    });
  }

  function coins(pos, start, count) {
    for (let j = 0; j < count; j++) {
      const side = j % 2 ? 1 : -1;
      const spread = side * (.35 + .22 * j);
      const token = new Graphics(coin);
      token.zIndex = 1;
      animate(token, start + j * 34, 615, (o, t) => {
        const u = t ** 2.5;
        const hop = Math.sin(Math.PI * t);
        o.position.set(pos.x + (wallet.x - pos.x) * u + spread * size * hop,
          pos.y + (wallet.y - pos.y) * u - size * ((1 + j % 3 * .28) * hop + .5 * (1 - u)));
        o.scale.set(Math.max(.64, size / 75) * (.65 + .45 * hop));
      });
    }
    for (let j = 0; j < 3; j++) {
      const glint = new Graphics(sparkle);
      glint.tint = j === 1 ? 0xffbd26 : 0xffe769;
      animate(glint, start + 605 + j * 48, 260, (o, t) => {
        const angle = j * 2.1 - .8;
        const r = wallet.width * (.4 + t);
        o.position.set(wallet.x + Math.cos(angle) * r, wallet.y + Math.sin(angle) * r);
        o.scale.set(Math.sin(Math.PI * t) * wallet.width / 25);
        o.rotation = t;
      });
    }
  }

  let start = 0;
  steps.forEach(({type, income, growth = [], echoes, extra, round, boost}, n) => {
    const pos = positions[n];
    const next = steps[n + 1]?.round === round ? positions[n + 1] : null;
    const boosted = boost > 1;
    const echo = echoes.length > 0;
    const targets = next ? steps[n + 1].echoes : [];
    const interval = type === 'pepper' || targets.length ? 550 : Math.max(300, 500 - n * 55);
    cues.push({time: start, run: () => events.pick(n)});
    // 蓄力、离地、停顿，最后收缩成金币。
    const sprite = sticker(type);
    sprite.zIndex = 1;
    animate(new Graphics().ellipse(0, 0, 1, .3).fill(0x603014), start, 480, (o, t) => {
      o.position.set(pos.x, pos.y + size * .35);
      o.scale.set(size * (.4 - .26 * t));
      o.alpha = .4 * (1 - t);
    });
    animate(sprite, start, 490, (o, t) => {
      const press = Math.sin(Math.PI * Math.min(1, t / .23));
      const lift = Math.max(0, (t - .23) / .77);
      const swell = Math.sin(Math.PI * lift) * (boosted ? .89 : .48);
      const s = size / sprite.texture.width * (1 + swell) * (1 - lift ** 6);
      o.position.set(pos.x, pos.y + size * (.12 * press - lift * (1.72 - lift)));
      o.scale.set(s * (1 - .1 * press));
    });
    if (boosted || echo) {
      flash(pos, start + 96, boosted || extra ? 0xffdb61 : 0xefbdff);
      const effect = [boosted && '×' + boost, echo && (extra ? '复售两次' : '复售')].filter(Boolean).join(' ');
      label(pos, start, effect, boosted || extra ? 0xffcc51 : 0xe7caff, 1);
    }
    burst(pos, start + 170, type === 'melon' ? [0xf4523f, 0xb8e74a, 0xffffff, 0x4aaa4c] : paper);
    const own = income - growth.reduce((sum, g) => sum + (g.amount || 0), 0);
    label(pos, start + 365, '+' + own, 0xffed77, .3);
    coins(pos, start + 395, own >= 20 ? 7 : 4);
    cues.push({time: start + 1040, run: () => events.credit(n)});

    if (type === 'pepper' && next) {
      const flame = new Graphics().moveTo(-17, 0).lineTo(-15, -14).lineTo(-7, -9)
        .lineTo(0, -27).lineTo(11, -11).lineTo(16, -15).lineTo(17, 0)
        .arc(0, 0, 17, 0, Math.PI).closePath().fill(0xf9501b).stroke({color: 0xfffacc, width: 2.5})
        .circle(0, 2, 12).fill(0xffae22).star(0, 2, 4, 10, 4).fill(0xffffc0);
      send(pos, next, start + 300, interval - 300, flame, 0xffb415, .57);
    }
    for (const from of targets) {
      const ghost = sticker(from.type);
      ghost.alpha = .76;
      send(point(from.cell.querySelector('.veg')), next, start + 240, interval - 210, ghost, 0xeabaff, .9);
    }
    for (const {cell, days, amount} of growth) {
      const leaf = new Graphics().ellipse(-5, -4, 5, 10).fill(0xb9ee4e).ellipse(6, 0, 8, 5).fill(0x68bd34);
      const target = point(cell.querySelector('.veg'));
      send(pos, target, start + 130, 255, leaf, 0xcdff6c, .45);
      if (amount) {
        flash(target, start + 305, 0xffe882);
        label(target, start + 370, `多收${days}次 +${amount}`, 0xffed77, .75);
        coins(target, start + 395, Math.min(6, 2 + days));
      } else label(target, start + 370, `催熟${days}天`, 0xc9ff83, .55);
    }
    if (next) start += interval;
    else if (n < steps.length - 1) {
      label(center, start + 525, '第二轮', 0xffe66d, .65);
      start += 1050;
    }
  });
  cues.push({time: start + 1150, run: events.payout});
  flash(center, start + 1150, 0xffec8b, true);
  burst(center, start + 1150, paper, true);
  cues.sort((a, b) => a.time - b.time);
  const began = performance.now();
  function frame() {
    const time = performance.now() - began;
    while (cues.length && cues[0].time <= time) cues.shift().run();
    for (const draw of frames) draw(time);
    if (time >= start + 1900) events.done();
  }
  function stop() {
    app.stop();
    app.ticker.remove(frame);
    resize.disconnect();
    canvas.hidden = true;
    for (const child of app.stage.removeChildren()) child.destroy();
  }
  const resize = new ResizeObserver(measure);
  measure();
  resize.observe(main);
  canvas.hidden = false;
  app.ticker.add(frame);
  app.start();
  return stop;
}
