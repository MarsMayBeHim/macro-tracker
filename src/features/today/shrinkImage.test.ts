import { describe, expect, it } from 'vitest';
import { fitWithin, MAX_IMAGE_SIDE } from './shrinkImage';

describe('fitWithin', () => {
  it('scales the longest side down to the limit, keeping the shape', () => {
    expect(fitWithin(4032, 3024, MAX_IMAGE_SIDE)).toEqual({ width: 1024, height: 768 });
    expect(fitWithin(3024, 4032, MAX_IMAGE_SIDE)).toEqual({ width: 768, height: 1024 });
  });

  it('never scales small photos up', () => {
    expect(fitWithin(640, 480, MAX_IMAGE_SIDE)).toEqual({ width: 640, height: 480 });
  });

  it('keeps at least 1px for extreme shapes', () => {
    expect(fitWithin(100000, 10, MAX_IMAGE_SIDE)).toEqual({ width: 1024, height: 1 });
  });
});
