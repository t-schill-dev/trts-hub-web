<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
import BaseInput from '../../ui/BaseInput.vue';
import BaseTextarea from '../../ui/BaseTextarea.vue';
import BaseButton from '../../ui/BaseButton.vue';
// Settings > Automations. Simple WHEN / THEN rules, the emails they send, and a run log.
// Everyone on staff can read this page; only the owner can change anything (the API checks it too).
import { computed, nextTick, onMounted, ref } from 'vue';
import type { z } from 'zod';
import AutomationRuleForm from '../../components/AutomationRuleForm.vue';
import RowMenu from '../../components/RowMenu.vue';
import { adminApi, explain, formatDateTime } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { resultLine, ruleSentence, onlyIfWords, type AutomationLogRow, type AutomationRule } from '../../lib/automationWords';
import { RECIPES, type Recipe } from '../../lib/automationRecipes';
import type { automationsResponse, dailyBriefResponse, followUpScreenResponse } from '../../contract';
import { useSession } from '../../stores/session';
import SortTh from '../../components/SortTh.vue';
import { compareValues, useColumnSort } from '../../lib/useColumnSort';

type Screen = z.output<typeof automationsResponse>;
type Timings = z.output<typeof followUpScreenResponse>['timings'];
const session = useSession();
const canEdit = computed(() => session.isOwner);
const data = ref<Screen | null>(null);
const timings = ref<Timings>([]);
const briefEmail = ref<z.output<typeof dailyBriefResponse>['emailOn'] | null>(null);
const jobEmail = ref<boolean | null>(null);
const recipe = ref<Recipe | null>(null);
const ruleTimings = computed(() => timings.value.filter((t) => t.forRules));
const timingLabel = (key: string | null) => timings.value.find((t) => t.key === key)?.label ?? 'Follow-up timing';
const problem = ref('');
const notice = ref('');
const busy = ref(false);

const formFor = ref<'none' | 'new' | string>('none'); // a rule id when editing
const editingRule = computed<AutomationRule | null>(() => data.value?.rules.find((r) => r.id === formFor.value) ?? null);
const tpl = ref<{ id: string | null; name: string; subject: string; body: string } | null>(null);
const tplProblem = ref('');
const TABS = ['rules', 'emails', 'settings', 'log'] as const;
type Tab = (typeof TABS)[number];
const tab = ref<Tab>('rules');
const logSort = useColumnSort<'when' | 'rule' | 'who' | 'result'>();
const sortedLog = computed(() => {
  const log = data.value?.log ?? [];
  const k = logSort.key.value;
  if (!k) return log;
  const val = (l: (typeof log)[number]) => (k === 'when' ? Date.parse(l.at) : k === 'rule' ? l.ruleName : k === 'who' ? l.contact : l.result);
  return log.map((l, i) => ({ l, i })).sort((a, b) => compareValues(val(a.l), val(b.l), logSort.dir.value) || a.i - b.i).map((x) => x.l);
});

async function load() {
  try {
    data.value = await adminApi.automations();
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  }
  // The timing list only feeds the rule form and the "Timing:" notes; the screen works without it.
  timings.value = (await adminApi.followUpTiming().catch(() => ({ timings: [] as Timings }))).timings;
  briefEmail.value = (await adminApi.dailyBrief().catch(() => null))?.emailOn ?? null;
  jobEmail.value = (await adminApi.jobFlags().catch(() => null))?.emailOn ?? null;
}
onMounted(load);

/** Run a change, show what the server answered, and say plainly when it failed. */
async function change(action: () => Promise<Screen>, ok: string) {
  busy.value = true;
  problem.value = '';
  notice.value = '';
  try {
    data.value = await action();
    notice.value = ok;
    return true;
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
    return false;
  } finally {
    busy.value = false;
  }
}

