export type Piece = { kind: "same" | "added" | "removed"; text: string };

/** Compares two texts word by word. If little is shared, the whole text is shown as replaced. */
export function wordDiff(before: string, after: string): Piece[] {
  const a = before.match(/\S+\s*/g) ?? [];
  const b = after.match(/\S+\s*/g) ?? [];
  // length[i][j] is how many words a[i..] and b[j..] share, in order.
  const length = Array.from({ length: a.length + 1 }, () => new Array<number>(b.length + 1).fill(0));
  for (let i = a.length - 1; i >= 0; i--)
    for (let j = b.length - 1; j >= 0; j--) length[i]![j] = a[i] === b[j] ? length[i + 1]![j + 1]! + 1 : Math.max(length[i + 1]![j]!, length[i]![j + 1]!);

  if (a.length && b.length && length[0]![0]! < Math.max(a.length, b.length) / 2) return [{ kind: "removed", text: `${before} ` }, { kind: "added", text: after }];

  const pieces: Piece[] = [];
  const add = (kind: Piece["kind"], text: string) => {
    const last = pieces.at(-1);
    if (last?.kind === kind) last.text += text;
    else pieces.push({ kind, text });
  };
  let i = 0, j = 0;
  while (i < a.length || j < b.length) {
    if (i < a.length && a[i] === b[j]) { add("same", a[i]!); i++; j++; }
    else if (j >= b.length || (i < a.length && length[i + 1]![j]! >= length[i]![j + 1]!)) add("removed", a[i++]!);
    else add("added", b[j++]!);
  }
  return pieces;
}
