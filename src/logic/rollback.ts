/**
 * Review F5: each phone remembers the highest family copy number it has seen
 * and refuses an older one (an old Drive copy put back, or a sync bug).
 */
export function checkFamilyCopy(lastSeen: number, incoming: number): 'accept' | 'older' {
  return incoming < lastSeen ? 'older' : 'accept';
}
