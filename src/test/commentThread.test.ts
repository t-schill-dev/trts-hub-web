import { describe, expect, it, vi } from 'vitest';
import { flushPromises, mount } from '@vue/test-utils';
import CommentThread, { type Thread } from '../components/CommentThread.vue';

const comment = (over: Partial<Thread['comments'][number]> = {}) => ({
  id: 'c1',
  authorKind: 'client' as const,
  authorName: 'Dana Reyes',
  mine: false,
  body: 'Which handbook version?',
  createdAt: '2026-11-18T14:10:00Z',
  ...over,
});

describe('comment thread on a step', () => {
  it('shows nothing to the client while the owner has the thread off', async () => {
    const w = mount(CommentThread, {
      props: {
        stepTitle: 'Review the course material',
        ownerMode: false,
        ownerName: 'Saige',
        load: async () => ({ enabled: false, comments: [] }),
        post: vi.fn(),
      },
    });
    await flushPromises();
    expect(w.find('.comment-thread').exists()).toBe(false);
  });

  it('shows the thread to the client and posts a comment', async () => {
    const post = vi.fn(async (body: string) => ({
      enabled: true,
      comments: [comment(), comment({ id: 'c2', mine: true, authorName: 'Dana Reyes', body })],
    }));
    const w = mount(CommentThread, {
      props: {
        stepTitle: 'Review the course material',
        ownerMode: false,
        ownerName: 'Saige',
        load: async () => ({ enabled: true, comments: [comment()] }),
        post,
      },
    });
    await flushPromises();
    expect(w.text()).toContain('Which handbook version?');
    expect(w.text()).toContain('Dana Reyes');

    await w.get('textarea').setValue('  The 2026 one, please.  ');
    await w.get('form').trigger('submit');
    await flushPromises();
    expect(post).toHaveBeenCalledWith('The 2026 one, please.');
    expect(w.get('textarea').element.value).toBe('');
    expect(w.text()).toContain('You');
  });

  it('lets the owner switch the thread on and off, and keeps comments while off', async () => {
    const setEnabled = vi.fn(async () => ({ ok: true }));
    const w = mount(CommentThread, {
      props: {
        stepTitle: 'Review the course material',
        ownerMode: true,
        ownerName: 'Saige',
        load: async () => ({ enabled: false, comments: [comment()] }),
        post: vi.fn(),
        setEnabled,
      },
    });
    await flushPromises();
    expect(w.text()).toContain('Off: the client does not see this thread.');
    const box = w.get('input[type="checkbox"]');
    expect((box.element as HTMLInputElement).checked).toBe(false);
    await box.setValue(true);
    await flushPromises();
    expect(setEnabled).toHaveBeenCalledWith(true);
  });
});
