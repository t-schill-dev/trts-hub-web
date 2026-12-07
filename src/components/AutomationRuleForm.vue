<script setup lang="ts">
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
// "New rule" / "Edit rule": the sentence is built from dropdowns, so there is nothing to type except a name,
// a source or tag to match, and the title of a task. The sentence under the form updates as you choose.
import { computed, reactive, ref } from 'vue';
import { ACTION_LABEL, hasStage, QUIET_STAGES, ruleSentence, STAGES, STAGE_WORDS, TRIGGER_LABEL, type Action, type AutomationRule, type Trigger } from '../lib/automationWords';
import type { z } from 'zod';
import type { saveAutomationRuleRequest } from '../contract';

type Body = z.input<typeof saveAutomationRuleRequest>;
const props = defineProps<{ rule?: AutomationRule | null; templates: { id: string; name: string }[]; busy: boolean }>();
const emit = defineEmits<{ save: [Body]; cancel: [] }>();

const f = reactive({
  name: props.rule?.name ?? '',
  trigger: (props.rule?.trigger ?? 'call_booked') as Trigger,
  triggerStage: props.rule?.triggerStage ?? 'contacted',
  waitDays: props.rule?.waitDays ?? 0,
  condLifecycle: props.rule?.condLifecycle ?? '',
  condStage: props.rule?.condStage ?? '',
  condSource: props.rule?.condSource ?? '',
  condTag: props.rule?.condTag ?? '',
  action: (props.rule?.action ?? 'send_email') as Action,
  templateId: props.rule?.templateId ?? props.templates[0]?.id ?? '',
  taskTitle: props.rule?.taskTitle ?? '',
});
const problem = ref('');
// A rule that follows Settings > Follow-up timing keeps its moment and its wait there, so they are not edited here.
const keyed = !!props.rule?.timingKey;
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
    waitDays: keyed ? props.rule!.waitDays : Number(f.waitDays) || 0,
    condLifecycle: (f.condLifecycle || null) as 'lead' | 'client' | null,
    condStage: f.condStage || null,
    condSource: f.condSource.trim() || null,
    condTag: f.condTag.trim() || null,
    action: f.action,
    templateName: props.templates.find((t) => t.id === f.templateId)?.name ?? null,
    taskTitle: f.taskTitle.trim() || null,
  } as never),
);

function submit() {
  problem.value = '';
  if (!f.name.trim()) return void (problem.value = 'Give the rule a name, so you can find it in the list.');
  const days = keyed ? props.rule!.waitDays : Number(f.waitDays);
  if (!Number.isInteger(days) || days < 0 || days > 60) return void (problem.value = 'Waiting days must be a whole number from 0 to 60.');
  if (f.action === 'send_email' && !f.templateId) return void (problem.value = 'Choose which email to send. Add one under Emails first if the list is empty.');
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
  });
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
      <BaseSelect id="auto-trigger" v-model="f.trigger" :disabled="keyed" @change="triggerChanged">
        <option v-for="t in triggers" :key="t" :value="t">{{ TRIGGER_LABEL[t] }}</option>
      </BaseSelect>
      <template v-if="hasStage(f.trigger)">
        <label for="auto-trigger-stage">{{ f.trigger === 'deal_quiet' ? 'The deal is in this stage' : 'The stage it moves to' }}</label>
        <BaseSelect id="auto-trigger-stage" v-model="f.triggerStage" :disabled="keyed">
          <option v-for="s in stageOptions" :key="s" :value="s">{{ STAGE_WORDS[s] }}</option>
        </BaseSelect>
      </template>
      <p v-if="keyed" class="hint">This rule follows <router-link :to="{ name: 'admin-follow-up-timing' }">Settings > Follow-up timing</router-link>, so its moment and its wait are set there.</p>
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
      <label for="auto-wait">Days to wait</label>
      <BaseInput id="auto-wait" v-model.number="f.waitDays" type="number" min="0" max="60" inputmode="numeric" :disabled="keyed" />
      <p v-if="keyed" class="hint">{{ f.trigger === 'deal_quiet' ? 'The number of quiet days is set in Follow-up timing.' : `The wait is ${rule?.waitDays} ${rule?.waitDays === 1 ? 'day' : 'days'}, set in Follow-up timing. A contact can have their own number.` }}</p>
      <p v-else class="hint">0 means right away. For a booked call the days count from the call itself, so 1 means the day after the call.<template v-if="f.trigger === 'deal_quiet'"> How many quiet days make a deal "quiet" is set in <router-link :to="{ name: 'admin-follow-up-timing' }">Follow-up timing</router-link>.</template></p>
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
      <template v-if="f.action === 'create_task'">
        <label for="auto-task">The task</label>
        <BaseInput id="auto-task" v-model="f.taskTitle" maxlength="200" autocomplete="off" />
        <p class="hint">It appears on Today, due that day. You can use {organization} for the contact's name.</p>
      </template>
    </fieldset>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <div class="row-actions">
      <BaseButton type="submit" :disabled="busy" icon="check">{{ rule ? 'Save' : 'Save' }}</BaseButton>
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
.auto-preview { position: sticky; top: 0; z-index: 1; margin: 1rem 0; padding: .75rem 1rem; border: 1px solid var(--sand-edge); border-radius: var(--radius-panel); background: var(--sand-bg); }
</style>
