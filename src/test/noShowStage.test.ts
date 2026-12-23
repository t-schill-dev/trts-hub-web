import { describe, expect, it } from 'vitest';
import { BOARD_GROUPS, BOARD_STAGES, categoryOf, dropTargets, MOVE_STAGES, STAGE_LABEL, stageTitle } from '../lib/crm';
import { ruleSentence, STAGE_WORDS } from '../lib/automationWords';

// The "No show" stage: a Lead stage right after "Get to know call", reachable by hand (board, stage menu) like any other.
describe('the No show stage', () => {
  it('is a Lead column right after Get to know call', () => {
    expect(STAGE_LABEL.no_show).toBe('No show');
    const lead = BOARD_GROUPS.find((g) => g.category === 'lead')!;
    expect(lead.stages).toEqual(['to_contact', 'contacted', 'meeting_scheduled', 'no_show']);
    expect(BOARD_STAGES.indexOf('no_show')).toBe(BOARD_STAGES.indexOf('meeting_scheduled') + 1);
    expect(categoryOf('lead', 'no_show')).toBe('lead');
  });

  it('can be moved to and from by hand, and a rule can watch it', () => {
    expect(MOVE_STAGES).toContain('no_show');
    expect(dropTargets('meeting_scheduled')).toContain('no_show');
    expect(dropTargets('no_show')).toContain('meeting_scheduled');
    expect(dropTargets('no_show')).not.toContain('no_show');
    expect(STAGE_WORDS.no_show).toBe('No show');
    expect(ruleSentence({ trigger: 'lead_stage', triggerStage: 'no_show', waitDays: 1, condLifecycle: null, condStage: null, condSource: null, condTag: null, action: 'create_task', templateName: null, taskTitle: 'Rebook' })).toContain('No show');
  });

  it('the timeline names the stage the same way', () => {
    expect(stageTitle('Stage: Call booked to No show')).toBe('Stage: Get to know call to No show');
  });
});
