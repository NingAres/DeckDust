// Trim only uniform near-white/transparent edge bands, not bright details in art.
export function artworkContentBounds({ data, width, height }, stripFrame = false) {
  const blank = (x, y) => {
    const offset = (y * width + x) * 4;
    return data[offset + 3] < 8 || (Math.min(data[offset], data[offset + 1], data[offset + 2]) >= 235
      && Math.max(data[offset], data[offset + 1], data[offset + 2]) - Math.min(data[offset], data[offset + 1], data[offset + 2]) <= 20);
  };
  const edgeBlank = (x, y) => {
    const offset = (y * width + x) * 4;
    const min = Math.min(data[offset], data[offset + 1], data[offset + 2]);
    const max = Math.max(data[offset], data[offset + 1], data[offset + 2]);
    return data[offset + 3] < 8 || (min >= 218 && max - min <= 34);
  };
  const blankColumn = x => { for (let y = 0; y < height; y++) if (!blank(x, y)) return false; return true; };
  const blankRow = y => { for (let x = 0; x < width; x++) if (!blank(x, y)) return false; return true; };
  const maxX = Math.max(1, Math.floor(width * .45)), maxY = Math.max(1, Math.floor(height * .45));
  let left = 0, right = width, top = 0, bottom = height;
  while (left < maxX && blankColumn(left)) left++;
  while (width - right < maxX && blankColumn(right - 1)) right--;
  while (top < maxY && blankRow(top)) top++;
  while (height - bottom < maxY && blankRow(bottom - 1)) bottom--;
  // A large bright region may be intentional scenery; leave that edge alone.
  const broadLeft = left === maxX, broadRight = width - right === maxX;
  const broadTop = top === maxY, broadBottom = height - bottom === maxY;
  if (broadLeft) left = 0;
  if (broadRight) right = width;
  if (broadTop) top = 0;
  if (broadBottom) bottom = height;
  // JPEG/WebP fringes and card art exports can leave a few colored pixels
  // inside an otherwise white border.
  const mostlyBlankColumn = x => { let count = 0; for (let y = 0; y < height; y++) count += Number(edgeBlank(x, y)); return count / height >= .92; };
  const mostlyBlankRow = y => { let count = 0; for (let x = 0; x < width; x++) count += Number(edgeBlank(x, y)); return count / width >= .92; };
  // Count the fringe from the solid margin, not from the image edge.
  // Without a solid margin, require two adjacent near-white lines.
  const extendMargin = (solid, size, isBlank) => {
    const limit = Math.floor(size * .45);
    let end = solid;
    while (end < limit && isBlank(end)) end++;
    return end === limit || end < 2 ? solid : end;
  };
  if (!broadLeft) left = extendMargin(left, width, mostlyBlankColumn);
  if (!broadRight) right = width - extendMargin(width - right, width, x => mostlyBlankColumn(width - 1 - x));
  if (!broadTop) top = extendMargin(top, height, mostlyBlankRow);
  if (!broadBottom) bottom = height - extendMargin(height - bottom, height, y => mostlyBlankRow(height - 1 - y));
  if (stripFrame || !left || right === width) {
    // Some sources have a colored outer fringe followed by a white mat.
    // Find that mat inside the edge zone rather than requiring a white first pixel.
    // A mat can start near the edge but extend farther into the image.
    // Follow only that continuous band; don't search deeper for new ones.
    const frameEnd = (start, step, limit, isBlank, endLimit = limit) => {
      for (let offset = 0; offset < limit - 1; offset++) {
        let position = start + offset * step;
        if (!isBlank(position) || !isBlank(position + step)) continue;
        while (offset < endLimit && isBlank(position)) {
          position += step;
          offset++;
        }
        return offset < endLimit ? position : start;
      }
      return start;
    };
    const sideSearch = Math.floor(width * (stripFrame ? .22 : .04));
    if (left === 0) left = frameEnd(left, 1, sideSearch, mostlyBlankColumn, maxX);
    if (right === width) right = frameEnd(right - 1, -1, sideSearch, mostlyBlankColumn, maxX) + 1;
    if (stripFrame && top === 0) top = frameEnd(top, 1, Math.floor(height * .12), mostlyBlankRow);
    if (stripFrame && bottom === height) bottom = frameEnd(bottom - 1, -1, Math.floor(height * .12), mostlyBlankRow) + 1;
  }
  return { left, top, width: right - left, height: bottom - top };
}

const preparedArt = new Map();
export function stripArtworkBounds(width, height, type) {
  if (width / height >= 3) return { left: 0, top: 0, width, height };
  const cropHeight = Math.max(1, Math.min(height, Math.round(width / 4.3)));
  const focusY = type === 'MINION' || type === 'HERO' ? .25 : .5;
  return { left: 0, top: Math.max(0, Math.min(height - cropHeight, Math.round(height * focusY - cropHeight / 2))), width, height: cropHeight };
}
export function prepareDeckArtwork(url, { stripType, cardFace = false } = {}) {
  const key = `${url}:${stripType || 'full'}:${cardFace}`;
  if (preparedArt.has(key)) return preparedArt.get(key);
  const promise = new Promise(resolve => {
    const image = new Image();
    image.onerror = () => resolve(url);
    image.onload = () => {
      try {
        const canvas = document.createElement('canvas');
        canvas.width = image.naturalWidth; canvas.height = image.naturalHeight;
        const context = canvas.getContext('2d', { willReadFrequently: true });
        context.drawImage(image, 0, 0);
        let bounds;
        if (cardFace === 'signature') {
          // Full-bleed signature art extends lower and wider than the normal portrait.
          bounds = { left: Math.round(canvas.width * .22), top: Math.round(canvas.height * .285),
            width: Math.round(canvas.width * .60), height: Math.round(canvas.height * .16) };
        } else if (cardFace) {
          // Stay inside the illustration above the nameplate, away from mana and frame.
          bounds = { left: Math.round(canvas.width * .28), top: Math.round(canvas.height * .225),
            width: Math.round(canvas.width * .45), height: Math.round(canvas.height * .095) };
        } else {
          bounds = artworkContentBounds(context.getImageData(0, 0, canvas.width, canvas.height), !!stripType);
        }
        if (!cardFace && stripType) {
          const focus = stripArtworkBounds(bounds.width, bounds.height, stripType);
          bounds = { left: bounds.left + focus.left, top: bounds.top + focus.top, width: focus.width, height: focus.height };
        }
        if (!bounds.left && !bounds.top && bounds.width === canvas.width && bounds.height === canvas.height) return resolve(url);
        canvas.width = bounds.width; canvas.height = bounds.height;
        context.drawImage(image, bounds.left, bounds.top, bounds.width, bounds.height, 0, 0, bounds.width, bounds.height);
        resolve(canvas.toDataURL('image/png'));
      } catch { resolve(url); }
    };
    image.src = url;
  });
  if (preparedArt.size >= 32) preparedArt.delete(preparedArt.keys().next().value);
  preparedArt.set(key, promise);
  return promise;
}

