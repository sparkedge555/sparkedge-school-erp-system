// Loads the SparkEdge logo once as a PNG data-URL so it can be embedded in
// generated PDFs (marksheets, certificates, ...). Caches both a full-colour
// and a desaturated (black & white print friendly) version.

let colorLogoCache = null;
let bwLogoCache = null;

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function getLogoDataUrl(mode = 'color') {
  if (mode === 'bw' && bwLogoCache) return bwLogoCache;
  if (mode === 'color' && colorLogoCache) return colorLogoCache;

  const img = await loadImage('/icon-192.png');
  const canvas = document.createElement('canvas');
  canvas.width = img.width;
  canvas.height = img.height;
  const ctx = canvas.getContext('2d');
  ctx.drawImage(img, 0, 0);

  if (mode === 'bw') {
    const data = ctx.getImageData(0, 0, canvas.width, canvas.height);
    const px = data.data;
    for (let i = 0; i < px.length; i += 4) {
      const gray = px[i] * 0.3 + px[i + 1] * 0.59 + px[i + 2] * 0.11;
      px[i] = gray; px[i + 1] = gray; px[i + 2] = gray;
    }
    ctx.putImageData(data, 0, 0);
    bwLogoCache = canvas.toDataURL('image/png');
    return bwLogoCache;
  }

  colorLogoCache = canvas.toDataURL('image/png');
  return colorLogoCache;
}

/** A small palette so every generated document (colour vs. B&W) stays consistent. */
export function paletteFor(mode) {
  if (mode === 'bw') {
    return {
      headerBg: [30, 30, 30],
      headerText: [255, 255, 255],
      brandText: [90, 90, 90],
      accentText: [40, 40, 40],
      rowStripe: [242, 242, 242],
      bodyText: [20, 20, 20],
      mutedText: [110, 110, 110],
      line: [200, 200, 200],
      due: [55, 55, 55],
      overdue: [0, 0, 0],
    };
  }
  return {
    headerBg: [17, 20, 33],
    headerText: [255, 255, 255],
    brandText: [139, 123, 255],
    accentText: [109, 91, 255],
    rowStripe: [245, 246, 250],
    bodyText: [20, 20, 30],
    mutedText: [110, 110, 120],
    line: [220, 220, 230],
    due: [180, 95, 6],
    overdue: [193, 38, 38],
  };
}
