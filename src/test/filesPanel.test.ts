import { describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import FilesPanel from '../components/FilesPanel.vue';
import { ApiError } from '../lib/api';
import type { FileRecord, FilesApi } from '../lib/filesApi';

const file = (over: Partial<FileRecord> = {}): FileRecord => ({
  id: 'f1',
  folder: 'from_client',
  name: 'Handbook.pdf',
  size: 2048,
  contentType: 'application/pdf',
  readOnly: false,
  addedAt: '2026-12-03T15:00:00Z',
  ...over,
});
const api = (over: Partial<FilesApi> = {}): FilesApi => ({
  list: async () => [file(), file({ id: 'f2', folder: 'signed', name: 'Signed.pdf', readOnly: true })],
  upload: vi.fn(async () => {}),
  downloadUrl: async () => 'https://storage.test/x',
  ...over,
});

describe('files panel', () => {
  it('shows the three folders with accepted types and limit before choosing a file', async () => {
    const w = mount(FilesPanel, { props: { files: api(), mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    expect(w.text()).toContain('Accepted: PDF, Word');
    expect(w.text()).toContain('Up to 1 GB');
    expect(w.findAll('h3').map((h) => h.text())).toEqual(['From you', 'From Saige', 'Signed documents']);
    expect(w.text()).toContain('Handbook.pdf');
  });

  it('clients get no remove button; the owner does; the assistant cannot upload', async () => {
    const client = mount(FilesPanel, { props: { files: api({ remove: vi.fn() }), mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    expect(client.text()).not.toContain('Remove');
    const owner = mount(FilesPanel, { props: { files: api({ remove: vi.fn() }), mode: 'owner', ownerName: 'Saige' } });
    await flushPromises();
    expect(owner.text()).toContain('Remove');
    const assistant = mount(FilesPanel, { props: { files: api(), mode: 'assistant', ownerName: 'Saige' } });
    await flushPromises();
    expect(assistant.find('input[type=file]').exists()).toBe(false);
  });

  it('says in plain words when a file is refused', async () => {
    const upload = vi.fn(async () => {
      throw new ApiError(400, 'file_type_not_accepted');
    });
    const w = mount(FilesPanel, { props: { files: api({ upload }), mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    const input = w.find('input[type=file]');
    Object.defineProperty(input.element, 'files', { value: [new File(['x'], 'run.exe')] });
    await input.trigger('change');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('That file type is not accepted');
  });
});
