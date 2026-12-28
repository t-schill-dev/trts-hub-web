import { describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import axe from 'axe-core';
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
  it('says "Date not recorded" instead of leaving the Added column empty, and puts Add to beside the upload button', async () => {
    const w = mount(FilesPanel, { props: { files: api({ list: async () => [file({ id: 'f9', folder: 'signed', name: 'Old.pdf', addedAt: undefined })], remove: async () => {} }), mode: 'owner', ownerName: 'Saige' } });
    await flushPromises();
    expect(w.get('section.file-folder td[data-label="Added"]').text()).toBe('Date not recorded');
    expect(w.get('.upload-row').find('select').exists()).toBe(true);
    expect(w.get('.upload-row').find('input[type=file]').exists()).toBe(true);
    const remove = w.findAll('button').find((b) => b.text().startsWith('Remove'))!;
    expect(remove.classes()).toEqual(expect.arrayContaining(['danger', 'compact']));
  });

  it('shows one list with who added each file, with accepted types and limit before choosing a file', async () => {
    const w = mount(FilesPanel, { props: { files: api(), mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    expect(w.text()).toContain('Accepted: PDF, Word');
    expect(w.text()).toContain('Up to 1.1 GB');
    expect(w.findAll('h3').map((h) => h.text())).toEqual(['Agreements', 'Project files']);
    const groups = w.findAll('section.file-folder');
    expect(groups[0]!.text()).toContain('Signed.pdf');
    expect(groups[0]!.text()).toContain('Saige');
    expect(groups[1]!.text()).toContain('Handbook.pdf');
    expect(groups[1]!.text()).toContain('You');
  });

  it('a client can remove only their own files, never signed documents; the owner removes any; the assistant cannot upload', async () => {
    const client = mount(FilesPanel, { props: { files: api({ remove: vi.fn() }), mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    const removes = client.findAll('button').filter((b) => b.text().startsWith('Remove'));
    expect(removes).toHaveLength(1);
    expect(removes[0]!.text()).toContain('Handbook.pdf');
    const staffPreview = mount(FilesPanel, { props: { files: api({ remove: vi.fn() }), mode: 'client', ownerName: 'Saige', previewOnly: true } });
    await flushPromises();
    expect(staffPreview.text()).not.toContain('Remove');
    const owner = mount(FilesPanel, { props: { files: api({ remove: vi.fn() }), mode: 'owner', ownerName: 'Saige' } });
    await flushPromises();
    expect(owner.text()).toContain('Remove');
    const assistant = mount(FilesPanel, { props: { files: api(), mode: 'assistant', ownerName: 'Saige' } });
    await flushPromises();
    expect(assistant.find('input[type=file]').exists()).toBe(false);
  });

  it('removing asks first, then removes the file and refreshes the list', async () => {
    let files = [file()];
    const remove = vi.fn(async () => {
      files = [];
    });
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true);
    const w = mount(FilesPanel, { props: { files: api({ list: async () => files, remove }), mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    await w.findAll('button').find((b) => b.text().startsWith('Remove'))!.trigger('click');
    await flushPromises();
    expect(confirm).toHaveBeenCalled();
    expect(remove).toHaveBeenCalledWith('f1');
    expect(w.find('tbody').exists()).toBe(false);
    expect(w.text()).toContain('Handbook.pdf was removed.');
    confirm.mockRestore();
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
    const folderText = w.findAll('section.file-folder')[1]!.text();
    expect(folderText).toContain('New brief.pdf');
    expect(folderText).not.toContain('Old handbook.pdf');
    const earlier = w.find('details.earlier-projects');
    expect(earlier.text()).toContain('Earlier projects (1)');
    expect(earlier.text()).toContain('First course');
    expect(earlier.text()).toContain('Old handbook.pdf');
  });

  it('a contact who is not a client yet gets only the proposal upload', async () => {
    const upload = vi.fn(async () => {});
    const list = async () => [file({ id: 'p', folder: 'from_owner', name: 'Proposal.pdf', purpose: 'proposal', uploadedByRole: 'owner' })];
    const w = mount(FilesPanel, { props: { files: api({ upload, list }), mode: 'owner', ownerName: 'Saige', proposalOnly: true } });
    await flushPromises();
    expect(w.findAll('h3').map((h) => h.text())).toEqual(['Agreements']);
    expect(w.find('select').exists()).toBe(false);
    const input = w.find('input[type=file]');
    Object.defineProperty(input.element, 'files', { value: [new File(['%PDF'], 'Proposal.pdf')] });
    await input.trigger('change');
    await flushPromises();
    expect(upload).toHaveBeenCalledWith(expect.anything(), { purpose: 'proposal' }, expect.any(Function));
  });

  it('puts the proposal and legal documents under Agreements, the rest under Project files, and the admin picks the group', async () => {
    const list = async () => [
      file({ id: 'p', folder: 'from_owner', name: 'Proposal.pdf', purpose: 'proposal', uploadedByRole: 'owner' }),
      file({ id: 'g', folder: 'from_owner', name: 'Guide.pdf', uploadedByRole: 'owner' }),
      file({ id: 'a', folder: 'signed', name: 'Amendment.pdf', readOnly: true, uploadedByRole: 'owner' }),
      file({ id: 'i', folder: 'from_owner', name: 'Invoice 1042.pdf', purpose: 'invoice', uploadedByRole: 'owner' }),
    ];
    for (const mode of ['client', 'owner'] as const) {
      const w = mount(FilesPanel, { props: { files: api({ list }), mode, ownerName: 'Saige' } });
      await flushPromises();
      const [agreements, project, invoices] = w.findAll('section.file-folder').map((g) => g.text());
      expect(project).not.toContain('Invoice 1042.pdf');
      expect(invoices).toContain('Invoice 1042.pdf');
      expect(agreements).toContain('Proposal.pdf');
      expect(agreements).toContain('Amendment.pdf');
      expect(agreements).not.toContain('Guide.pdf');
      expect(project).toContain('Guide.pdf');
    }
    const owner = mount(FilesPanel, { props: { files: api({ list }), mode: 'owner', ownerName: 'Saige' } });
    await flushPromises();
    expect(owner.findAll('.upload-row option').map((o) => o.text())).toEqual([
      'Project files: any file',
      'Invoices: an invoice for the client',
      'Additional agreements: an amendment or other signed or legal document',
    ]);
  });

  it("a client removes only a file they added, and each file says who added it", async () => {
    const list = async () => [
      file({ id: 'm', name: 'Mine.pdf', mine: true, uploadedByRole: 'client', uploadedBy: 'Dana Reyes' }),
      file({ id: 't', name: 'Teammate.pdf', mine: false, uploadedByRole: 'client', uploadedBy: 'Lee Park' }),
      file({ id: 'o', folder: 'from_owner', name: 'Guide.pdf', uploadedByRole: 'owner' }),
    ];
    const client = mount(FilesPanel, { props: { files: api({ list, remove: vi.fn() }), mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    const text = client.text();
    expect(text).toContain('Lee Park');
    expect(text).toContain('Saige');
    const removes = client.findAll('button').filter((b) => b.text().startsWith('Remove'));
    expect(removes.map((b) => b.text())).toEqual(['RemoveMine.pdf']);
    const owner = mount(FilesPanel, { props: { files: api({ list, remove: vi.fn() }), mode: 'owner', ownerName: 'Saige' } });
    await flushPromises();
    expect(owner.findAll('button').filter((b) => b.text().startsWith('Remove'))).toHaveLength(3);
    expect(owner.text()).toContain('Dana Reyes');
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

describe('files context', () => {
  const withStep = [
    file({ id: 'a', name: 'Logo.png', forStep: 'Send your brand files', uploadedByRole: 'client', uploadedBy: 'Dana' }),
    file({ id: 'b', name: 'Plan.pdf', folder: 'from_owner', uploadedByRole: 'owner', forStep: null }),
  ];
  const needed = [{ id: 'i1', label: 'Style guide', stepId: 's1', forStep: 'Send your brand files', projectId: 'p', projectName: 'Course' }];
  const src = (): FilesApi => ({ ...api({ list: async () => withStep }), overview: async () => ({ files: withStep, outstanding: needed }) });

  it('shows real column headers with "For which step" and "Uploaded by", and Still needed', async () => {
    const w = mount(FilesPanel, { props: { files: src(), mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    const heads = w.findAll('th').map((h) => h.text());
    expect(heads).toEqual(expect.arrayContaining(['Name', 'For which step', 'Uploaded by', 'Added', 'Size', 'Document']));
    expect(w.findAll('h2').map((h) => h.text())).toEqual(['Still needed', 'Received']);
    expect(w.get('.still-needed').text()).toContain('Style guide');
    expect(w.get('.still-needed').text()).toContain('When you have a moment');
    expect(w.text()).toContain('Send your brand files');
    expect(w.text()).toContain('Not tied to a step');
    expect(w.text()).not.toMatch(/overdue|missing/i);
    expect(w.find('form[role="search"]').exists()).toBe(false); // no filter bar on the client page
  });

  it('says calmly when nothing is waiting for the client', async () => {
    const w = mount(FilesPanel, { props: { files: { ...api({ list: async () => withStep }), overview: async () => ({ files: withStep, outstanding: [] }) }, mode: 'client', ownerName: 'Saige' } });
    await flushPromises();
    expect(w.text()).toContain('Nothing is waiting for you right now.');
  });

  it('staff can search, filter by uploader, and show only what is outstanding', async () => {
    const w = mount(FilesPanel, { props: { files: src(), mode: 'owner', ownerName: 'Saige' } });
    await flushPromises();
    expect(w.find('form[role="search"]').exists()).toBe(true);
    await w.get('input[type="search"]').setValue('plan');
    await w.get('form[role="search"]').trigger('submit');
    await flushPromises();
    expect(w.text()).toContain('Plan.pdf');
    expect(w.text()).not.toContain('Logo.png');
    await w.get('input[type="search"]').setValue('');
    await w.get('form[role="search"]').trigger('submit');
    await flushPromises();
    await w.findAll('button').find((b) => b.text() === 'Outstanding')!.trigger('click');
    await flushPromises();
    expect(w.text()).toContain('Style guide');
    expect(w.text()).not.toContain('Logo.png');
    expect(w.text()).not.toContain('Received');
  });

  it('has no automated accessibility violations on the client Files page or the staff list', async () => {
    for (const mode of ['client', 'owner'] as const) {
      const w = mount(FilesPanel, { props: { files: src(), mode, ownerName: 'Saige' }, attachTo: document.body });
      await flushPromises();
      const r = await axe.run(w.element, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.html).join(' | ')}`)).toEqual([]);
      w.unmount();
    }
  });
});

describe('renaming uploads and links in Files', () => {
  it('a client renames a file the team uploaded; the ending stays and is not typed again; signed files have no Rename', async () => {
    let files = [file({ name: 'scan0001.pdf' }), file({ id: 'f2', folder: 'signed', name: 'Signed.pdf', readOnly: true })];
    const rename = vi.fn(async (_id: string, name: string) => {
      files = files.map((f) => (f.id === 'f1' ? { ...f, name: `${name}.pdf` } : f));
      return `${name}.pdf`;
    });
    const w = mount(FilesPanel, { props: { files: api({ list: async () => files, rename }), mode: 'client', ownerName: 'Saige' }, attachTo: document.body });
    await flushPromises();
    const renames = w.findAll('button').filter((b) => b.text().startsWith('Rename'));
    expect(renames).toHaveLength(1);
    await renames[0]!.trigger('click');
    const input = w.get('#rename-f1');
    expect((input.element as HTMLInputElement).value).toBe('scan0001');
    expect(w.get('.rename-field').text()).toContain('.pdf');
    await input.setValue('Staff handbook');
    await w.get('form.rename-form').trigger('submit');
    await flushPromises();
    expect(rename).toHaveBeenCalledWith('f1', 'Staff handbook');
    expect(w.text()).toContain('scan0001.pdf is now called Staff handbook.pdf.');
    expect(w.text()).toContain('Staff handbook.pdf');
    // the owner and the assistant see no Rename
    const owner = mount(FilesPanel, { props: { files: api({ rename }), mode: 'owner', ownerName: 'Saige' } });
    await flushPromises();
    expect(owner.findAll('button').some((b) => b.text().startsWith('Rename'))).toBe(false);
    w.unmount();
  });

  it('a client adds a link with a name and an https address; the list opens it in a new tab; the owner sees it', async () => {
    const link = { id: 'l1', title: 'Training videos', url: 'https://drive.example/f/1', addedAt: '2026-12-28T15:00:00Z', addedBy: 'Dana Reyes', addedByRole: 'client' as const, mine: true, projectId: null };
    let links: (typeof link)[] = [];
    const addLink = vi.fn(async (title: string, url: string) => {
      links = [{ ...link, title, url }];
      return links[0]!;
    });
    const w = mount(FilesPanel, { props: { files: api({ links: async () => links, addLink, removeLink: vi.fn() }), mode: 'client', ownerName: 'Saige' }, attachTo: document.body });
    await flushPromises();
    expect(w.get('#files-links').text()).toBe('Links');
    await w.findAll('button').find((b) => b.text() === 'Add a link')!.trigger('click');
    await w.get('#link-title').setValue('Training videos');
    await w.get('#link-url').setValue('drive.example/f/1');
    await w.get('form.link-form').trigger('submit');
    await flushPromises();
    expect(addLink).not.toHaveBeenCalled();
    expect(w.text()).toContain('needs to start with https://');
    await w.get('#link-url').setValue('https://drive.example/f/1');
    await w.get('form.link-form').trigger('submit');
    await flushPromises();
    expect(addLink).toHaveBeenCalledWith('Training videos', 'https://drive.example/f/1');
    const a = w.get('.link-list a');
    expect(a.attributes('href')).toBe('https://drive.example/f/1');
    expect(a.attributes('target')).toBe('_blank');
    expect(w.get('.link-list').text()).toContain('Added by You');
    const owner = mount(FilesPanel, { props: { files: api({ links: async () => links, removeLink: vi.fn() }), mode: 'owner', ownerName: 'Saige' } });
    await flushPromises();
    expect(owner.get('.link-list').text()).toContain('Added by Dana Reyes');
    expect(owner.findAll('button').some((b) => b.text() === 'Add a link')).toBe(false);
    expect(owner.findAll('button').some((b) => b.text().startsWith('Remove link'))).toBe(true);
    const r = await axe.run(w.element, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    w.unmount();
  });
});

describe("the client's own checklist", () => {
  const needed = [{ id: 'i1', label: 'Style guide', stepId: 's1', forStep: 'Send your brand files', projectId: 'p1', projectName: 'Course' }];
  it('a client ticks a document as ready on their side; it stays in Still needed; the owner sees no ticks', async () => {
    const setTick = vi.fn(async () => {});
    const files = api({ overview: async () => ({ files: [], outstanding: needed }), ticks: async () => [], setTick });
    const w = mount(FilesPanel, { props: { files, mode: 'client', ownerName: 'Saige' }, attachTo: document.body });
    await flushPromises();
    expect(w.text()).toContain('Only your team sees these ticks');
    const box = w.get('#tick-i1');
    await box.setValue(true);
    await flushPromises();
    expect(setTick).toHaveBeenCalledWith('i1', true);
    expect(w.get('.still-needed').text()).toContain('Style guide');
    expect(w.get('tr.is-ticked').text()).toContain('Style guide');
    const r = await axe.run(w.element, { rules: { 'color-contrast': { enabled: false }, region: { enabled: false } } });
    expect(r.violations.map((v) => v.id)).toEqual([]);
    const owner = mount(FilesPanel, { props: { files: api({ overview: async () => ({ files: [], outstanding: needed }) }), mode: 'owner', ownerName: 'Saige' } });
    await flushPromises();
    expect(owner.find('input[type=checkbox]').exists()).toBe(false);
    w.unmount();
  });
});
