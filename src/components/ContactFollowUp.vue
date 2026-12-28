<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
import BaseInput from '../ui/BaseInput.vue';
import BaseButton from '../ui/BaseButton.vue';
// A contact's follow-up timing. Each moment shows the default or this contact's own number. The owner can set
// a number, choose "no follow-up", or go back to the default. "Call missed" tells the automations a call did not
// happen. Everyone on staff sees this; only the owner changes it. Wording is plain, never colour alone.
import { computed, onMounted, ref } from 'vue';
import type { z } from 'zod';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { dayWords } from '../lib/followUpWords';
import type { contactFollowUpCard } from '../contract';
import { useSession } from '../stores/session';

type Card = z.output<typeof contactFollowUpCard>;
const props = defineProps<{ organizationId: string }>();
const session = useSession();
const canEdit = computed(() => session.isOwner);
const card = ref<Card | null>(null);
const draft = ref<Record<string, number | string>>({});
const problem = ref('');
const notice = ref('');
const busy = ref(false);

function show(c: Card) {
  card.value = c;
  draft.value = Object.fromEntries(c.moments.map((m) => [m.key, m.days ?? m.defaultDays]));
}
onMounted(() => adminApi.contactFollowUp(props.organizationId).then(show).catch(() => (card.value = null)));

async function run(action: () => Promise<Card>, ok: string) {
  busy.value = true;
  problem.value = '';
  notice.value = '';
  try {
    show(await action());
    notice.value = ok;
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  } finally {
    busy.value = false;
  }
}
function setDays(m: Card['moments'][number]) {
  const n = Number(draft.value[m.key]);
  if (!Number.isInteger(n) || n < 0 || n > 60) return void (problem.value = PROBLEMS.daysMustBeAWhole);
  return run(() => adminApi.setContactFollowUp(props.organizationId, m.key, { mode: 'custom', days: n }), `Saved: ${dayWords(n)} for "${m.label}".`);
}
const setNone = (m: Card['moments'][number]) => run(() => adminApi.setContactFollowUp(props.organizationId, m.key, { mode: 'none' }), `No follow-up for "${m.label}".`);
const useDefault = (m: Card['moments'][number]) => run(() => adminApi.resetContactFollowUp(props.organizationId, m.key), `"${m.label}" uses the default again.`);
const useAllDefaults = () => run(() => adminApi.resetContactFollowUp(props.organizationId), 'Every moment uses the default again.');
async function callMissed() {
  busy.value = true;
  problem.value = '';
  notice.value = '';
  try {
    await adminApi.markCallMissed(props.organizationId);
    notice.value = 'Marked as a missed call. It is on the timeline. If the rebooking rule is On, they get one short email the next weekday window.';
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  } finally {
    busy.value = false;
  }
}
const anyCustom = computed(() => !!card.value?.moments.some((m) => m.custom));
const summary = (m: Card['moments'][number]) => (m.none ? 'No follow-up' : m.custom ? `Their own: ${dayWords(m.days ?? 0)}` : `Default: ${dayWords(m.defaultDays)}`);
const ownCount = computed(() => card.value?.moments.filter((m) => m.custom).length ?? 0);
</script>

<template>
  <details v-if="card" class="card fold fu-card">
    <summary><h2 id="fu-heading">Individual follow-up</h2><span class="hint">{{ anyCustom ? `${ownCount} ${ownCount === 1 ? 'moment has' : 'moments have'} their own timing` : 'Uses the defaults' }}</span></summary>
    <p class="hint">
      How long each follow-up waits for this contact only, apart from the global rules. The global rules are under
      <router-link :to="{ name: 'admin-follow-up-timing' }">Settings > Follow-up timing</router-link>. A number set here wins over the default.
    </p>
    <ul class="fu-list">
      <li v-for="m in card.moments" :key="m.key" class="fu-row">
        <div>
          <strong>{{ m.label }}</strong>
          <span class="tag" :class="m.custom ? 'tag-waiting' : 'tag-later'">{{ summary(m) }}</span>
          <p class="hint">{{ m.what }}</p>
          <p v-if="m.custom" class="hint">The default is {{ dayWords(m.defaultDays) }}. This contact differs: {{ m.none ? 'no follow-up' : dayWords(m.days ?? 0) }}.</p>
        </div>
        <div v-if="canEdit" class="fu-edit">
          <label class="sr-only" :for="`fu-${m.key}`">Days for {{ m.label }}</label>
          <BaseInput :id="`fu-${m.key}`" v-model.number="draft[m.key]" class="fu-days" type="number" min="0" max="60" inputmode="numeric" :disabled="busy" />
          <BaseButton type="button" class="compact" :disabled="busy" @click="setDays(m)">Set days<span class="sr-only"> for {{ m.label }}</span></BaseButton>
          <BaseButton type="button" variant="secondary" class="compact" :disabled="busy || m.none" @click="setNone(m)">No follow-up<span class="sr-only"> for {{ m.label }}</span></BaseButton>
          <BaseButton v-if="m.custom" type="button" variant="secondary" class="compact" :disabled="busy" @click="useDefault(m)">Reset to default ({{ dayWords(m.defaultDays) }})<span class="sr-only"> for {{ m.label }}</span></BaseButton>
        </div>
      </li>
    </ul>
    <div v-if="canEdit" class="row-actions">
      <BaseButton v-if="anyCustom" type="button" variant="secondary" :disabled="busy" @click="useAllDefaults">Reset everything to the defaults</BaseButton>
    </div>
    <div v-if="canEdit" class="fu-missed">
      <h3 id="fu-missed-h">A call did not happen?</h3>
      <p class="hint">Mark it as missed. It adds a note to the timeline. If the "Rebook after a missed call" rule is On, they get one short email asking to find another time, unless they book again first.</p>
      <BaseButton type="button" variant="secondary" :disabled="busy" @click="callMissed">Call missed</BaseButton>
    </div>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>
  </details>
</template>

<style scoped>
.fu-list { list-style: none; margin: 0; padding: 0; }
.fu-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: .5rem 1rem; padding: .75rem 0; border-top: 1px solid var(--row-line); }
.fu-row:first-child { border-top: 0; }
.fu-edit { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem; }
input.fu-days { width: 4rem; min-height: 40px; padding: .25rem .5rem; text-align: center; appearance: textfield; -moz-appearance: textfield; }
input.fu-days::-webkit-outer-spin-button, input.fu-days::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.fu-missed { margin-top: 1rem; padding-top: 1rem; border-top: 1px solid var(--row-line); }
</style>
