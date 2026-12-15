import test from 'node:test';
import assert from 'node:assert/strict';
import {
  detectNewKdsTickets,
  KDS_CHIME_TONES,
  normalizeKdsChimeSettings,
} from './kdsChime';

test('normalizeKdsChimeSettings provides safe defaults and clamps volume', () => {
  assert.deepEqual(normalizeKdsChimeSettings(undefined), {
    enabled: true,
    tone: 'double',
    volume: 80,
  });

  assert.deepEqual(
    normalizeKdsChimeSettings({
      kdsChimeEnabled: false,
      kdsChimeTone: 'bell',
      kdsChimeVolume: 145,
    }),
    {
      enabled: false,
      tone: 'bell',
      volume: 100,
    }
  );

  assert.deepEqual(
    normalizeKdsChimeSettings({
      kdsChimeVolume: -12,
    }),
    {
      enabled: true,
      tone: 'double',
      volume: 0,
    }
  );

  assert.equal(KDS_CHIME_TONES.includes('ding'), true);
});

test('detectNewKdsTickets ignores known tickets and detects new arrivals matching station filter', () => {
  const known = new Set<string>(['ord-1|grill|t1', 'ord-2|bar|t2']);
  const active = [
    { id: 'ord-1|grill|t1', station: 'grill' as const, orderNumber: 'ORD-101', sentAt: 't1' },
    { id: 'ord-2|bar|t2', station: 'bar' as const, orderNumber: 'ORD-102', sentAt: 't2' },
    { id: 'ord-3|grill|t3', station: 'grill' as const, orderNumber: 'ORD-103', sentAt: 't3' },
    { id: 'ord-3|fry|t3', station: 'fry' as const, orderNumber: 'ORD-103', sentAt: 't3' },
  ];

  // When stationFilter is 'all', both unseen tickets appear
  const resAll = detectNewKdsTickets(known, active, 'all');
  assert.deepEqual(
    resAll.newForFilter.map((t) => t.id),
    ['ord-3|grill|t3', 'ord-3|fry|t3']
  );
  assert.deepEqual(resAll.idsToAcknowledge, ['ord-3|grill|t3', 'ord-3|fry|t3']);

  // When stationFilter is 'grill', only grill triggers chime, but both unseen IDs are acknowledged
  // so later switching filter back to 'all' will not trigger a delayed chime for fry.
  const resGrill = detectNewKdsTickets(known, active, 'grill');
  assert.deepEqual(
    resGrill.newForFilter.map((t) => t.id),
    ['ord-3|grill|t3']
  );
  assert.deepEqual(resGrill.idsToAcknowledge, ['ord-3|grill|t3', 'ord-3|fry|t3']);
});

test('detectNewKdsTickets avoids false chimes when a ticket was recalled from recallTickets', () => {
  const known = new Set<string>(['ord-1|grill|t1']);
  const recall = [{ id: 'ord-9|pastry|t0' }];
  const active = [{ id: 'ord-1|grill|t1', station: 'grill' as const, orderNumber: 'ORD-101', sentAt: 't1' }];

  const firstPass = detectNewKdsTickets(known, active, 'all', recall);
  assert.equal(firstPass.newForFilter.length, 0);
  assert.deepEqual(firstPass.idsToAcknowledge, ['ord-9|pastry|t0']);

  for (const id of firstPass.idsToAcknowledge) known.add(id);

  // When ord-9|pastry|t0 moves back to activeTickets on recall, it is already known
  const afterRecall = detectNewKdsTickets(
    known,
    [
      ...active,
      { id: 'ord-9|pastry|t0', station: 'pastry' as const, orderNumber: 'ORD-109', sentAt: 't0' },
    ],
    'all',
    []
  );
  assert.equal(afterRecall.newForFilter.length, 0);
});
