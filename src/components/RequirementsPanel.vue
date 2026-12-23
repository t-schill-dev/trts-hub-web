<script setup lang="ts">
import ProblemNote from './ProblemNote.vue';
import { describe } from '../lib/problems';
import { OFFLINE_TEXT } from '../lib/problems';
import BaseInput from '../ui/BaseInput.vue';
import BaseSelect from '../ui/BaseSelect.vue';
import BaseTextarea from '../ui/BaseTextarea.vue';
import BaseButton from '../ui/BaseButton.vue';
// Requirements and change requests, for both sides.
// Client: add a requirement (text and an optional https link), read each one's status in words, join its
// discussion, and (only the named approver) approve a change request.
// Staff: the same list with the triage controls (status, impact note), the discussion, and the CR number.
// The owner writes; the assistant only reads. Status is always words, never colour alone.
import { computed, nextTick, onMounted, ref } from 'vue';
import { scrollToTarget } from '../lib/focusTarget';
import { site } from '../config/site';
import { REQUIREMENT_STATUS } from '../copy/client';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { clientApi } from '../lib/clientApi';
import { clientFiles } from '../lib/filesApi';
import { formatDate } from '../lib/format';
import DiscussionThread from './DiscussionThread.vue';
import type { z } from 'zod';
import type { requirementRecord } from '../contract';

type Req = z.infer<typeof requirementRecord>;
type Status = Req['status'];
const props = defineProps<{ mode: 'client' | 'staff'; organizationId?: string; canWrite?: boolean; focus?: string }>();
const staff = computed(() => props.mode === 'staff');

const items = ref<Req[] | null>(null);
const isApprover = ref(false);
const phase = ref<string | null>(null);
const parts = ref<{ id: string; title: string }[]>([]);
const problem = ref('');
const helpNote = ref(false);
const formHelp = ref(false);
const busy = ref(false);

function takeClient(r: { requirements: Req[]; isApprover: boolean; phase: string | null }) {
  items.value = r.requirements;
  isApprover.value = r.isApprover;
  phase.value = r.phase;
}
async function load() {
  problem.value = '';
  try {
    if (staff.value) items.value = (await adminApi.requirements(props.organizationId)).requirements;
    else takeClient(await clientApi.requirements());
  } catch (e) {
    problem.value = describe(e, 'We could not load the requirements. Please reload the page.').text;
    helpNote.value = describe(e, '').help && !staff.value;
  }
}
onMounted(async () => {
  await load();
  if (props.focus) scrollToTarget(`req-${props.focus}`);
  if (!staff.value) {
    try {
      parts.value = (await clientApi.deliverables()).deliverables.map((d) => ({ id: d.id, title: d.title }));
    } catch {
      parts.value = []; // the part is optional, so a missing list never blocks adding a requirement
    }
  }
});

const closed = computed(() => phase.value === 'closed');
const words = (s: Status) => REQUIREMENT_STATUS[s];
const nobody = computed(() => (items.value ?? []).length === 0);
const canWriteNow = computed(() => (staff.value ? !!props.canWrite : true));

function explainClient(e: unknown, fallback: string) {
  if (!(e instanceof ApiError)) return fallback;
  if (e.code === 'network_error') return OFFLINE_TEXT;
  if (e.code === 'wrong_phase') return 'This project is closed, so it takes no new changes.';
  if (e.code === 'not_approver') return 'Only the person named to approve changes can approve this one.';
  return fallback;
}
async function run(action: () => Promise<void>, fallback: string) {
  busy.value = true;
  problem.value = '';
  try {
    await action();
  } catch (e) {
    problem.value = staff.value ? (e instanceof ApiError ? explain(e.code, e.field) : fallback) : explainClient(e, fallback);
    helpNote.value = !staff.value && describe(e, '').help;
  } finally {
    busy.value = false;
  }
}