const lostDays = ref<number | null>(null);
const saveLostDays = () => {
  const n = lostDays.value ?? data.value!.lostKeepDays;
  if (!Number.isInteger(n) || n < 1 || n > 365) { problem.value = 'Type a whole number of days from 1 to 365.'; return Promise.resolve(false); }
  return change(() => adminApi.setLostKeepDays(n), `Lost cards now stay on the board for ${n} ${n === 1 ? 'day' : 'days'}.`);
};
const togglePause = () => change(() => adminApi.setAutomationsPaused(!data.value!.paused), data.value!.paused ? 'Automations are running again.' : 'All automations are paused. Nothing will be sent or created until you resume.');
function toggleRule(r: AutomationRule, ev: Event) {
  // Switching an email rule on is the one step that can reach real people, so say so and let them back out.
  if (!r.enabled && r.action === 'send_email' && !window.confirm(`Switch on "${r.name}"?\n\n${ruleSentence(r)}\n\nFrom now on, matching people get this email on weekdays between 9:00 and 17:00 Eastern.`)) {
    (ev.target as HTMLInputElement).checked = false;
    return;
  }
  return change(() => adminApi.setAutomationEnabled(r.id, !r.enabled), r.enabled ? `"${r.name}" is Off.` : `"${r.name}" is On.`);
}
/** Move keyboard focus to a form's heading when it opens, so the form is not left off screen. */
async function focusForm(id: string) {
  await nextTick();
  const h = document.getElementById(id);
  h?.focus();
  h?.scrollIntoView?.({ block: 'start' });
}
const openRuleForm = (which: 'new' | string, from: Recipe | null = null) => { tab.value = 'rules'; recipe.value = from; formFor.value = which; void focusForm('auto-rule-form-h'); };
const closeRuleForm = () => { formFor.value = 'none'; recipe.value = null; };
async function toggleJobEmail() {
  busy.value = true; problem.value = ''; notice.value = '';
  try {
    const on = !jobEmail.value;
    jobEmail.value = (await adminApi.setJobAlertEmail(on)).emailOn;
    notice.value = on ? 'You will be emailed when a scheduled job fails, at most once a day for each job.' : 'The failed-job email is off. Failed jobs still show on Today.';
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  } finally {
    busy.value = false;
  }
}
async function toggleBrief() {
  busy.value = true; problem.value = ''; notice.value = '';
  try {
    const on = !briefEmail.value;
    briefEmail.value = (await adminApi.setDailyBrief(on)).emailOn;
    notice.value = on ? 'The daily brief will be emailed to you on weekday mornings.' : 'The daily brief email is off. It still shows on Today.';
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  } finally {
    busy.value = false;
  }
}
async function saveRule(body: Parameters<typeof adminApi.saveAutomationRule>[0], newTiming: { label: string; days: number } | null) {
  const id = formFor.value === 'new' ? undefined : formFor.value;
  let rule = body;
  if (newTiming) {
    // A new timing written inside the rule: add it to the list first, then point the rule at it.
    busy.value = true;
    problem.value = '';
    try {
      const s = await adminApi.addFollowUpTiming(newTiming.label, newTiming.days);
      timings.value = s.timings;
      const made = s.timings.find((t) => t.custom && t.label.toLowerCase() === newTiming.label.toLowerCase());
      if (!made) throw new ApiError(500, 'unknown');
      rule = { ...body, timingKey: made.key };
    } catch (e) {
      problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
      return;
    } finally {
      busy.value = false;
    }
  }
  if (await change(() => adminApi.saveAutomationRule(rule, id), id ? 'Saved.' : 'Rule added. It is Off until you switch it on.')) {
    closeRuleForm();
    timings.value = (await adminApi.followUpTiming().catch(() => ({ timings: timings.value }))).timings;
  }
}
const rulesUsing = (templateId: string) => data.value?.rules.filter((r) => r.templateId === templateId) ?? [];
const removeRule = (r: AutomationRule) => {
  if (!window.confirm(`Delete the rule "${r.name}"? Its past runs stay in the run log.`)) return;
  return change(() => adminApi.removeAutomationRule(r.id), `"${r.name}" was deleted.`);
};

