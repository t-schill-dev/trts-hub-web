<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
// "New rule" / "Edit rule": the sentence is built from dropdowns, so there is nothing to type except a name,
// a source or tag to match, and the title of a task. The sentence under the form updates as you choose.
import { computed, reactive, ref } from 'vue';
import { dayWords } from '../lib/followUpWords';
import { ACTION_LABEL, hasStage, QUIET_STAGES, ruleSentence, STAGES, STAGE_WORDS, TRIGGER_LABEL, type Action, type AutomationRule, type Trigger } from '../lib/automationWords';
import type { z } from 'zod';
import type { saveAutomationRuleRequest } from '../contract';
import type { Recipe } from '../lib/automationRecipes';

type Body = z.input<typeof saveAutomationRuleRequest>;
export type NewTiming = { label: string; days: number };
const props = defineProps<{ rule?: AutomationRule | null; recipe?: Recipe | null; templates: { id: string; name: string }[]; stepLists?: { id: string; name: string }[]; timings: { key: string; label: string; days: number }[]; busy: boolean }>();
const emit = defineEmits<{ save: [Body, NewTiming | null]; cancel: [] }>();

const rc = props.rule ? null : (props.recipe ?? null);
const f = reactive({
  name: props.rule?.name ?? rc?.name ?? '',
  trigger: (props.rule?.trigger ?? rc?.trigger ?? 'call_booked') as Trigger,
  triggerStage: props.rule?.triggerStage ?? rc?.triggerStage ?? 'contacted',
  waitDays: props.rule?.waitDays ?? rc?.waitDays ?? 0,
  condLifecycle: props.rule?.condLifecycle ?? '',
  condStage: props.rule?.condStage ?? '',
  condSource: props.rule?.condSource ?? '',
  condTag: props.rule?.condTag ?? '',
  action: (props.rule?.action ?? rc?.action ?? 'send_email') as Action,
  templateId: props.rule?.templateId ?? (rc?.templateName ? props.templates.find((t) => t.name === rc.templateName)?.id : undefined) ?? (rc?.templateName ? '' : (props.templates[0]?.id ?? '')),
  taskTitle: props.rule?.taskTitle ?? rc?.taskTitle ?? '',
  stepListId: (props.rule?.actionConfig as { templateId?: string } | undefined)?.templateId ?? props.stepLists?.[0]?.id ?? '',
  // How the wait is set: 't:<key>' follows a timing in the list, 'own' is a number only for this rule, 'new' adds a timing.
  waitMode: (props.rule?.timingKey ?? rc?.timingKey) && props.timings.some((t) => t.key === (props.rule?.timingKey ?? rc?.timingKey)) ? `t:${props.rule?.timingKey ?? rc?.timingKey}` : 'own',
  newLabel: '',
  newDays: 3,
});
const problem = ref('');
// A "goes quiet" rule and a "step passes its date" rule take their days from the timing list, not from the rule.
const quiet = computed(() => f.trigger === 'deal_quiet');
const nudge = computed(() => f.trigger === 'step_overdue');
const listed = computed(() => props.timings.find((t) => `t:${t.key}` === f.waitMode) ?? null);
// The box shows the listed timing's number (greyed out) or the rule's own number.
const waitInput = computed({ get: () => (listed.value ? listed.value.days : f.waitDays), set: (v: number | string) => { f.waitDays = v as number; } });
const waitShown = computed(() => (listed.value ? listed.value.days : f.waitMode === 'new' ? Number(f.newDays) || 0 : Number(f.waitDays) || 0));
const stageOptions = computed(() => (f.trigger === 'deal_quiet' ? QUIET_STAGES : STAGES));
function triggerChanged() {
  if (hasStage(f.trigger) && !stageOptions.value.includes(f.triggerStage)) f.triggerStage = stageOptions.value[0]! as typeof f.triggerStage;
}
const hasConditions = !!(f.condLifecycle || f.condStage || f.condSource || f.condTag);
const triggers = Object.keys(TRIGGER_LABEL) as Trigger[];
const actions = Object.keys(ACTION_LABEL) as Action[];

const preview = computed(() =>
  ruleSentence({
    trigger: f.trigger,
    triggerStage: hasStage(f.trigger) ? f.triggerStage : null,
    waitDays: quiet.value ? 0 : nudge.value ? (props.timings.find((t) => t.key === 'step_nudge')?.days ?? 0) : waitShown.value,
    condLifecycle: (f.condLifecycle || null) as 'lead' | 'client' | null,
    condStage: f.condStage || null,
    condSource: f.condSource.trim() || null,
    condTag: f.condTag.trim() || null,
    action: f.action,
    templateName: props.templates.find((t) => t.id === f.templateId)?.name ?? null,
    taskTitle: f.taskTitle.trim() || null,
    actionTemplateName: props.stepLists?.find((x) => x.id === f.stepListId)?.name ?? null,
  } as never),
);

