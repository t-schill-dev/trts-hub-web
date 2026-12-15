<script setup lang="ts">
// Reach out to cold leads. The button lives on Today. It opens a window with the leads the CRM recommends (the "not
// contacted" column), and why each fits. When the owner approves, one DRAFT per lead is written to Drafts to review.
// Nothing is ever sent from here: the owner reads each draft and sends it by hand.
import { computed, ref } from 'vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import type { OutreachCandidate } from '../contract';
import BaseButton from '../ui/BaseButton.vue';
import BaseInput from '../ui/BaseInput.vue';

defineProps<{ isOwner: boolean }>();
const emit = defineEmits<{ drafted: [] }>();

type Overview = Awaited<ReturnType<typeof adminApi.outreach>>;
const ov = ref<Overview | null>(null);
const open = ref(false);
const picked = ref<Set<string>>(new Set());
const busy = ref(false);
const problem = ref('');
const result = ref('');
const cap = ref('10');

async function load() {
  try {
    ov.value = await adminApi.outreach();
    picked.value = new Set(ov.value.candidates.map((x) => x.organizationId));
    cap.value = String(ov.value.dailyCap);
  } catch {
    ov.value = null;
  }
}
load();

const count = computed(() => ov.value?.candidates.length ?? 0);
const chosen = computed(() => (ov.value?.candidates ?? []).filter((x) => picked.value.has(x.organizationId)));
function toggle(x: OutreachCandidate, on: boolean) {
  const next = new Set(picked.value);
  if (on) next.add(x.organizationId); else next.delete(x.organizationId);
  picked.value = next;
}
async function show() {
  result.value = ''; problem.value = '';
  await load();
  open.value = true;
}
async function setPaused(paused: boolean) {
  problem.value = '';
  try { await adminApi.setOutreach({ paused }); await load(); }
  catch (e) { problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.'; }
}
async function saveCap() {
  const n = Number(cap.value);
  if (!Number.isInteger(n) || n < 1 || n > 25) { problem.value = 'Choose a daily limit from 1 to 25.'; return; }
  problem.value = '';
  try { await adminApi.setOutreach({ dailyCap: n }); await load(); }
  catch (e) { problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not save. Please try again.'; }
}
async function approve() {
  busy.value = true; problem.value = '';
  try {
    const r = await adminApi.draftOutreach(chosen.value.map((x) => x.organizationId));
    result.value = `${r.drafted.length} ${r.drafted.length === 1 ? 'draft is' : 'drafts are'} ready in Drafts to review.${r.skipped.length ? ` ${r.skipped.length} skipped.` : ''}`;
    await load();
    emit('drafted');
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not make the drafts. Please try again.';
  } finally { busy.value = false; }
}
</script>

<template>
  <section v-if="ov" class="panel outreach-card" aria-labelledby="outreach-h">
    <h2 id="outreach-h">Reach out to cold leads</h2>
    <p class="hint">
      {{ ov.notContacted }} {{ ov.notContacted === 1 ? 'lead is' : 'leads are' }} not contacted yet. Choose who to write to, and drafts are made for you to read and send yourself. Nothing is sent.
    </p>
    <p v-if="ov.paused" class="note">Outreach is paused{{ isOwner ? '. Open the window to switch it on.' : '. The owner switches it on.' }}</p>
    <BaseButton type="button" icon="send" :disabled="!isOwner" @click="show">
      Reach out to {{ Math.min(count, 10) }} cold {{ count === 1 ? 'lead' : 'leads' }}
    </BaseButton>
    <p v-if="!count && !ov.paused" class="empty-note">{{ ov.leftToday === 0 ? 'Today\'s limit is used. More tomorrow.' : 'No leads are waiting in To contact with an email address.' }}</p>

    <div v-if="open" class="outreach-pop" role="dialog" aria-modal="true" aria-labelledby="outreach-title" @keydown.esc="open = false">
      <h2 id="outreach-title">Recommended leads</h2>
      <p class="hint">From your not contacted list. Untick anyone you would rather skip. Each draft ends with an opt-out line, and a lead is never drafted twice.</p>
      <div class="outreach-switches">
        <BaseButton v-if="ov.paused" type="button" variant="secondary" icon="check" @click="setPaused(false)">Switch outreach on</BaseButton>
        <BaseButton v-else type="button" variant="secondary" icon="ban" @click="setPaused(true)">Pause outreach</BaseButton>
        <label for="outreach-cap">Daily limit</label>
        <BaseInput id="outreach-cap" v-model="cap" type="number" min="1" max="25" @change="saveCap" />
        <span class="row-sub">{{ ov.usedToday }} used today, {{ ov.leftToday }} left</span>
      </div>
      <p v-if="!ov.researchOn" class="row-sub">Drafts use a plain template. Adding the research and writing keys switches on company research.</p>
      <ul class="quiet-list">
        <li v-for="x in ov.candidates" :key="x.organizationId">
          <input :id="`oc-${x.organizationId}`" type="checkbox" :checked="picked.has(x.organizationId)" @change="toggle(x, ($event.target as HTMLInputElement).checked)" />
          <label :for="`oc-${x.organizationId}`">
            <strong>{{ x.organizationName }}</strong>
            <span class="row-sub">{{ x.contactName }}{{ x.title ? `, ${x.title}` : '' }} · {{ x.contactEmail }}</span>
            <span class="row-sub">Why: {{ x.fit || 'In your not contacted list.' }}</span>
          </label>
        </li>
      </ul>
      <p v-if="!ov.candidates.length" class="empty-note">Nobody to suggest right now.</p>
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      <p v-if="result" class="note" role="status">{{ result }}</p>
      <div class="row-actions">
        <BaseButton type="button" :disabled="busy || ov.paused || !chosen.length" icon="pencil" @click="approve">Make {{ chosen.length }} {{ chosen.length === 1 ? 'draft' : 'drafts' }}</BaseButton>
        <BaseButton type="button" variant="secondary" icon="close" @click="open = false">Close</BaseButton>
      </div>
    </div>
  </section>
</template>

<style scoped>
.outreach-pop { position: fixed; inset: 0 0 0 auto; width: min(32rem, 100%); background: #fff; border-left: 1px solid var(--line); padding: 1rem; overflow: auto; z-index: 30; box-shadow: -4px 0 16px rgba(0, 0, 0, 0.12); display: grid; gap: .75rem; align-content: start; }
.outreach-switches { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.outreach-switches input { width: 5rem; }
.quiet-list { list-style: none; margin: 0; padding: 0; }
.quiet-list li { display: flex; gap: .5rem; align-items: flex-start; padding: .5rem 0; border-bottom: 1px solid var(--line); }
.quiet-list input { width: 1.5rem; height: 1.5rem; min-height: 0; margin-top: .2rem; }
.quiet-list label { display: grid; gap: 2px; }
</style>
