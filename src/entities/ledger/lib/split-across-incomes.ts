import type { DistributionLine, IncomeAllocationLine } from '../model/ledger.types';

interface IncomeBalance {
  incomeId: string;
  amount: number;
}

/** Splits each line across balances in order, keeping both entered totals exact. */
export function splitAcrossIncomes(
  sources: readonly IncomeBalance[],
  lines: readonly DistributionLine[],
): IncomeAllocationLine[] | null {
  const balances = sources.map((source) => ({ ...source }));
  const allocations: IncomeAllocationLine[] = [];
  let index = 0;

  for (const line of lines) {
    const pieces: { incomeId: string; amountFrom: number }[] = [];
    let left = line.amountFrom;
    while (left > 0) {
      const source = balances[index];
      if (!source) return null;
      const amountFrom = Math.min(left, source.amount);
      pieces.push({ incomeId: source.incomeId, amountFrom });
      left -= amountFrom;
      source.amount -= amountFrom;
      if (source.amount === 0) index++;
    }

    // Each allocation must credit at least one minor unit to the destination.
    if (line.amountTo < pieces.length) return null;
    let totalFrom = 0;
    let credited = 0;
    for (const [pieceIndex, piece] of pieces.entries()) {
      totalFrom += piece.amountFrom;
      const proportional = Number(
        (BigInt(totalFrom) * BigInt(line.amountTo)) / BigInt(line.amountFrom),
      );
      const following = pieces.length - pieceIndex - 1;
      const nextCredit = Math.min(line.amountTo - following, Math.max(credited + 1, proportional));
      allocations.push({
        ...piece,
        envelopeId: line.envelopeId,
        amountTo: nextCredit - credited,
      });
      credited = nextCredit;
    }
  }
  return allocations;
}