function editTemplate(t: Screen['templates'][number] | null) {
  tplProblem.value = '';
  tab.value = 'emails';
  tpl.value = t ? { id: t.id, name: t.name, subject: t.subject, body: t.body } : { id: null, name: '', subject: '', body: '' };
  void focusForm('auto-tpl-form-h');
}
async function saveTemplate() {
  const t = tpl.value!;
  if (!t.name.trim() || !t.subject.trim() || !t.body.trim()) return void (tplProblem.value = 'An email needs a name, a subject and some text.');
  if (await change(() => adminApi.saveAutomationTemplate({ name: t.name, subject: t.subject, body: t.body }, t.id ?? undefined), 'Email saved.')) tpl.value = null;
}
const removeTemplate = (t: Screen['templates'][number]) => {
  if (!window.confirm(`Remove the email "${t.name}"?`)) return;
  return change(() => adminApi.removeAutomationTemplate(t.id), `"${t.name}" was removed.`);
};
const rowResult = (l: AutomationLogRow) => resultLine(l);
</script>

<template>
  <div class="record">
    <div class="auto-top">
      <div>
        <h2>Automations</h2>
        <p class="record-sub">
          When something happens, wait if you like, then do one thing. Every new rule starts Off. Emails go only to clients and to leads who reached out or booked a call, and each ends with a line that lets people ask you to stop.
          Waits are set in <router-link :to="{ name: 'admin-follow-up-timing' }">Follow-up timing</router-link>.
        </p>
        <p v-if="!canEdit && data" class="hint">You can read everything here. Only the owner can change it.</p>
      </div>
      <div v-if="data" class="auto-pause" id="auto-pause-h">
        <span class="tag" :class="data.paused ? 'tag-waiting' : 'tag-done'" :title="data.paused ? 'Nothing is sent or created. What happens while paused is not made up for later.' : 'Rules that are On run on weekdays between 9:00 and 17:00 Eastern.'">{{ data.paused ? 'Paused' : 'Running' }}</span>
        <BaseButton v-if="canEdit" type="button" variant="secondary" :disabled="busy" @click="togglePause">{{ data.paused ? 'Resume' : 'Pause all' }}</BaseButton>
      </div>
    </div>
    <div class="auto-flash">
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    </div>
    <p v-if="!data && !problem" role="status">Loading automations…</p>

    <template v-if="data">
      <div class="auto-tabs" role="tablist" aria-label="Automations">
        <BaseButton type="button" variant="secondary" role="tab" class="auto-tab" :aria-selected="tab === 'rules'" @click="tab = 'rules'">Rules {{ data.rules.length }}</BaseButton>
        <BaseButton type="button" variant="secondary" role="tab" class="auto-tab" :aria-selected="tab === 'emails'" @click="tab = 'emails'">Emails {{ data.templates.length }}</BaseButton>
        <BaseButton type="button" variant="secondary" role="tab" class="auto-tab" :aria-selected="tab === 'settings'" @click="tab = 'settings'">Settings</BaseButton>
        <BaseButton type="button" variant="secondary" role="tab" class="auto-tab" :aria-selected="tab === 'log'" @click="tab = 'log'">Run log</BaseButton>
      </div>

      <div v-show="tab === 'settings'" class="card auto-settings" role="tabpanel" aria-label="Settings">
        <div class="set-row">
          <div class="set-text"><strong>Days lost cards stay on the board</strong><span class="hint">Lost and RFP expired cards leave the pipeline board after this many days. The contact keeps its history.</span></div>
          <form class="set-control" novalidate @submit.prevent="saveLostDays">
            <label for="lost-days" class="sr-only">Days on the board</label>
            <BaseInput id="lost-days" class="set-days" type="number" min="1" max="365" step="1" inputmode="numeric" :model-value="lostDays ?? data.lostKeepDays" :disabled="!canEdit || busy" @update:model-value="(v: string | number | undefined) => (lostDays = typeof v === 'number' ? v : Number(v))" />
            <BaseButton v-if="canEdit" type="submit" variant="secondary" :disabled="busy">Save days</BaseButton>
          </form>
        </div>
        <div v-if="briefEmail !== null" class="set-row" id="auto-brief-h">
          <div class="set-text"><strong>Daily brief email</strong><span class="hint">One email to you on weekday mornings (from 7:00 Eastern): what waits on you, what waits on clients, what is coming up. It only reads your hub and never emails anyone else. The same brief is always on Today.</span></div>
          <div class="set-control">
            <label v-if="canEdit" class="auto-switch" :class="{ 'is-on': briefEmail }" for="auto-brief-on">
              <input id="auto-brief-on" type="checkbox" role="switch" :checked="briefEmail" :disabled="busy" @change="toggleBrief" />
              <span>{{ briefEmail ? 'On' : 'Off' }}<span class="sr-only"> daily brief email</span></span>
            </label>
            <span v-else class="tag" :class="briefEmail ? 'tag-done' : 'tag-later'">{{ briefEmail ? 'On' : 'Off' }}</span>
          </div>
        </div>
        <div v-if="jobEmail !== null" class="set-row" id="auto-jobs-h">
          <div class="set-text"><strong>Failed job email</strong><span class="hint">If a scheduled job fails (reminders, automations, the daily brief, keep-awake and others) it shows on Today. This also emails you once a day for each failed job. It goes to you only, never to a client.</span></div>
          <div class="set-control">
            <label v-if="canEdit" class="auto-switch" :class="{ 'is-on': jobEmail }" for="auto-jobs-on">
              <input id="auto-jobs-on" type="checkbox" role="switch" :checked="jobEmail" :disabled="busy" @change="toggleJobEmail" />
              <span>{{ jobEmail ? 'On' : 'Off' }}<span class="sr-only"> failed job email</span></span>
            </label>
            <span v-else class="tag" :class="jobEmail ? 'tag-done' : 'tag-later'">{{ jobEmail ? 'On' : 'Off' }}</span>
          </div>
        </div>
      </div>

      <div v-show="tab === 'rules'" role="tabpanel" aria-label="Rules">
        <details v-if="canEdit && formFor === 'none'" class="card fold auto-recipes">
          <summary><h2 id="auto-recipes-h">Start from a recipe</h2></summary>
          <p class="hint">Choose one to fill in a new rule. Nothing is saved until you press Save, and it starts Off.</p>
          <ul class="recipe-row">
            <li v-for="r in RECIPES" :key="r.id" class="recipe-card">
              <h3>{{ r.title }}</h3>
              <p>{{ r.about }}</p>
              <BaseButton type="button" variant="secondary" :disabled="busy" @click="openRuleForm('new', r)">Use this recipe<span class="sr-only">: {{ r.title }}</span></BaseButton>
            </li>
          </ul>
        </details>

        <section class="card" aria-labelledby="auto-rules-h">
          <div class="auto-card-head">
            <h2 id="auto-rules-h">Rules</h2>
            <BaseButton v-if="canEdit && formFor === 'none'" type="button" @click="openRuleForm('new')" icon="plus">New rule</BaseButton>
          </div>
          <AutomationRuleForm v-if="formFor === 'new' || editingRule" :key="`${formFor}-${recipe?.id ?? ''}`" :rule="editingRule" :recipe="recipe" :templates="data.templates" :step-lists="data.stepLists" :timings="ruleTimings" :busy="busy" @save="saveRule" @cancel="closeRuleForm" />
          <p v-if="data.rules.length === 0 && formFor === 'none'">No rules yet. {{ canEdit ? 'Choose New rule to add the first one.' : '' }}</p>
          <ul v-if="data.rules.length" class="auto-rules">
            <li v-for="r in data.rules" :key="r.id" class="auto-rule">
              <div class="auto-rule-head">
                <h3 class="auto-name">{{ r.name }}</h3>
                <div class="auto-actions">
                  <template v-if="canEdit">
                    <label class="auto-switch" :class="{ 'is-on': r.enabled }" :for="`auto-on-${r.id}`">
                      <input :id="`auto-on-${r.id}`" type="checkbox" role="switch" :checked="r.enabled" :disabled="busy" @change="toggleRule(r, $event)" />
                      <span>{{ r.enabled ? 'On' : 'Off' }}<span class="sr-only"> {{ r.name }}</span></span>
                    </label>
                    <RowMenu :label="`More for ${r.name}`" :disabled="busy" :actions="[{ label: 'Edit', run: () => openRuleForm(r.id) }, { label: 'Delete', danger: true, run: () => removeRule(r) }]" />
                  </template>
                  <span v-else class="tag" :class="r.enabled ? 'tag-done' : 'tag-later'">{{ r.enabled ? 'On' : 'Off' }}</span>
                </div>
              </div>
              <p class="auto-sentence">{{ ruleSentence(r) }}</p>
              <p class="hint auto-meta">
                <span v-if="r.timingKey">Timing: <router-link :to="{ name: 'admin-follow-up-timing' }">{{ timingLabel(r.timingKey) }}</router-link>. </span>
                <span v-if="onlyIfWords(r)">Only if: {{ onlyIfWords(r) }}. </span>
                <span>Last ran: {{ r.lastRunAt ? formatDateTime(r.lastRunAt) : 'not yet' }}.</span>
              </p>
            </li>
          </ul>
        </section>
      </div>

      <section v-show="tab === 'emails'" class="card" role="tabpanel" aria-labelledby="auto-emails-h">
        <div class="auto-card-head">
          <h2 id="auto-emails-h">Emails</h2>
          <BaseButton v-if="canEdit && !tpl" type="button" variant="secondary" @click="editTemplate(null)" icon="plus">New email</BaseButton>
        </div>
        <p class="hint hint-key">Write in your own words. {firstName}, {organization} and {ownerName} are filled in for each person. Every email ends with a line that lets the person ask you to stop; you cannot remove it.</p>
        <form v-if="tpl" class="auto-form" novalidate @submit.prevent="saveTemplate">
          <h3 id="auto-tpl-form-h" tabindex="-1">{{ tpl.id ? 'Edit email' : 'New email' }}</h3>
          <label for="auto-tpl-name">Name (only you see this)</label>
          <BaseInput id="auto-tpl-name" v-model="tpl.name" maxlength="120" autocomplete="off" />
          <label for="auto-tpl-subject">Subject</label>
          <BaseInput id="auto-tpl-subject" v-model="tpl.subject" maxlength="200" autocomplete="off" />
          <label for="auto-tpl-body">Text</label>
          <BaseTextarea id="auto-tpl-body" v-model="tpl.body" rows="12" maxlength="4000" />
          <p v-if="tplProblem" class="problem" role="alert">{{ tplProblem }}</p>
          <div class="row-actions">
            <BaseButton type="submit" :disabled="busy" icon="check">Save email</BaseButton>
            <BaseButton type="button" variant="secondary" @click="tpl = null" icon="close">Cancel</BaseButton>
          </div>
        </form>
        <p v-if="data.templates.length === 0 && !tpl">No emails yet.</p>
        <div v-if="data.templates.length" class="table-wrap">
          <table class="stack-table auto-table">
            <thead><tr><th scope="col">Email</th><th scope="col">Subject</th><th scope="col">Used by</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              <tr v-for="t in data.templates" :key="t.id">
                <th scope="row" data-label="Email" class="auto-name">
                  {{ t.name }}
                  <pre class="auto-body">{{ t.body }}</pre>
                </th>
                <td data-label="Subject">{{ t.subject }}</td>
                <td data-label="Used by">
                  <span v-if="t.usedBy === 0">No rule</span>
                  <ul v-else class="auto-used"><li v-for="r in rulesUsing(t.id)" :key="r.id">{{ r.name }} <span class="tag" :class="r.enabled ? 'tag-done' : 'tag-later'">{{ r.enabled ? 'On' : 'Off' }}</span></li></ul>
                </td>
                <td data-label="Actions" class="auto-actions">
                  <template v-if="canEdit">
                    <BaseButton type="button" variant="secondary" class="compact" :disabled="busy" @click="editTemplate(t)" icon="pencil" icon-only title="Edit">Edit<span class="sr-only"> {{ t.name }}</span></BaseButton>
                    <BaseButton type="button" variant="danger" class="compact" :disabled="busy || t.usedBy > 0" :title="t.usedBy > 0 ? 'A rule uses this email. Change the rule first.' : 'Remove'" @click="removeTemplate(t)" icon="trash" icon-only>Remove<span class="sr-only"> {{ t.name }}</span></BaseButton>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>

      <section v-show="tab === 'log'" class="card" role="tabpanel" aria-labelledby="auto-log-h">
        <h2 id="auto-log-h">Run log</h2>
        <p v-if="data.log.length === 0">Nothing has run yet.</p>
        <div v-else class="table-wrap">
          <table class="stack-table">
            <thead><tr><SortTh label="When" :sorted="logSort.ariaSort('when')" @sort="logSort.click('when', 'desc')" /><SortTh label="Rule" :sorted="logSort.ariaSort('rule')" @sort="logSort.click('rule')" /><SortTh label="For" :sorted="logSort.ariaSort('who')" @sort="logSort.click('who')" /><SortTh label="Result" :sorted="logSort.ariaSort('result')" @sort="logSort.click('result')" /></tr></thead>
            <tbody>
              <tr v-for="l in sortedLog" :key="l.id">
                <td>{{ formatDateTime(l.at) }}</td>
                <td>{{ l.ruleName }}</td>
                <td><router-link :to="{ name: 'organization', params: { id: l.organizationId } }">{{ l.contact }}</router-link></td>
                <td><span class="tag" :class="l.result === 'failed' ? 'tag-overdue' : l.result === 'skipped' ? 'tag-later' : 'tag-done'">{{ rowResult(l) }}</span></td>
              </tr>
            </tbody>
          </table>
        </div>
        <p class="hint">The newest 100 runs. The log keeps what happened, never the text of an email.</p>
      </section>
    </template>
  </div>
