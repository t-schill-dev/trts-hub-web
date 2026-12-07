<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
import BaseInput from '../../ui/BaseInput.vue';
import BaseButton from '../../ui/BaseButton.vue';
// Settings > Follow-up timing. The one place that says how many days each follow-up waits. A contact can have
// their own number (set on their page); this page lists those contacts and can put them back to the default.
// Everyone on staff can read it; only the owner changes anything (the API checks it too).
import { computed, onMounted, ref } from 'vue';
import type { z } from 'zod';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { dayWords } from '../../lib/followUpWords';
import type { followUpScreenResponse } from '../../contract';
import { useSession } from '../../stores/session';

type Screen = z.output<typeof followUpScreenResponse>;
const session = useSession();
const canEdit = computed(() => session.isOwner);
const data = ref<Screen | null>(null);
const draft = ref<Record<string, number | string>>({});
const newLabel = ref('');
const newDays = ref<number | string>(3);
const problem = ref('');
const notice = ref('');
const busy = ref(false);

function show(s: Screen) {
  data.value = s;
  draft.value = Object.fromEntries(s.timings.map((t) => [t.key, t.days]));
}
onMounted(async () => {
  try {
    show(await adminApi.followUpTiming());
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  }
});

async function change(action: () => Promise<Screen>, ok: string) {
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
function save(t: Screen['timings'][number]) {
  const n = Number(draft.value[t.key]);
  if (!Number.isInteger(n) || n < 0 || n > 60) return void (problem.value = 'Days must be a whole number from 0 to 60.');
  return change(() => adminApi.setFollowUpDefault(t.key, n), `"${t.label}" now waits ${dayWords(n)}.`);
}
async function addTiming() {
  const n = Number(newDays.value);
  if (!newLabel.value.trim()) return void (problem.value = 'Give the timing a name, for example "Gentle nudge".');
  if (!Number.isInteger(n) || n < 0 || n > 60) return void (problem.value = 'Days must be a whole number from 0 to 60.');
  const label = newLabel.value.trim();
  await change(() => adminApi.addFollowUpTiming(label, n), `"${label}" was added. Choose it in a rule under Automations.`);
  if (!problem.value) newLabel.value = '';
}
const removeTiming = (t: Screen['timings'][number]) => {
  if (!window.confirm(`Delete the timing "${t.label}"?`)) return;
  return change(() => adminApi.deleteFollowUpTiming(t.key), `"${t.label}" was deleted.`);
};
function resetContact(o: Screen['overrides'][number]) {
  return change(async () => {
    await adminApi.resetContactFollowUp(o.organizationId, o.key);
    return adminApi.followUpTiming();
  }, `${o.contact} now uses the default for "${o.label}".`);
}
function resetAll() {
  if (!window.confirm('Put every contact back to the default timing? Their own numbers are removed and cannot be brought back.')) return;
  return change(() => adminApi.resetAllContactFollowUp(), 'Every contact now uses the default timing.');
}
</script>

<template>
  <div class="record">
    <p class="back"><router-link :to="{ name: 'admin-settings' }"><PortalIcon name="arrowLeft" />Back to settings</router-link></p>
    <h1>Follow-up timing</h1>
    <p class="record-sub">
      How many days each follow-up waits, for everyone. A contact can have their own number on their page, and theirs wins.
      The rules themselves are switched On or Off under <router-link :to="{ name: 'admin-automations' }">Automations</router-link>.
    </p>
    <p v-if="!canEdit && data" class="hint">You can read everything here. Only the owner can change it.</p>
    <div class="auto-flash">
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      <p v-if="notice" class="notice" role="status">{{ notice }}</p>
    </div>
    <p v-if="!data && !problem" role="status">Loading follow-up timing…</p>

    <template v-if="data">
      <section class="card" aria-labelledby="fut-defaults-h">
        <h2 id="fut-defaults-h">Default timing</h2>
        <p class="hint">Emails go out on weekdays between 9:00 and 17:00 Eastern, so a day count can land a little later. Changing a number also moves work that is already waiting.</p>
        <div class="table-wrap">
          <table class="stack-table fut-table">
            <thead><tr><th scope="col">Moment</th><th scope="col">What happens</th><th scope="col">Days</th><th scope="col">Rules</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              <tr v-for="t in data.timings" :key="t.key">
                <th scope="row" data-label="Moment">{{ t.label }}</th>
                <td data-label="What happens">{{ t.what }}</td>
                <td data-label="Days">
                  <template v-if="canEdit">
                    <label class="sr-only" :for="`fut-days-${t.key}`">Days for {{ t.label }}</label>
                    <BaseInput :id="`fut-days-${t.key}`" v-model.number="draft[t.key]" class="fut-days" type="number" min="0" max="60" inputmode="numeric" :disabled="busy" :aria-describedby="`fut-rec-${t.key}`" />
                  </template>
                  <span v-else>{{ dayWords(t.days) }}</span>
                  <p :id="`fut-rec-${t.key}`" class="hint fut-rec">We recommend {{ dayWords(t.factoryDays) }}.</p>
                </td>
                <td data-label="Rules">
                  <span v-if="t.rules.length === 0" class="hint">{{ t.key === 'quiet_lead' ? 'The quiet-leads list' : 'No rule' }}</span>
                  <ul v-else class="fut-rules">
                    <li v-for="r in t.rules" :key="r.id">{{ r.name }} <span class="tag" :class="r.enabled ? 'tag-done' : 'tag-later'">{{ r.enabled ? 'On' : 'Off' }}</span></li>
                  </ul>
                </td>
                <td data-label="Actions" class="fut-actions">
                  <template v-if="canEdit">
                    <BaseButton type="button" class="compact" :disabled="busy || Number(draft[t.key]) === t.days" @click="save(t)" icon="check">Save<span class="sr-only"> {{ t.label }}</span></BaseButton>
                    <BaseButton v-if="t.custom" type="button" variant="danger" class="compact" :disabled="busy || t.rules.length > 0" :title="t.rules.length > 0 ? 'A rule uses this timing. Change the rule first.' : 'Delete this timing'" @click="removeTiming(t)">Delete<span class="sr-only"> {{ t.label }}</span></BaseButton>
                  </template>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <form v-if="canEdit" class="fut-add" novalidate @submit.prevent="addTiming">
          <h3 id="fut-add-h">Add a timing</h3>
          <p class="hint">For a follow-up of your own, such as "Gentle nudge". Rules can choose it under Automations. The number you give it is the one we recommend.</p>
          <label for="fut-new-label">Name</label>
          <BaseInput id="fut-new-label" v-model="newLabel" maxlength="120" autocomplete="off" :disabled="busy" />
          <label for="fut-new-days">Days</label>
          <BaseInput id="fut-new-days" v-model.number="newDays" class="fut-days" type="number" min="0" max="60" inputmode="numeric" :disabled="busy" />
          <div class="row-actions"><BaseButton type="submit" :disabled="busy" icon="plus">Add timing</BaseButton></div>
        </form>
      </section>

      <section class="card" aria-labelledby="fut-own-h">
        <div class="page-head">
          <h2 id="fut-own-h">Contacts with their own timing</h2>
          <BaseButton v-if="canEdit && data.overrides.length" type="button" variant="secondary" :disabled="busy" @click="resetAll">Reset all to default</BaseButton>
        </div>
        <p v-if="data.overrides.length === 0">No contact has their own timing. Set one on a contact's page, in the Follow-up timing card.</p>
        <div v-else class="table-wrap">
          <table class="stack-table fut-table">
            <thead><tr><th scope="col">Contact</th><th scope="col">Moment</th><th scope="col">Their timing</th><th scope="col">Default</th><th scope="col"><span class="sr-only">Actions</span></th></tr></thead>
            <tbody>
              <tr v-for="o in data.overrides" :key="`${o.organizationId}-${o.key}`">
                <th scope="row" data-label="Contact"><router-link :to="{ name: 'admin-contact', params: { id: o.organizationId } }">{{ o.contact }}</router-link></th>
                <td data-label="Moment">{{ o.label }}</td>
                <td data-label="Their timing">{{ o.days === null ? 'No follow-up' : dayWords(o.days) }}</td>
                <td data-label="Default">{{ dayWords(o.defaultDays) }}</td>
                <td data-label="Actions" class="fut-actions">
                  <BaseButton v-if="canEdit" type="button" variant="secondary" class="compact" :disabled="busy" @click="resetContact(o)">Use default<span class="sr-only"> for {{ o.contact }}, {{ o.label }}</span></BaseButton>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
      </section>
    </template>
  </div>
</template>

<style scoped>
form.fut-add { margin-top: 1.25rem; padding-top: 1rem; border-top: 1px solid var(--row-line); max-width: 28rem; }
input.fut-days { width: 4rem; min-height: 40px; padding: .25rem .5rem; text-align: center; appearance: textfield; -moz-appearance: textfield; }
input.fut-days::-webkit-outer-spin-button, input.fut-days::-webkit-inner-spin-button { -webkit-appearance: none; margin: 0; }
.fut-rec { margin: .25rem 0 0; }
.fut-rules { list-style: none; margin: 0; padding: 0; display: grid; gap: .35rem; }
.fut-actions { display: flex; flex-wrap: wrap; gap: .5rem; }
.fut-table th[scope='row'] { font-weight: 700; }
</style>
