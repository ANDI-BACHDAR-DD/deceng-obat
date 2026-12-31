/** The next round size of a measuring tube above the range, so that a mark always lies beyond "too much". */
export function tubeFor(highMl: number): { size: number; mark: number; label: number } {
  const size = [1, 2, 3, 5, 10, 15, 20, 30].find((entry) => entry >= highMl * 1.25) ?? 40;
  return size <= 3 ? { size, mark: 0.1, label: 0.5 } : size <= 5 ? { size, mark: 0.5, label: 1 } : size <= 20 ? { size, mark: 0.5, label: 2.5 } : { size, mark: 1, label: 5 };
}
