import { describe, expect, it } from 'vitest';
import { collectionTotals, targetSlots } from './collectionProfiles';

describe('target collection snapshot', () => {
  it('keeps owned, incoming and missing deck slots distinct', () => {
    expect(collectionTotals()).toEqual({ total: 70, owned: 16, incoming: 15, missing: 39 });
  });

  it('does not count incoming copies as owned', () => {
    const terraforming = targetSlots().find((x) => x.id === 'terraforming');
    expect(terraforming).toMatchObject({ wanted: 1, owned: 0, incoming: 1, missing: 0, state: 'incoming' });
  });

  it('marks absent engine cards as missing', () => {
    const treasures = targetSlots().find((x) => x.id === 'treasures-of-the-kings');
    expect(treasures).toMatchObject({ wanted: 3, owned: 0, incoming: 0, missing: 3, state: 'missing' });
  });
});