</template>

<style scoped>
.auto-table { margin-top: 1rem; }
.auto-table th[scope='row'] { text-align: left; font-weight: 700; }
.auto-actions { white-space: nowrap; }
@media (max-width: 47.99rem) { .auto-actions { white-space: normal; } }
.auto-actions > * { vertical-align: middle; margin-right: .5rem; }
.auto-if { display: block; }
.auto-used { list-style: none; margin: 0; padding: 0; display: grid; gap: .35rem; }
.auto-switch.is-on span { color: var(--working-fg); }
.auto-rules { list-style: none; padding: 0; margin: 1rem 0 0; }
.auto-name { margin: 0; font-size: var(--text-body, 1rem); }
.auto-meta { margin: 0; }
.recipe-row { list-style: none; margin: 1rem 0 0; padding: 0; display: grid; gap: .75rem; grid-template-columns: repeat(auto-fit, minmax(15rem, 1fr)); }
.recipe-card { border: 1px solid var(--sand-edge); border-radius: var(--radius-panel); background: var(--sand-bg); padding: 1rem; display: flex; flex-direction: column; gap: .5rem; }
.recipe-card h3 { margin: 0; }
.recipe-card p { margin: 0; flex: 1; }
.auto-rule { padding: .9rem 0; border-top: 1px solid var(--row-line); }
.auto-rule:first-child { border-top: 0; }
.auto-rule-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem 1rem; }
.auto-sentence { margin: .4rem 0; }
.auto-switch { display: inline-flex; align-items: center; gap: .5rem; min-height: 36px; min-width: 44px; font-weight: 700; margin: 0; }
.auto-body { white-space: pre-wrap; font: inherit; background: var(--sand-bg); padding: .75rem 1rem; border-radius: var(--radius-input); margin: .5rem 0; }
.auto-form { margin: 1rem 0; }
.auto-form textarea, .auto-form input { width: 100%; }
.auto-flash { position: sticky; top: 0; z-index: 2; }
.auto-flash > p { margin: .5rem 0; box-shadow: 0 2px 6px color-mix(in srgb, var(--navy) 18%, transparent); }
.auto-form h3:focus { outline: none; }
/* Compact layout: header with the pause switch beside the title, sub tabs, settings as rows. */
.auto-top { display: flex; flex-wrap: wrap; align-items: flex-start; justify-content: space-between; gap: .5rem 1.5rem; }
.auto-top h2 { margin: 0 0 .15rem; }
.auto-pause { display: flex; align-items: center; gap: .5rem; flex: none; }
.auto-pause :deep(button) { margin: 0; min-height: 36px; }
.auto-tabs { display: flex; flex-wrap: wrap; gap: 4px; margin: .5rem 0 .75rem; border-bottom: 1px solid var(--line); }
.auto-tab { border-radius: 8px 8px 0 0; margin: 0; min-height: 36px; padding-block: 4px; }
.auto-tab[aria-selected='true'] { background: var(--navy-deep); color: var(--white); font-weight: 700; }
.auto-card-head { display: flex; align-items: center; justify-content: space-between; gap: .5rem 1rem; flex-wrap: wrap; }
.auto-card-head h2, .auto-recipes summary h2 { margin: 0; }
.auto-card-head :deep(button) { margin: 0; min-height: 36px; }
.auto-card-head :deep(button) { min-height: 36px; padding: 0 .9rem; font-size: .95rem; }
/* Rule row: the switch and the ... button match the 36px buttons used elsewhere, not the big 44px ones. */
.auto-actions { display: inline-flex; align-items: center; gap: .5rem; }
.auto-actions > * { margin-right: 0; }
.auto-actions :deep(button) { min-height: 36px; padding: 0 .6rem; }
.auto-actions :deep(button.icon-only), .auto-actions :deep(.row-menu button) { width: 36px; min-width: 36px; padding: 0; }
.auto-recipes { margin-bottom: .75rem; }
.auto-recipes summary { cursor: pointer; }
.auto-settings { padding-block: .25rem; }
.set-row { display: grid; grid-template-columns: minmax(0, 1fr) auto; align-items: center; gap: .25rem 1.5rem; padding: .6rem 0; border-top: 1px solid var(--row-line); }
.set-row:first-child { border-top: 0; }
.set-text { display: grid; gap: .1rem; }
.set-text .hint { margin: 0; }
.set-control { display: flex; align-items: center; gap: .5rem; margin: 0; }
.set-control :deep(button) { margin: 0; min-height: 36px; }
.set-days { width: 5.5rem; margin: 0; }
.auto-switch { min-height: 36px; }
.recipe-row { margin-top: .5rem; gap: .5rem; grid-template-columns: repeat(auto-fit, minmax(13rem, 1fr)); }
.recipe-card { padding: .6rem .75rem; gap: .25rem; }
.recipe-card :deep(button) { margin: 0; min-height: 34px; align-self: flex-start; }
.auto-rules { margin-top: .5rem; }
.auto-rule { padding: .5rem 0; }
.auto-sentence { margin: .15rem 0; }
@media (max-width: 47.99rem) { .set-row { grid-template-columns: 1fr; } }
</style>
