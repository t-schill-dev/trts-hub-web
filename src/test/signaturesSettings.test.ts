import { describe, expect, it } from 'vitest';
import { saveMailSignatureRequest } from '../contract';

describe('signature settings', () => {
  it('accepts a name with both texts and refuses an empty one', () => {
    expect(saveMailSignatureRequest.safeParse({ name: 'General', html: '<p>Hi</p>', plain: 'Hi' }).success).toBe(true);
    expect(saveMailSignatureRequest.safeParse({ name: ' ', html: '<p>Hi</p>', plain: 'Hi' }).success).toBe(false);
    expect(saveMailSignatureRequest.safeParse({ name: 'x', html: '', plain: 'Hi' }).success).toBe(false);
  });
});
