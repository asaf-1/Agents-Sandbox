// How big a drawing looks on the phone's screen: a picture of the element is
// taken, and the pixels that are not the background are measured. Android's own
// numbers are not enough for a drawing: for a curve they include points nobody
// sees, so a round icon reads wider than it is.

// Unpacking a PNG picture.
import { inflateSync } from "node:zlib";

// A picture as Android sends it (PNG, 8 bits a colour), as rows of pixels.
function readPng(png: Buffer) {
  const width = png.readUInt32BE(16);
  const height = png.readUInt32BE(20);
  const channels = { 2: 3, 6: 4 }[png[25]];
  if (!channels || png[24] !== 8 || png[28] !== 0) {
    throw new Error("the screen's picture is not a plain 8-bit PNG");
  }
  // The packed parts ("IDAT"), joined and unpacked.
  const packed: Buffer[] = [];
  for (let at = 8; at < png.length;) {
    const size = png.readUInt32BE(at);
    if (png.toString("latin1", at + 4, at + 8) === "IDAT") {
      packed.push(png.subarray(at + 8, at + 8 + size));
    }
    at += size + 12;
  }
  const raw = inflateSync(Buffer.concat(packed));
  // Each row is stored as the difference from its neighbours; the first byte
  // says which ones (PNG's five filters).
  const line = width * channels;
  const rows: Buffer[] = [];
  for (let y = 0; y < height; y += 1) {
    const filter = raw[y * (line + 1)];
    const row = Buffer.from(
      raw.subarray(y * (line + 1) + 1, (y + 1) * (line + 1)),
    );
    for (let x = 0; x < line; x += 1) {
      const left = x >= channels ? row[x - channels] : 0;
      const up = y ? rows[y - 1][x] : 0;
      const corner = y && x >= channels ? rows[y - 1][x - channels] : 0;
      const guess = left + up - corner;
      const [a, b, c] = [left, up, corner].map((v) => Math.abs(guess - v));
      const nearest = a <= b && a <= c ? left : b <= c ? up : corner;
      row[x] += [0, left, up, (left + up) >> 1, nearest][filter];
    }
    rows.push(row);
  }
  return { width, height, channels, rows };
}

// The width and height of what is drawn inside an element, in the screen's own
// pixels. The background is the element's top left corner.
export async function drawnSize(
  part: ReturnType<typeof $>,
): Promise<{ width: number; height: number }> {
  const element = await part;
  const picture = await driver.takeElementScreenshot(element.elementId);
  const { width, height, channels, rows } = readPng(
    Buffer.from(picture, "base64"),
  );
  const inked = (x: number, y: number) =>
    [0, 1, 2].some(
      (colour) =>
        Math.abs(rows[y][x * channels + colour] - rows[0][colour]) > 40,
    );
  const xs: number[] = [];
  const ys: number[] = [];
  for (let y = 0; y < height; y += 1) {
    for (let x = 0; x < width; x += 1) {
      if (inked(x, y)) {
        xs.push(x);
        ys.push(y);
      }
    }
  }
  if (!xs.length)
    throw new Error(`nothing is drawn in ${String(element.selector)}`);
  const size = (of: number[]) =>
    of.reduce((a, b) => Math.max(a, b)) -
    of.reduce((a, b) => Math.min(a, b)) +
    1;
  return { width: size(xs), height: size(ys) };
}
