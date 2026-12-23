<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
// The decision panel for new senders (Email > Leads). Each card is someone who wrote to the business mailbox and is not
// a contact yet; the hub scored the mail with plain rules and shows why. Nothing is added until the owner presses Add.
import { computed, onMounted, ref, watch } from 'vue';
import PortalIcon from './PortalIcon.vue';
import type { MailLeadsResponse } from '../contract';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import { useTeamUnread } from '../stores/teamUnread';

type Item = MailLeadsResponse['items'][number];
const unread = useTeamUnread();
const view = ref<'pending' | 'decided'>('pending');
const items = ref<Item[]>([]);
const loaded = ref(false);
const problem = ref('');
const busy = ref('');
// The sender whose Add form is open, with the two names the lead will get.
const adding = ref<string | null>(null);
const org = ref('');
const person = ref('');
const added = ref<{ email: string; organizationId: string } | null>(null);

const STATUS: Record<Item['status'], string> = { pending: 'Waiting', lead: 'Added as a lead', not_lead: 'Not a lead', blocked: 'Blocked' };
/** A plain-words strength next to the name, so the owner does not read a score. */
const strength = (score: number) => (score >= 5 ? 'Strong match' : 'Possible');
const empty = computed(() => (view.value === 'pending' ? 'No one is waiting. New senders who might be leads will show up here.' : 'Nothing decided yet.'));

async function load() {
  problem.value = '';
  try {
    items.value = (await adminApi.mailLeads(view.value)).items;
  } catch (e) {
    items.value = [];
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'The list did not load. Please try again.';
  } finally {
    loaded.value = true;
  }
}
onMounted(load);
watch(view, () => {
  adding.value = null;
  void load();
});

function openAdd(i: Item) {
  adding.value = i.email;
  person.value = i.name || i.email.split('@')[0] || '';
  org.value = i.name || i.email.split('@')[1] || '';
}
async function decide(i: Item, action: 'add' | 'not_lead' | 'block' | 'reopen') {
  busy.value = i.email;
  problem.value = '';
  try {
    const r = await adminApi.mailLeadDecide({
      email: i.email,
      action,
      ...(action === 'add' ? { organizationName: org.value.trim(), contactName: person.value.trim() } : {}),
    });
    items.value = items.value.filter((x) => x.email !== i.email);
    adding.value = null;
    added.value = action === 'add' && r.organizationId ? { email: i.email, organizationId: r.organizationId } : null;
    void unread.refreshEmail();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
  } finally {
    busy.value = '';
  }
}
</script>

<template>
  <section class="pane leads" aria-label="Leads">
    <div class="head">
      <p class="hint">These senders are not in your contacts yet. Nothing is added until you press Add.</p>
      <div class="switch" role="group" aria-label="Show">
        <button type="button" :class="{ on: view === 'pending' }" :aria-pressed="view === 'pending'" @click="view = 'pending'">Waiting</button>
        <button type="button" :class="{ on: view === 'decided' }" :aria-pressed="view === 'decided'" @click="view = 'decided'">Decided</button>
      </div>
    </div>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="added" class="done" role="status">
      Added {{ added.email }} as a lead.
      <router-link :to="{ name: 'organization', params: { id: added.organizationId } }">Open the lead</router-link>
    </p>
    <ul v-if="items.length" class="cards">
      <li v-for="i in items" :key="i.email" class="card">
        <div class="who">
          <strong>{{ i.name || i.email }}</strong>
          <span v-if="i.name" class="addr">{{ i.email }}</span>
          <span v-if="view === 'pending'" class="strength" :class="{ strong: i.score >= 5 }">{{ strength(i.score) }}</span>
          <span v-if="view === 'decided'" class="state">{{ STATUS[i.status] }}<template v-if="i.auto"> (automatic)</template></span>
        </div>
        <p class="what"><span class="subject">{{ i.subject || '(no subject)' }}</span><span v-if="i.snippet" class="snippet"> &ndash; {{ i.snippet }}</span></p>
        <ul class="why" aria-label="Why it was flagged">
          <li v-for="r in i.reasons" :key="r" class="chip">{{ r }}</li>
        </ul>
        <form v-if="adding === i.email" class="add" @submit.prevent="decide(i, 'add')">
          <label>Organization <input v-model="org" maxlength="200" required /></label>
          <label>Contact <input v-model="person" maxlength="200" required /></label>
          <span class="acts">
            <button type="submit" class="act yes" :disabled="busy === i.email || !org.trim() || !person.trim()" aria-label="Save lead" title="Save lead"><PortalIcon name="check" /></button>
            <button type="button" class="act" aria-label="Cancel" title="Cancel" @click="adding = null"><PortalIcon name="close" /></button>
          </span>
        </form>
        <span v-else class="acts">
          <template v-if="view === 'pending'">
            <button type="button" class="act yes" :disabled="busy === i.email" aria-label="Add as lead" title="Add as lead" @click="openAdd(i)"><PortalIcon name="plus" /></button>
            <button type="button" class="act" :disabled="busy === i.email" aria-label="Not a lead" title="Not a lead" @click="decide(i, 'not_lead')"><PortalIcon name="close" /></button>
            <button type="button" class="act" :disabled="busy === i.email" aria-label="Block sender" title="Block sender" @click="decide(i, 'block')"><PortalIcon name="ban" /></button>
          </template>
          <button v-else-if="i.status !== 'lead'" type="button" class="act" :disabled="busy === i.email" aria-label="Reopen" title="Reopen" @click="decide(i, 'reopen')"><PortalIcon name="undo" /></button>
          <router-link v-else-if="i.organizationId" class="open" :to="{ name: 'organization', params: { id: i.organizationId } }">Open the lead</router-link>
        </span>
      </li>
    </ul>
    <p v-else-if="loaded && !problem" class="empty">{{ empty }}</p>
  </section>
