import { afterEach, describe, expect, it, vi } from 'vitest';
import contractSource from '../contract/index.ts?raw';
import { api, ApiError, requestBody } from '../lib/api';
import { addNoteResponse, createClientRequest } from '../contract';

const sha256 = async (s: string) =>
  [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s)))]
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');

describe('shared contract copy', () => {
  it('is an unedited copy of the API contract (run npm run sync-contract after API changes)', async () => {
    const [line1, line2, ...rest] = contractSource.split('\n');
    expect(line1).toMatch(/^\/\/ GENERATED: copied from trts-client-portal-service/);
    const stamped = line2!.match(/sha256: ([0-9a-f]{64})$/)?.[1];
    expect(stamped).toBeTruthy();
    expect(await sha256(rest.join('\n'))).toBe(stamped);
  });
});

describe('requests and responses', () => {
  afterEach(() => vi.restoreAllMocks());

  it('refuses a bad request before sending it, naming the field like the API does', () => {
    try {
      requestBody(createClientRequest, {
        organization: { name: 'H' },
        project: { name: 'P' },
        contacts: [{ displayName: 'D', email: 'nope' }],
        approverIndex: 0,
        steps: [{ type: 'info', title: 'Hi' }],
      });
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(ApiError);
      expect((e as ApiError).field).toBe('contacts[0].email');
    }
  });

  it('drops fields the contract does not list, and fails clearly on a wrong shape', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    const reply = (body: unknown) =>
      vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify(body), { status: 201 }));
    reply({ noteId: 'n1', extra: 'x' });
    expect(await api('/x', {}, addNoteResponse)).toEqual({ noteId: 'n1' });
    reply({ note: 'n1' });
    await expect(api('/x', {}, addNoteResponse)).rejects.toMatchObject({ code: 'unexpected_response' });
  });
});
