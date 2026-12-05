<script setup lang="ts">
// Deliverables on the admin client page (Phase 5a): the design document first, then each module.
// The owner adds, renames, reorders and removes them; the assistant only reads. A deliverable is
// locked until the one before it is approved. Posting rounds and decisions arrive in 5b and 5c.
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { useSession } from '../stores/session';
import type { z } from 'zod';
import type { adminDeliverablesResponse } from '../contract';

const props = defineProps<{ projectId: string }>();
const session = useSession();

type Listing = z.output<typeof adminDeliverablesResponse>;
type Item = Listing['deliverables'][number];

const phase = ref<Listing['phase'] | null>(null);
const items = ref<Item[] | null>(null);
const failed = ref(false);
const notice = ref<{ ok: boolean; text: string } | null>(null);
const busy = ref(false);

async function load() {
  try {
    const r = await adminApi.deliverables(props.projectId);
    phase.value = r.phase;
    items.value = r.deliverables;
    failed.value = false;
  } catch {
    failed.value = true;
  }
}
onMounted(load);

/** Run a change, show the new list or a plain sentence, never leave the buttons stuck. */
async function run(change: () => Promise<{ deliverables: Item[] }>, okText: string) {
  busy.value = true;
  notice.value = null;
  try {
    items.value = (await change()).deliverables;
    notice.value = { ok: true, text: okText };
    return true;
  } catch (e) {
    notice.value = { ok: false, text: explain(e instanceof ApiError ? e.code : 'unknown') };
    return false;
  } finally {
    busy.value = false;
  }
}

const STATE = {
  approved: 'Approved',
  locked: 'Locked until the one before is approved',
  waiting_owner: 'Your turn',
  in_review: 'With the client for review',
} as const;
const TAG = { approved: 'tag-done', locked: 'tag-later', waiting_owner: 'tag-waiting', in_review: 'tag-working' } as const;

const canAdd = computed(() => session.isOwner && phase.value === 'project');

// ---- add
const adding = ref(false);
const form = ref({ title: '', reviewDays: 5, isFinal: false });
const missing = ref('');
async function add() {
  if (!form.value.title.trim()) {
    missing.value = 'Type a title for the deliverable.';
    return;
  }
  missing.value = '';
  const ok = await run(
    () => adminApi.addDeliverable(props.projectId, { title: form.value.title.trim(), reviewDays: form.value.reviewDays, isFinal: form.value.isFinal }),
    `"${form.value.title.trim()}" added at the end of the list.`,
  );
  if (ok) {
    form.value = { title: '', reviewDays: 5, isFinal: false };
    adding.value = false;
  }
}

// ---- edit
const editing = ref<string | null>(null);
const edit = ref({ title: '', reviewDays: 5, isFinal: false });
function startEdit(d: Item) {
  editing.value = d.id;
  edit.value = { title: d.title, reviewDays: d.reviewDays, isFinal: d.isFinal };
}
async function saveEdit(d: Item) {
  if (!edit.value.title.trim()) {
    missing.value = 'Type a title for the deliverable.';
    return;
  }
  missing.value = '';
  const body = d.kind === 'design_document'
    ? { title: edit.value.title.trim(), reviewDays: edit.value.reviewDays }
    : { title: edit.value.title.trim(), reviewDays: edit.value.reviewDays, isFinal: edit.value.isFinal };
  if (await run(() => adminApi.updateDeliverable(d.id, body), 'Saved.')) editing.value = null;
}

// ---- move and remove
const move = (d: Item, direction: 'up' | 'down') => run(() => adminApi.moveDeliverable(d.id, direction), `"${d.title}" moved ${direction}.`);
const removing = ref<string | null>(null);
async function remove(d: Item) {
  if (await run(() => adminApi.removeDeliverable(d.id), `"${d.title}" removed.`)) removing.value = null;
}
/** A deliverable can move only between others that are not the design document or approved. */
const canMoveUp = (i: number) => !!items.value && i > 1 && items.value[i]!.kind !== 'design_document' && items.value[i]!.state !== 'approved' && items.value[i - 1]!.kind !== 'design_document' && items.value[i - 1]!.state !== 'approved';
const canMoveDown = (i: number) => !!items.value && i < items.value.length - 1 && items.value[i]!.kind !== 'design_document' && items.value[i]!.state !== 'approved' && items.value[i + 1]!.state !== 'approved';
const canRemove = (d: Item) => d.kind !== 'design_document' && d.state !== 'approved';
</script>

