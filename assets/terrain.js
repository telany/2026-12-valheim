// Grid coordinates use the world's X/Z axes. One-metre spacing around the village,
// two metres at the perimeter. Low 14 bits = centimetres above -32 m, high bits = ground paint.
window.decodeTerrain = ({ xs, zs, objects, kinds, surface }) => {
  const bytes = atob(surface);
  const width = xs.length,
    height = zs.length;
  const heights = new Float32Array(width * height),
    paint = new Uint8Array(width * height);
  for (let i = 0; i < heights.length; i++) {
    const value = bytes.charCodeAt(2 * i) | (bytes.charCodeAt(2 * i + 1) << 8);
    heights[i] = (value & 16383) / 100 - 32;
    paint[i] = value >>> 14;
  }
  const waterLevel = 30;
  let plan;
  function drawPlan(ctx, project, scale) {
    const left = xs[0],
      top = zs[height - 1],
      size = xs[width - 1] - left;
    if (!plan) {
      plan = document.createElement('canvas');
      plan.width = plan.height = size * 3;
      const c = plan.getContext('2d');
      // Interpolate the same grid as the mesh to trace the shoreline at sub-metre resolution.
      const pixels = c.createImageData(plan.width, plan.height);
      const palette = [0x455e49, 0x876e54, 0x68513c, 0x888279, 0x153b54, 0x21536b, 0x316679, 0xa59973];
      for (let j = 1; j < height; j++)
        for (let i = 0; i < width - 1; i++) {
          const n = j * width + i,
            w = 3 * (xs[i + 1] - xs[i]),
            h = 3 * (zs[j] - zs[j - 1]);
          const x = 3 * (xs[i] - left),
            y = 3 * (top - zs[j]);
          for (let v = 0; v < h; v++)
            for (let u = 0; u < w; u++) {
              const a = (u + 0.5) / w,
                b = (v + 0.5) / h;
              const level =
                (1 - b) * ((1 - a) * heights[n] + a * heights[n + 1]) +
                b * ((1 - a) * heights[n - width] + a * heights[n - width + 1]) -
                waterLevel;
              const rgb =
                palette[
                  level < -2 ? 4 : level < -0.5 ? 5 : level < 0 ? 6 : level < 0.18 && !paint[n] ? 7 : paint[n]
                ];
              const k = 4 * ((y + v) * plan.width + x + u);
              pixels.data[k] = rgb >> 16;
              pixels.data[k + 1] = (rgb >> 8) & 255;
              pixels.data[k + 2] = rgb & 255;
              pixels.data[k + 3] = 255;
            }
        }
      c.putImageData(pixels, 0, 0);
      c.scale(3, 3);
      for (const [id, x, , z] of objects) {
        const name = kinds[id];
        if (!/^(Beech|Birch|Oak|FirTree|Pinetree)/.test(name) || name.endsWith('Stub')) continue;
        c.fillStyle = name.includes('small') ? '#344d39' : '#233e35';
        c.strokeStyle = '#77946c';
        c.lineWidth = 0.25;
        c.beginPath();
        c.arc(x - left, top - z, name.includes('small') ? 0.84 : 2.1, 0, Math.PI * 2);
        c.fill();
        c.stroke();
      }
    }
    const [x, y] = project([left, waterLevel, top]);
    ctx.drawImage(plan, x, y, size * scale, size * scale);
  }
  return { xs, zs, objects, kinds, heights, paint, waterLevel, drawPlan };
};
window.villageTerrain = window.decodeTerrain(window.VALHEIM_TERRAIN);
