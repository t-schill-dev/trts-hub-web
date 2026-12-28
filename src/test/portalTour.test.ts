import { mount } from '@vue/test-utils';
import { beforeEach, describe, expect, it } from 'vitest';
import axe from 'axe-core';
import PortalTour from '../components/PortalTour.vue';
import { tour, tourSeen, startTour } from '../lib/portalTour';

// The first-login guide: shows once per person, can be skipped on every card, points at a menu item, and
// can be started again from Help.

const EMAIL = 'pat@harbor.example';
beforeEach(() => {
  localStorage.clear();
  tour.open = false;
  tour.index = 0;
});

describe('first-login guide', () => {
  it('opens the first time, steps through, and points at each menu item', async () => {
    const w = mount(PortalTour, { props: { email: EMAIL }, attachTo: document.body });
    await w.vm.$nextTick();
    expect(w.get('[role="dialog"]').text()).toContain('A quick look around');
    expect(w.text()).toContain('Step 1 of 10');
    expect(w.text()).not.toContain('Back');
    await w.findAll('button').find((b) => b.text() === 'Next')!.trigger('click');
    expect(w.text()).toContain('Step 2 of 10');
    expect(w.get('h2').text()).toBe('Home');
    expect(w.emitted('target')!.at(-1)).toEqual(['home']);
    await w.findAll('button').find((b) => b.text() === 'Back')!.trigger('click');
    expect(w.text()).toContain('Step 1 of 10');
    const results = await axe.run(w.element as HTMLElement);
    expect(results.violations.map((v) => v.id)).toEqual([]);
    w.unmount();
  });

  it('can be skipped, and then stays away until started again', async () => {
    const w = mount(PortalTour, { props: { email: EMAIL } });
    await w.vm.$nextTick();
    await w.findAll('button').find((b) => b.text() === 'Skip the guide')!.trigger('click');
    expect(w.find('[role="dialog"]').exists()).toBe(false);
    expect(w.emitted('target')!.at(-1)).toEqual([null]);
    expect(tourSeen(EMAIL)).toBe(true);
    w.unmount();

    const again = mount(PortalTour, { props: { email: EMAIL } });
    await again.vm.$nextTick();
    expect(again.find('[role="dialog"]').exists()).toBe(false);
    startTour();
    await again.vm.$nextTick();
    expect(again.find('[role="dialog"]').exists()).toBe(true);
  });

  it('Escape skips it, and Done on the last card closes it', async () => {
    const w = mount(PortalTour, { props: { email: EMAIL } });
    await w.vm.$nextTick();
    await w.get('[role="dialog"]').trigger('keydown', { key: 'Escape' });
    expect(w.find('[role="dialog"]').exists()).toBe(false);
    startTour();
    tour.index = 9;
    await w.vm.$nextTick();
    expect(w.text()).not.toContain('Skip the guide');
    await w.findAll('button').find((b) => b.text() === 'Done')!.trigger('click');
    expect(w.find('[role="dialog"]').exists()).toBe(false);
  });

  it('does not open without a signed-in email', async () => {
    const w = mount(PortalTour, { props: { email: '' } });
    await w.vm.$nextTick();
    expect(w.find('[role="dialog"]').exists()).toBe(false);
  });
});