function submit() {
  problem.value = '';
  if (!f.name.trim()) return void (problem.value = 'Give the rule a name, so you can find it in the list.');
  const days = quiet.value ? 0 : nudge.value ? (props.timings.find((t) => t.key === 'step_nudge')?.days ?? 2) : waitShown.value;
  if (!Number.isInteger(days) || days < 0 || days > 60) return void (problem.value = 'Waiting days must be a whole number from 0 to 60.');
  const adding = !quiet.value && !nudge.value && f.waitMode === 'new';
  if (adding && !f.newLabel.trim()) return void (problem.value = 'Give the new timing a name, for example "Gentle nudge".');
  if (f.action === 'send_email' && !f.templateId) return void (problem.value = 'Choose which email to send. Add one under Emails first if the list is empty.');
  if (f.action === 'add_steps_from_template' && !f.stepListId) return void (problem.value = 'Choose which step list to add.');
  if (f.action === 'create_task' && !f.taskTitle.trim()) return void (problem.value = 'Say what the task is, for example "Call them about the proposal".');
  emit('save', {
    name: f.name.trim(),
    trigger: f.trigger,
    triggerStage: hasStage(f.trigger) ? (f.triggerStage as never) : null,
    waitDays: days,
    condLifecycle: (f.condLifecycle || null) as never,
    condStage: (f.condStage || null) as never,
    condSource: f.condSource.trim() || null,
    condTag: f.condTag.trim() || null,
    action: f.action,
    templateId: f.action === 'send_email' ? f.templateId : null,
    taskTitle: f.action === 'create_task' ? f.taskTitle.trim() : null,
    timingKey: nudge.value ? 'step_nudge' : !quiet.value && listed.value ? listed.value.key : null,
    actionConfig: f.action === 'change_stage' ? { phase: 'project' } : f.action === 'add_steps_from_template' ? { templateId: f.stepListId } : {},
  } as Body, adding ? { label: f.newLabel.trim(), days } : null);
}
</script>

