// Pure business rule (no DB, no AI): easy to unit-test and explain.
// A material needs reordering when available < min_stock.
// Suggested quantity refills it up to target_stock.
export function needsReorder({ available, min_stock }) {
  return Number(available) < Number(min_stock);
}

export function suggestQuantity({ available, target_stock }) {
  return Math.max(0, Math.ceil(Number(target_stock) - Number(available)));
}

export function priorityFor({ available, min_stock }) {
  const ratio = Number(available) / Number(min_stock || 1);
  if (ratio <= 0.25) return 'high';
  if (ratio <= 0.6) return 'medium';
  return 'low';
}
