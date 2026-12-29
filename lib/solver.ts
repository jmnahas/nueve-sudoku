const nine = Array.from({ length: 9 }, (_, i) => i);
export const units = nine.flatMap((i) => [
  nine.map((j) => 9 * i + j),
  nine.map((j) => 9 * j + i),
  nine.map(
    (j) =>
      27 * Math.floor(i / 3) + 3 * (i % 3) + 9 * Math.floor(j / 3) + (j % 3),
  ),
]);

export function shuffle<T>(array: T[]) {
  for (let i = array.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [array[i], array[j]] = [array[j], array[i]];
  }
  return array;
}

// Backtrack from the most constrained cell. Stop at the second solution.
export function solve(input: number[], random = false) {
  const a = [...input],
    masks = Array(27).fill(0);
  const group = (i: number) =>
    18 + Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
  let count = 0,
    answer: number[] = [];
  function toggle(i: number, n: number) {
    masks[Math.floor(i / 9)] ^= 1 << n;
    masks[9 + (i % 9)] ^= 1 << n;
    masks[group(i)] ^= 1 << n;
  }
  a.forEach((v, i) => {
    if (v) toggle(i, v);
  });
  function search() {
    let pos = -1,
      best = 10,
      options = 0;
    for (let i = 0; i < 81; i++)
      if (!a[i]) {
        const bits =
          1022 &
          ~(masks[Math.floor(i / 9)] | masks[9 + (i % 9)] | masks[group(i)]);
        if (!bits) return;
        let size = 0;
        for (let m = bits; m; m &= m - 1) size++;
        if (size < best) {
          best = size;
          pos = i;
          options = bits;
          if (size === 1) break;
        }
      }
    if (pos === -1) {
      count++;
      answer = [...a];
      return;
    }
    for (const j of random ? shuffle([...nine]) : nine) {
      const n = j + 1;
      if (!(options & (1 << n))) continue;
      a[pos] = n;
      toggle(pos, n);
      search();
      toggle(pos, n);
      a[pos] = 0;
      if (count >= 2 || (random && count)) return;
    }
  }
  search();
  return { answer, count };
}
