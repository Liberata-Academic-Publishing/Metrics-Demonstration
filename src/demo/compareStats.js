// Numbers behind the Compare readout on Graphs -> Cluster: how visible is a group of people in a given matrix?

/** Matrix of one view, re-indexed to the people (and order) of the two-step graph so every view shares one layout. */
export function reorder(matrix, scholars) {
  return scholars.map((a) => scholars.map((b) => matrix[a.id][b.id]));
}

/**
 * How strongly `group` (person ids) is linked in `values` (rows and columns follow `scholars`).
 * linked/total: pairs with any link in either direction; strength: mean link over all pairs of the group;
 * lift: that strength divided by the mean over every other pair of the same people (pairs of `exclude` groups left out).
 */
export function pairStats(values, scholars, group, exclude = []) {
  const at = new Map(scholars.map((s, i) => [s.id, i]));
  const link = (i, j) => values[i][j] + values[j][i];
  const total = (group.length * (group.length - 1)) / 2;
  let linked = 0;
  let sum = 0;
  group.forEach((a, x) => group.slice(x + 1).forEach((b) => {
    if (!at.has(a) || !at.has(b)) return;
    const v = link(at.get(a), at.get(b));
    if (v > 0) { linked += 1; sum += v; }
  }));
  const skip = [group, ...exclude];
  let restSum = 0;
  let restN = 0;
  scholars.forEach((s, i) => scholars.slice(i + 1).forEach((t, k) => {
    const j = i + 1 + k;
    if (skip.some((set) => set.includes(s.id) && set.includes(t.id))) return;
    restSum += link(i, j);
    restN += 1;
  }));
  const strength = total ? sum / total : 0;
  const rest = restN ? restSum / restN : 0;
  return { linked, total, strength, rest, lift: rest > 0 ? strength / rest : Infinity };
}
