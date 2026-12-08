/** Russian plural: `ruPlural(3, ["трек", "трека", "треков"])` → `трека`. */
export function ruPlural(
  value: number,
  [one, few, many]: readonly [string, string, string],
): string {
  const n = Math.abs(value) % 100;
  const last = n % 10;
  if (n > 10 && n < 20) return many;
  if (last === 1) return one;
  if (last >= 2 && last <= 4) return few;
  return many;
}

/** English plural: `enPlural(1, ["track", "tracks"])` → `track`. */
export function enPlural(value: number, [one, other]: readonly [string, string]): string {
  return Math.abs(value) === 1 ? one : other;
}

/** French plural: zero and one are singular: `frPlural(0, ["piste", "pistes"])` → `piste`. */
export function frPlural(value: number, [one, other]: readonly [string, string]): string {
  return Math.abs(value) < 2 ? one : other;
}
