// 在开发机上将按 ID 命名的透明单图打包。游戏和站点构建只读取 assets/crops。
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {createHash} = require('node:crypto');
const sharp = require('sharp');

const root = path.join(__dirname, '..');
const output = path.join(root, 'assets/crops');
const source = path.join(__dirname, 'crops');
const size = 320;

async function pack() {
  const rules = fs.readFileSync(path.join(root, 'crops.js'), 'utf8');
  const ids = vm.runInNewContext(rules + '\nObject.keys(crops)').sort();
  const files = fs.readdirSync(source).filter(f => /\.(webp|png)$/i.test(f));
  const grid = Math.ceil(Math.sqrt(ids.length));
  const width = grid * size;
  const tiles = [];
  const frames = {};
  for (const id of ids) {
    const matches = files.filter(file => path.parse(file).name === id);
    if (matches.length !== 1) throw Error(`${id} 需要一张同名 PNG 或 WebP，找到 ${matches.length} 张`);
    const image = sharp(path.join(source, matches[0]));
    const meta = await image.metadata();
    if (!meta.hasAlpha || meta.width !== meta.height || meta.width < size) {
      throw Error(`${id} 需要带透明通道的正方形图片，边长至少 ${size}px`);
    }
    const x = tiles.length % grid;
    const y = Math.floor(tiles.length / grid);
    frames[id] = [x, y];
    const input = await image.resize(size, size).png().toBuffer();
    tiles.push({input, left: x * size, top: y * size});
  }
  const unused = files.filter(f => !ids.includes(path.parse(f).name));
  if (unused.length) throw Error('未配置的蔬果图片 ' + unused.join(', '));

  const image = await sharp({create: {width, height: width, channels: 4, background: '#0000'}})
    .composite(tiles).webp({quality: 90, effort: 5}).toBuffer();
  const hash = createHash('sha256').update(image).digest('hex').slice(0, 12);
  const atlas = {image: 'assets/crops/atlas.webp?v=' + hash, grid, frames};
  fs.mkdirSync(output, {recursive: true});
  fs.writeFileSync(path.join(output, 'atlas.webp'), image);
  fs.writeFileSync(path.join(output, 'atlas.js'),
    '// 由 .art/pack.cjs 生成，坐标为从 0 开始的 [列, 行]。\nconst cropAtlas = ' +
    JSON.stringify(atlas, null, 2).replace(/\[\s+(\d+),\s+(\d+)\s+\]/g, '[$1, $2]') + ';\n');
  console.log(`${ids.length} 种蔬果，${width} × ${width}，${image.length} 字节`);
}

pack();