</template>

<style scoped>
.head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: .5rem 1rem; padding: .25rem .5rem .5rem; }
.hint { margin: 0; opacity: .8; }
.switch { display: inline-flex; gap: 2px; }
.switch button { min-height: 0; margin: 0; padding: .35rem .8rem; border: 0; border-radius: 999px; background: transparent; color: inherit; font-weight: inherit; cursor: pointer; }
.switch button:hover:not(:disabled) { background: var(--hover-tint); color: inherit; }
.switch button.on, .switch button.on:hover:not(:disabled) { background: var(--sea-soft); font-weight: 600; }
.cards { list-style: none; margin: 0; padding: 0; display: grid; gap: .5rem; }
.card { display: grid; grid-template-columns: minmax(0, 1fr) auto; gap: .25rem 1rem; align-items: start; padding: .75rem; border: 1px solid var(--line); border-radius: var(--radius-card); }
.card .who { display: flex; flex-wrap: wrap; gap: .25rem .75rem; align-items: baseline; }
.addr, .state { opacity: .75; font-size: .9em; }
.strength { font-size: .85em; padding: .05rem .5rem; border-radius: 999px; border: 1px solid var(--line); }
.strength.strong { background: var(--sea-soft); border-color: transparent; font-weight: 600; }
.what { grid-column: 1; margin: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.snippet { opacity: .7; }
.why { grid-column: 1; list-style: none; margin: 0; padding: 0; display: flex; flex-wrap: wrap; gap: .35rem; }
.chip { font-size: .85em; padding: .1rem .6rem; border-radius: 999px; background: var(--sea-soft); }
.acts { grid-column: 2; grid-row: 1 / span 3; display: inline-flex; gap: .25rem; align-items: center; }
.card .act { min-height: 0; margin: 0; padding: .45rem; width: 2.5rem; height: 2.5rem; border: 0; border-radius: 999px; background: transparent; color: inherit; cursor: pointer; display: inline-flex; align-items: center; justify-content: center; }
.card .act:hover:not(:disabled) { background: var(--hover-tint); color: inherit; }
.card .act.yes { color: var(--navy); }
.act :deep(svg) { width: 1.2rem; height: 1.2rem; }
.add { grid-column: 1 / -1; display: flex; flex-wrap: wrap; gap: .5rem 1rem; align-items: end; }
.add label { display: grid; gap: .2rem; font-size: .9em; }
.add .acts { grid-column: auto; grid-row: auto; }
.open { white-space: nowrap; }
.done { margin: .25rem .5rem; }
.empty { margin: .75rem; opacity: .8; }
@media (max-width: 48rem) { .card { grid-template-columns: 1fr; } .acts { grid-column: 1; grid-row: auto; } }
</style>