<template>
  <form class="auto-form" novalidate @submit.prevent="submit">
    <h3 id="auto-rule-form-h" tabindex="-1">{{ rule ? 'Change this rule' : 'Set up a new rule' }}</h3>
    <p class="auto-preview" aria-live="polite"><strong>This rule says:</strong> {{ preview }}</p>
    <label for="auto-name">Name of the rule</label>
    <BaseInput id="auto-name" v-model="f.name" maxlength="120" autocomplete="off" />

    <fieldset>
      <legend><h3>When</h3></legend>
      <label for="auto-trigger">This happens</label>
      <BaseSelect id="auto-trigger" v-model="f.trigger" @change="triggerChanged">
        <option v-for="t in triggers" :key="t" :value="t">{{ TRIGGER_LABEL[t] }}</option>
      </BaseSelect>
      <template v-if="hasStage(f.trigger)">
        <label for="auto-trigger-stage">{{ f.trigger === 'deal_quiet' ? 'The deal is in this stage' : 'The stage it moves to' }}</label>
        <BaseSelect id="auto-trigger-stage" v-model="f.triggerStage">
          <option v-for="s in stageOptions" :key="s" :value="s">{{ STAGE_WORDS[s] }}</option>
        </BaseSelect>
      </template>
    </fieldset>

    <details class="auto-conds" :open="hasConditions">
      <summary>Add conditions (optional)</summary>
      <fieldset>
      <legend><h3>Only if</h3></legend>
      <label for="auto-life">The contact is a</label>
      <BaseSelect id="auto-life" v-model="f.condLifecycle">
        <option value="">Lead or client</option>
        <option value="lead">Lead</option>
        <option value="client">Client</option>
      </BaseSelect>
      <label for="auto-stage">Their stage is</label>
      <BaseSelect id="auto-stage" v-model="f.condStage">
        <option value="">Any stage</option>
        <option v-for="s in STAGES" :key="s" :value="s">{{ STAGE_WORDS[s] }}</option>
      </BaseSelect>
      <label for="auto-source">The source is</label>
      <BaseInput id="auto-source" v-model="f.condSource" maxlength="60" autocomplete="off" placeholder="Any source" />
      <label for="auto-tag">The tag is</label>
      <BaseInput id="auto-tag" v-model="f.condTag" maxlength="60" autocomplete="off" placeholder="Any tag" />
      <p class="hint">An email is never sent to a contact you marked do not contact. That check is always on.</p>
      </fieldset>
    </details>

    <fieldset>
      <legend><h3>Wait</h3></legend>
      <template v-if="nudge">
        <p class="hint">A step is nudged once, after the days set in <router-link :to="{ name: 'admin-follow-up-timing' }">Follow-up timing</router-link> ("A step is waiting on the client"). A contact can have their own number, or none. The email goes out in calm words, on weekdays between 9:00 and 17:00 Eastern.</p>
      </template>
      <template v-else-if="quiet">
        <p class="hint">The number of quiet days for a deal is set in <router-link :to="{ name: 'admin-follow-up-timing' }">Follow-up timing</router-link>, for the stage you chose.</p>
      </template>
      <template v-else>
        <label for="auto-wait-mode">How long to wait</label>
        <BaseSelect id="auto-wait-mode" v-model="f.waitMode">
          <option v-for="t in timings" :key="t.key" :value="`t:${t.key}`">{{ t.label }} ({{ dayWords(t.days) }})</option>
          <option value="own">Only for this rule: my own number</option>
          <option value="new">Add a new timing to the list…</option>
        </BaseSelect>
        <template v-if="f.waitMode === 'new'">
          <label for="auto-new-label">Name of the new timing</label>
          <BaseInput id="auto-new-label" v-model="f.newLabel" maxlength="120" autocomplete="off" placeholder="For example: Gentle nudge" />
          <label for="auto-new-days">Days to wait</label>
          <BaseInput id="auto-new-days" v-model.number="f.newDays" type="number" min="0" max="60" inputmode="numeric" class="auto-days" />
          <p class="hint">It is added to <router-link :to="{ name: 'admin-follow-up-timing' }">Follow-up timing</router-link>. This number is also the one we recommend there. A contact can have their own number for it.</p>
        </template>
        <template v-else>
          <label for="auto-wait">Days to wait</label>
          <BaseInput id="auto-wait" v-model.number="waitInput" class="auto-days" type="number" min="0" max="60" inputmode="numeric" :disabled="!!listed" />
          <p v-if="listed" class="hint">Read only. This number is set in <router-link :to="{ name: 'admin-follow-up-timing' }">Follow-up timing</router-link>, where you can change it for every rule that uses "{{ listed.label }}". A contact can also have their own number. To use a different number here, choose "Only for this rule".</p>
          <p v-else class="hint">This number belongs to this rule only. A contact cannot have their own number for it. 0 means right away. For a booked call the days count from the call itself, so 1 means the day after the call.</p>
        </template>
      </template>
    </fieldset>

    <fieldset>
      <legend><h3>Then</h3></legend>
      <label for="auto-action">Do this</label>
      <BaseSelect id="auto-action" v-model="f.action">
        <option v-for="a in actions" :key="a" :value="a">{{ ACTION_LABEL[a] }}</option>
      </BaseSelect>
      <template v-if="f.action === 'send_email'">
        <label for="auto-template">Which email</label>
        <BaseSelect id="auto-template" v-model="f.templateId">
          <option v-if="templates.length === 0" value="">No emails yet</option>
          <option v-for="t in templates" :key="t.id" :value="t.id">{{ t.name }}</option>
        </BaseSelect>
      </template>
      <template v-if="f.action === 'change_stage'">
        <p class="hint">The project moves from onboarding to the Project stage, the same as the button on the client page. It does nothing while the project still has open steps, and the run log says so.</p>
      </template>
      <template v-if="f.action === 'add_steps_from_template'">
        <label for="auto-steplist">Which step list</label>
        <BaseSelect id="auto-steplist" v-model="f.stepListId">
          <option v-if="!stepLists?.length" value="">No step lists yet</option>
          <option v-for="t in stepLists" :key="t.id" :value="t.id">{{ t.name }}</option>
        </BaseSelect>
      </template>
      <template v-if="f.action === 'create_task'">
        <label for="auto-task">The task</label>
        <BaseInput id="auto-task" v-model="f.taskTitle" maxlength="200" autocomplete="off" />
        <p class="hint">It appears on Today, due that day. You can use {organization} for the contact's name.</p>
      </template>
    </fieldset>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <div class="row-actions">
      <BaseButton type="submit" :disabled="busy" icon="check">{{ rule ? 'Save rule' : 'Create rule' }}</BaseButton>
      <BaseButton type="button" variant="secondary" @click="emit('cancel')" icon="close">Cancel</BaseButton>
    </div>
    <p v-if="!rule" class="hint">A new rule starts Off. Switch it on from the list when you are ready.</p>
  </form>
</template>

<style scoped>
.auto-form fieldset { margin: 1rem 0; border: 0; padding: 0; background: none; }
.auto-form legend { padding: 0; border: 0; background: none; }
.auto-form legend h3 { margin: 0 0 .5rem; }
.auto-conds > summary { cursor: pointer; min-height: 44px; display: list-item; padding: .6rem 0; font-weight: 700; }
.auto-form select, .auto-form input { min-height: 44px; }
.auto-form input.auto-days { width: 5rem; min-height: 40px; text-align: center; }
.auto-preview { position: sticky; top: 0; z-index: 1; margin: 1rem 0; padding: .75rem 1rem; border: 1px solid var(--sand-edge); border-radius: var(--radius-panel); background: var(--sand-bg); }
</style>
