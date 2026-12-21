// Draw a fixed pixel-art skyline once per viewport size.
const canvas = document.querySelector('#skyline');
const ctx = canvas.getContext('2d');

function drawSkyline() {
  const pixel = Math.max(2, Math.round(innerHeight / 340));
  const w = canvas.width = Math.ceil(innerWidth / pixel);
  const h = canvas.height = Math.ceil(innerHeight / pixel);
  let seed = 174;
  function random(max) {
    seed = seed * 16807 % 2147483647;
    return Math.floor(seed / 2147483647 * max);
  }
  function rect(x, y, width, height, color) {
    ctx.fillStyle = color;
    ctx.fillRect(x, y, width, height);
  }
  for (let i = 0; i < w * h / 560; i++) {
    const x = random(w);
    const y = random(h * 0.7);
    rect(x, y, 1, 1, ['#b993ff66', '#8b9ade55', '#fbd4ffad'][i % 3]);
    if (i % 19 === 0) {
      rect(x - 1, y, 3, 1, '#afadff91');
      rect(x, y - 1, 1, 3, '#afadff91');
    }
  }
  for (let i = 0; i < 14; i++) {
    const x = random(w);
    const y = random(h * 0.5);
    for (let j = 0; j < 12; j++) rect(x + j * 2, y - j, 2, 1, 'rgba(170,160,255,' + j / 45 + ')');
  }
  const walls = ['#392864', '#241e50', '#141531', '#0b0d23'];
  walls.forEach((color, layer) => {
    for (let x = -5; x < w;) {
      const width = 10 + layer * 2 + random(18);
      const y = Math.floor(h * (0.62 + layer * 0.09)) + random(h * 0.17);
      const neon = x < w / 2 ? '#37d9ef' : '#ff608f';
      rect(x, y, width, h - y, color);
      rect(x + 3, y - 3, width - 8, 3, color);
      if (random(3) === 0) {
        const mast = 6 + random(14);
        rect(x + 5, y - mast, 1, mast, color);
        rect(x + 5, y - mast, 1, 1, neon);
      }
      rect(x, y, width, 1, '#a779ff44');
      rect(x, y + 1, 2, h - y, '#8a75ff20');
      if (layer === 0) { x += width; continue; }
      for (let row = y + 4; row < h; row += 5) {
        for (let col = x + 4; col < x + width - 2; col += 4) {
          const light = random(12);
          if (light > 6) continue;
          rect(col, row, 2, 2, light < 2 ? neon + 'a0' : light === 2 ? '#ffd888aa' : '#7970e358');
        }
      }
      if (random(4) === 0) rect(x + width - 2, y + 1, 1, 8 + random(17), neon);
      x += width + random(3);
    }
  });
}
drawSkyline();
window.addEventListener('resize', drawSkyline);
