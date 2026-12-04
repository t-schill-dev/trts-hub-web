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

  it('shows the open project first and keeps earlier projects together below', async () => {
    const list = async () => [
      file({ id: 'a', name: 'New brief.pdf', projectId: 'p2', projectName: 'Second course', projectPhase: 'project' }),
      file({ id: 'b', name: 'Old handbook.pdf', projectId: 'p1', projectName: 'First course', projectPhase: 'closed' }),
    ];
    const w = mount(FilesPanel, { props: { files: api({ list }), mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    const folderText = w.findAll('section.file-folder')[0]!.text();
    expect(folderText).toContain('New brief.pdf');
    expect(folderText).not.toContain('Old handbook.pdf');
    const earlier = w.find('details.earlier-projects');
    expect(earlier.text()).toContain('Earlier projects (1)');
    expect(earlier.text()).toContain('First course');
    expect(earlier.text()).toContain('Old handbook.pdf');
  });

  it('a contact who is not a client yet gets only the proposal upload', async () => {
    const upload = vi.fn(async () => {});
    const w = mount(FilesPanel, { props: { files: api({ upload }), mode: 'owner', ownerName: 'Saige', proposalOnly: true } });
    await flushPromises();
    expect(w.findAll('h3').map((h) => h.text())).toEqual(['From Saige']);
    expect(w.find('select').exists()).toBe(false);
    const input = w.find('input[type=file]');
    Object.defineProperty(input.element, 'files', { value: [new File(['%PDF'], 'Proposal.pdf')] });
    await input.trigger('change');
    await flushPromises();
    expect(upload).toHaveBeenCalledWith(expect.anything(), { purpose: 'proposal' }, expect.any(Function));
  });

  it('lists a past project without its files once they have been removed', async () => {
    const list = async () => [
      file({ id: 'a', name: 'Old handbook.pdf', projectId: 'p1', projectName: 'First course', projectPhase: 'closed', expiredAt: '2027-06-10T10:00:00Z' }),
    ];
    const w = mount(FilesPanel, { props: { files: api({ list }), mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    const earlier = w.find('details.earlier-projects');
    expect(earlier.text()).toContain('First course');
    expect(earlier.text()).toContain('1 file was removed on');
    expect(earlier.text()).not.toContain('Old handbook.pdf');
    expect(earlier.text()).not.toContain('Download');
  });

  it('tells a local copy to upload on UAT', async () => {
    const upload = vi.fn(async () => {
      throw new ApiError(503, 'storage_local_only');
    });
    const w = mount(FilesPanel, { props: { files: api({ upload }), mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    const input = w.find('input[type=file]');
    Object.defineProperty(input.element, 'files', { value: [new File(['%PDF'], 'A.pdf')] });
    await input.trigger('change');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain('UAT portal');
  });

  it('the staff preview of a client files list shows the same list with nothing to upload or download', async () => {
    const w = mount(FilesPanel, { props: { files: api(), mode: 'client', ownerName: 'Saige', previewOnly: true } });
    await flushPromises();
    expect(w.find('input[type=file]').exists()).toBe(false);
    expect(w.text()).toContain('Handbook.pdf');
    const download = w.findAll('button').find((b) => b.text().startsWith('Download'));
    expect(download!.attributes('disabled')).toBeDefined();
  });
});

describe('before the project is set up', () => {
  it('lists what was shared, but offers no upload', async () => {
    const w = mount(FilesPanel, { props: { files: api(), mode: 'client', ownerName: 'Saige', uploadsWaiting: true } });
    await flushPromises();
    expect(w.find('input[type=file]').exists()).toBe(false);
    expect(w.text()).toContain('Uploads open once your project is set up');
    expect(w.text()).toContain('Handbook.pdf');
  });
});

describe('upload failure messages name the step', () => {
  it.each([
    ['upload_file_unreadable', 'could not read the file'],
    ['upload_start_failed', 'could not start'],
    ['upload_check_failed', 'last check did not finish'],
  ])('%s', async (code, text) => {
    const upload = vi.fn(async () => {
      throw new ApiError(0, code);
    });
    const w = mount(FilesPanel, { props: { files: api({ upload }), mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    const input = w.find('input[type=file]');
    Object.defineProperty(input.element, 'files', { value: [new File(['x'], 'a.mp4')] });
    await input.trigger('change');
    await flushPromises();
    expect(w.find('[role=alert]').text()).toContain(text);
  });
});
