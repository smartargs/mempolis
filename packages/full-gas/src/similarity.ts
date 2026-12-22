const COPY_SHARE = 0.2;

/**
 * Whether `inputs` is an edited copy of `reference`, both one input per tick: at most a fifth of the reference's ticks
 * would have to be inserted, removed or changed to turn one into the other. Independent drivers differ in far more.
 */
export function isCopiedRun(inputs: ArrayLike<number>, reference: ArrayLike<number>): boolean {
  const limit = Math.floor(reference.length * COPY_SHARE);
  if (Math.abs(inputs.length - reference.length) > limit) return false;
  const width = 2 * limit + 1, unreachable = limit + 1;
  let above = new Int32Array(width).fill(unreachable), row = new Int32Array(width);
  for (let j = 0; j <= limit; j++) above[limit + j] = j;
  for (let i = 1; i <= inputs.length; i++) {
    let least = unreachable;
    for (let d = 0; d < width; d++) {
      const j = i + d - limit;
      let edits = unreachable;
      if (j >= 0 && j <= reference.length) {
        if (j > 0) edits = above[d] + (inputs[i - 1] === reference[j - 1] ? 0 : 1);
        if (d + 1 < width) edits = Math.min(edits, above[d + 1] + 1);
        if (d > 0) edits = Math.min(edits, row[d - 1] + 1);
      }
      row[d] = Math.min(edits, unreachable);
      if (row[d] < least) least = row[d];
    }
    if (least > limit) return false;
    [above, row] = [row, above];
  }
  return above[reference.length - inputs.length + limit] <= limit;
}