// ---- client: add
const form = ref({ body: '', link: '', deliverableId: '' });
// The form stays folded behind a button until the client asks for it.
const adding = ref(false);
const addField = ref<HTMLTextAreaElement | null>(null);
async function openAdd() {
  adding.value = true;
  await nextTick();
  addField.value?.focus();
}
const formProblem = ref('');
async function add() {
  formProblem.value = '';
  formHelp.value = false;
  const text = form.value.body.trim();
  const link = form.value.link.trim();
  if (!text) return void (formProblem.value = 'Write what you would like first.');
  if (link && !/^https:\/\//.test(link)) return void (formProblem.value = 'The link must start with https://');
  busy.value = true;
  try {
    takeClient(await clientApi.addRequirement({ body: text, links: link ? [link] : [], deliverableId: form.value.deliverableId || null }));
    form.value = { body: '', link: '', deliverableId: '' };
    adding.value = false;
  } catch (e) {
    formProblem.value = explainClient(e, 'That did not save. Your text is still here, so you can try again.');
    formHelp.value = describe(e, '').help;
  } finally {
    busy.value = false;
  }
}
const approve = (r: Req) => run(async () => takeClient(await clientApi.approveRequirement(r.id)), 'That did not save. Please try again.');

// ---- discussion
const drafts = ref<Record<string, string>>({});
async function comment(r: Req) {
  const text = (drafts.value[r.id] ?? '').trim();
  if (!text) return void (problem.value = 'Write your message first.');
  await run(async () => {
    if (staff.value) {
      const updated = await adminApi.commentRequirement(r.id, text);
      items.value = (items.value ?? []).map((x) => (x.id === r.id ? updated : x));
    } else takeClient(await clientApi.commentRequirement(r.id, text));
    drafts.value[r.id] = '';
  }, 'That message did not send. Your text is still here, so you can try again.');
}
const thread = (r: Req) => [{ id: r.id, roundNo: 0, frozen: false, decision: null, comments: r.comments }];

// ---- staff: triage
const triage = ref<Record<string, { status: Status; note: string }>>({});
const edit = (r: Req) => (triage.value[r.id] ??= { status: r.status, note: r.impactNote ?? '' });
/** Save stays off until the status or the impact note differs from what is saved. */
const changed = (r: Req) => {
  const t = edit(r);
  return t.status !== r.status || (t.status === 'change_request' && t.note.trim() !== (r.impactNote ?? '').trim());
};
const approvedLocked = (r: Req) => !!r.approvedAt;
async function saveTriage(r: Req) {
  const t = edit(r);
  await run(async () => {
    const updated = await adminApi.triageRequirement(r.id, { status: t.status, impactNote: t.note.trim() || undefined });
    items.value = (items.value ?? []).map((x) => (x.id === r.id ? updated : x));
    delete triage.value[r.id];
  }, 'That did not save. Please try again.');
}
const choices: Status[] = ['new', 'small', 'in_scope', 'change_request', 'done'];

async function openFile(id: string) {
  try {
    window.open(await clientFiles.downloadUrl(id), '_blank', 'noopener');
  } catch (e) {
    problem.value = describe(e, 'The file could not be opened just now. Please try again.').text;
    helpNote.value = !staff.value && describe(e, '').help;
  }
}
const ownerName = site.ownerFirstName;
</script>

<template>
  <div class="requirements">
    <div v-if="!staff && !closed && !adding" class="button-row">
      <BaseButton type="button" class="main-button req-add-open" aria-controls="req-add-form" aria-expanded="false" @click="openAdd" icon="plus">Add requirement</BaseButton>
    </div>
    <form v-if="!staff && !closed && adding" id="req-add-form" class="req-form" novalidate @submit.prevent="add">
      <h2 id="req-add-h">Add requirement</h2>
      <label>What would you like?
        <BaseTextarea ref="addField" v-model="form.body" rows="3" maxlength="4000" :disabled="busy"></BaseTextarea>
      </label>
      <label>A link to an example (optional)
        <BaseInput v-model="form.link" type="url" :disabled="busy" />
      </label>
      <label v-if="parts.length">Which part is this about? (optional)
        <BaseSelect v-model="form.deliverableId" :disabled="busy">
          <option value="">Not about one part</option>
          <option v-for="p in parts" :key="p.id" :value="p.id">{{ p.title }}</option>
        </BaseSelect>
      </label>
      <ProblemNote :text="formProblem" :help="formHelp" />
      <div class="button-row">
        <BaseButton type="submit" :disabled="busy" icon="plus">Add requirement</BaseButton>
        <BaseButton type="button" variant="secondary" :disabled="busy" @click="adding = false" icon="close">Cancel</BaseButton>
      </div>
    </form>

    <ProblemNote :text="problem" :help="helpNote" />
    <p v-if="!items && !problem" role="status">Loading…</p>
    <p v-else-if="items && nobody" class="hint">No requirements yet.</p>
    <ul v-else-if="items" class="req-list">
      <li v-for="r in items" :id="`req-${r.id}`" :key="r.id" class="req-card">
        <div class="req-head">
          <span :class="['tag', `tag-${words(r.status).tone}`]">{{ words(r.status).word }}</span>
          <strong v-if="r.crLabel" class="cr-label">{{ r.crLabel }}</strong>
          <span class="row-sub">
            <template v-if="staff">{{ r.organizationName }} · </template>
            {{ r.submittedByName ?? 'Your team' }} · {{ formatDate(r.createdAt) }}<template v-if="r.deliverableTitle"> · {{ r.deliverableTitle }}</template>
          </span>
        </div>
        <p class="req-body">{{ r.body }}</p>
        <ul v-if="r.attachments.length" class="req-attach">
          <li v-for="a in r.attachments" :key="a.id">
            <a v-if="a.link" :href="a.link" target="_blank" rel="noopener noreferrer">{{ a.link }}</a>
            <template v-else-if="a.document">
              <span v-if="staff">File: {{ a.document.name }} (in Files)</span>
              <BaseButton v-else type="button" class="link-button" @click="openFile(a.document.id)">File: {{ a.document.name }}</BaseButton>
            </template>
          </li>
        </ul>
        <p v-if="!staff" class="row-sub">{{ words(r.status).help }}</p>

        <div v-if="r.crLabel && r.impactNote" class="cr-box">
          <p class="cr-title"><strong>Impact of {{ r.crLabel }}</strong></p>
          <p class="req-body">{{ r.impactNote }}</p>
          <p v-if="r.approvedAt" class="row-sub">Approved by {{ r.approvedByName ?? 'the approver' }} on {{ formatDate(r.approvedAt) }}. The work is authorized.</p>
          <template v-else-if="r.awaitingApprover">
            <p class="row-sub"><strong v-if="staff">Waiting for the client's named approver</strong><strong v-else>Waiting for your approver</strong></p>
            <BaseButton v-if="!staff && isApprover" type="button" :disabled="busy" @click="approve(r)" icon="check">Approve {{ r.crLabel }}</BaseButton>
            <p v-else-if="!staff" class="row-sub">Only the person named to approve changes can approve this. You can still add your thoughts below.</p>
          </template>
        </div>

        <div v-if="staff && canWriteNow" class="triage">
          <label>Status
            <BaseSelect v-model="edit(r).status" :disabled="busy">
              <option v-for="s in choices" :key="s" :value="s">{{ words(s).word }}</option>
            </BaseSelect>
          </label>
          <template v-if="edit(r).status === 'change_request'">
            <label :for="`impact-${r.id}`">Impact note (extra time and price)</label>
            <BaseTextarea :id="`impact-${r.id}`" v-model="edit(r).note" rows="3" maxlength="4000" :disabled="busy || approvedLocked(r)" :aria-describedby="`impact-hint-${r.id}`" placeholder="About 6 extra hours, USD 900. Moves the final delivery by one week."></BaseTextarea>
            <p :id="`impact-hint-${r.id}`" class="row-sub">The client's named approver reads this before approving.</p>
          </template>
          <div class="button-row"><BaseButton type="button" variant="secondary" :disabled="busy || !changed(r)" @click="saveTriage(r)" icon="check">Save changes</BaseButton></div>
        </div>

        <details class="req-talk" :open="props.focus === r.id">
          <summary>Discussion ({{ r.comments.length }})</summary>
          <form v-if="canWriteNow && !closed" class="req-composer" novalidate @submit.prevent="comment(r)">
            <label class="sr-only" :for="`c-${r.id}`">Write a message</label>
            <BaseTextarea :id="`c-${r.id}`" v-model="drafts[r.id]" rows="2" maxlength="4000" placeholder="Write a message…" :disabled="busy"></BaseTextarea>
            <div class="button-row"><BaseButton type="submit" variant="secondary" :disabled="busy" icon="send">Send message</BaseButton></div>
          </form>
          <p v-if="!r.comments.length" class="hint">No messages yet.</p>
          <DiscussionThread :rounds="thread(r)" :owner-name="ownerName" :label="`Discussion about ${r.crLabel ?? 'this requirement'}`" />
        </details>
      </li>
    </ul>
  </div>
</template>

<style scoped>
.requirements { display: grid; gap: 1rem; }
.req-form { display: grid; gap: .75rem; max-width: 36rem; }
.req-form textarea, .req-form input, .req-form select { width: 100%; }
.req-list { list-style: none; margin: 0; padding: 0; display: grid; gap: .75rem; }
.req-card { border: 1px solid var(--row-line); border-radius: 10px; padding: .85rem 1rem; display: grid; gap: .5rem; min-width: 0; }
.req-head { display: flex; flex-wrap: wrap; gap: .25rem .75rem; align-items: center; }
.req-body { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.req-attach { list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; align-items: center; gap: 0 1rem; overflow-wrap: anywhere; }
.req-attach li { min-width: 0; }
.cr-box { background: var(--ground); border-radius: 10px; padding: .75rem 1rem; display: grid; gap: .4rem; }
.cr-title { margin: 0; }
.triage { display: grid; gap: .5rem; max-width: 36rem; }
.triage textarea, .triage select { width: 100%; }
.req-talk summary { cursor: pointer; min-height: 44px; display: flex; align-items: center; }
.req-composer { display: grid; gap: .5rem; margin-top: .5rem; }
.req-composer textarea { width: 100%; }
.link-button { background: none; border: 0; padding: 0; color: var(--link, inherit); text-decoration: underline; font: inherit; cursor: pointer; min-height: 44px; text-align: left; }
.link-button:hover:not(:disabled) { background: none; color: inherit; }
</style>