<template>
  <h2 id="deliverables-heading">Deliverables</h2>
  <p v-if="failed" class="problem" role="alert">We could not load the deliverables. Please reload the page.</p>
  <p v-else-if="!items" role="status">Loading…</p>
  <template v-else>
    <p v-if="notice" :class="notice.ok ? 'ok' : 'problem'" :role="notice.ok ? 'status' : 'alert'">{{ notice.text }}</p>
    <p v-if="phase === 'onboarding'" class="hint">The design document appears here when you move the project to the Project phase.</p>
    <p v-else-if="!items.length" class="hint">No deliverables yet.</p>
    <p v-if="phase !== 'onboarding'" class="hint">The design document comes first. Each module after it opens when the one before is approved. The final delivery can be a file or a link.</p>
    <ol class="deliverable-list" aria-label="Deliverables, in order">
      <li v-for="(d, i) in items" :key="d.id" class="deliverable panel">
        <div class="deliverable-head">
          <h3><span class="deliverable-no">{{ i + 1 }}.</span> {{ d.title }}</h3>
          <span class="tag" :class="TAG[d.state]">{{ STATE[d.state] }}</span>
        </div>
        <p class="hint">
          {{ d.reviewDays }} business days to review<template v-if="d.isFinal"> · Final delivery</template><template v-if="d.kind === 'design_document'"> · Design document</template>
        </p>
        <form v-if="editing === d.id" class="confirm" novalidate @submit.prevent="saveEdit(d)">
          <label :for="`t-${d.id}`">Title</label>
          <input :id="`t-${d.id}`" v-model="edit.title" maxlength="200" />
          <label :for="`r-${d.id}`">Business days to review</label>
          <input :id="`r-${d.id}`" v-model.number="edit.reviewDays" type="number" min="1" max="30" />
          <label v-if="d.kind !== 'design_document'" class="check"><input v-model="edit.isFinal" type="checkbox" /> This is the final delivery (can be a link)</label>
          <p v-if="missing" class="problem" role="alert">{{ missing }}</p>
          <div class="row-actions">
            <button type="submit" :disabled="busy">Save</button>
            <button type="button" class="secondary" @click="(editing = null), (missing = '')">Cancel</button>
          </div>
        </form>
        <div v-else-if="session.isOwner && d.state !== 'approved'" class="row-actions">
          <button type="button" class="secondary compact" :disabled="busy" @click="startEdit(d)">Edit<span class="sr-only">: {{ d.title }}</span></button>
          <button type="button" class="secondary compact" :disabled="busy || !canMoveUp(i)" @click="move(d, 'up')">Move up<span class="sr-only">: {{ d.title }}</span></button>
          <button type="button" class="secondary compact" :disabled="busy || !canMoveDown(i)" @click="move(d, 'down')">Move down<span class="sr-only">: {{ d.title }}</span></button>
          <button v-if="canRemove(d) && removing !== d.id" type="button" class="secondary compact" :disabled="busy" @click="removing = d.id">Remove<span class="sr-only">: {{ d.title }}</span></button>
        </div>
        <div v-if="removing === d.id" class="confirm" role="group" :aria-label="`Remove ${d.title}`">
          <p>Remove "{{ d.title }}"? The client will no longer see it.</p>
          <div class="row-actions">
            <button type="button" class="caution" :disabled="busy" @click="remove(d)">Yes, remove it</button>
            <button type="button" class="secondary" @click="removing = null">Keep it</button>
          </div>
        </div>
      </li>
    </ol>
    <template v-if="canAdd">
      <button v-if="!adding" type="button" class="secondary" @click="adding = true">Add a deliverable</button>
      <form v-else class="confirm" novalidate @submit.prevent="add">
        <label for="new-deliverable">Title</label>
        <input id="new-deliverable" v-model="form.title" maxlength="200" />
        <label for="new-review">Business days to review</label>
        <input id="new-review" v-model.number="form.reviewDays" type="number" min="1" max="30" />
        <label class="check"><input v-model="form.isFinal" type="checkbox" /> This is the final delivery (can be a link)</label>
        <p v-if="missing" class="problem" role="alert">{{ missing }}</p>
        <div class="row-actions">
          <button type="submit" :disabled="busy">Add deliverable</button>
          <button type="button" class="secondary" @click="(adding = false), (missing = '')">Cancel</button>
        </div>
      </form>
    </template>
  </template>
</template>
