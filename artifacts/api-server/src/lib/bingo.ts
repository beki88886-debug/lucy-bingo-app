export interface BingoCardData {
  id: number;
  B: (number | string)[];
  I: (number | string)[];
  N: (number | string)[];
  G: (number | string)[];
  O: (number | string)[];
}

function sampleRange(min: number, max: number, count: number): number[] {
  const pool: number[] = [];
  for (let i = min; i <= max; i++) pool.push(i);
  const result: number[] = [];
  for (let i = 0; i < count; i++) {
    const idx = Math.floor(Math.random() * pool.length);
    result.push(pool[idx]);
    pool.splice(idx, 1);
  }
  return result;
}

export function generateCard(id: number): BingoCardData {
  const B = sampleRange(1, 15, 5);
  const I = sampleRange(16, 30, 5);
  const N: (number | string)[] = sampleRange(31, 45, 5);
  const G = sampleRange(46, 60, 5);
  const O = sampleRange(61, 70, 5);
  N[2] = "FREE";
  return { id, B, I, N, G, O };
}

export function checkBingo(card: BingoCardData, calledNumbers: number[]): boolean {
  const calledSet = new Set(calledNumbers);

  const isMarked = (val: number | string): boolean => {
    if (val === "FREE") return true;
    return calledSet.has(val as number);
  };

  const cols = ["B", "I", "N", "G", "O"] as const;
  const grid: (number | string)[][] = cols.map((c) => card[c]);

  // Check rows
  for (let row = 0; row < 5; row++) {
    if (cols.every((_, ci) => isMarked(grid[ci][row]))) return true;
  }

  // Check columns
  for (let ci = 0; ci < 5; ci++) {
    if (grid[ci].every((v) => isMarked(v))) return true;
  }

  // Check diagonals
  if ([0, 1, 2, 3, 4].every((i) => isMarked(grid[i][i]))) return true;
  if ([0, 1, 2, 3, 4].every((i) => isMarked(grid[i][4 - i]))) return true;

  return false;
}
