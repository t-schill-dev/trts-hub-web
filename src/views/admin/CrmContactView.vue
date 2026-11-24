<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CrmRecord, CrmStage } from '../../contract';
import { BOARD_STAGES, LIFECYCLE_LABEL, OTHER_STAGES, STAGE_LABEL, followUp } from '../../lib/crm';
import { formatDateTime } from '../../lib/format';
import { useSession } from '../../stores/session';
import TeamThread from '../../components/TeamThread.vue';
import '../../preview/preview.css';

const props = defineProps<{ id: string }>();
const session = useSession();
const record = ref<CrmRecord | null>(null);
const problem = ref('');
const note = ref('');
const followOn = ref('');
const nextStep = ref('');
const busy = ref(false);

async function load() {
  try {
    record.value = await adminApi.crmRecord(props.id);
    const d = record.value.deals[0];
    followOn.value = d?.followUpOn ?? '';
    nextStep.value = d?.nextStep ?? '';
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load this record. Please reload.';
  }
}
onMounted(load);

async function run(fn: () => Promise<unknown>) {
  busy.value = true;
  problem.value = '';
  try {
    await fn();
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not save that. Please try again.';
  } finally {
    busy.value = false;
  }
}
const setStage = (dealId: string, stage: CrmStage) => run(() => adminApi.crmMoveStage(dealId, stage));
const saveFollow = (dealId: string) => run(() => adminApi.crmSetFollowUp(dealId, followOn.value || null, nextStep.value));
const addNote = () => run(async () => { await adminApi.crmAddNote(props.id, note.value); note.value = ''; });
</script>

<template>
  <div class="record">
    <p class="back"><router-link :to="{ name: 'admin-contacts' }">Back to contacts</router-link></p>
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="!record && !problem" role="status">Loading…</p>
    <template v-if="record">
      <div class="page-head">
        <div>
          <h1>{{ record.organization.name }}</h1>
          <p class="record-sub">
            <span class="tag" :class="`tag-${record.organization.lifecycle.replace('_', '-')}`">{{ LIFECYCLE_LABEL[record.organization.lifecycle] }}</span>
            <span v-if="record.organization.source"> · {{ record.organization.source }}</span>
          </p>
        </div>
      </div>
      <p v-if="record.organization.lifecycle === 'lead' && session.isOwner" class="row-actions">
        <router-link class="button-link" :to="{ name: 'admin-invite', params: { leadId: record.organization.id } }">Invite to portal</router-link>
      </p>
      <p v-else-if="record.organization.lifecycle !== 'lead'">
        <router-link :to="{ name: 'admin-client', params: { id: record.organization.id } }">Open the client page</router-link>
      </p>
      <p v-if="!session.isOwner" class="readonly-band" role="note">
        <strong>Read-only access.</strong> You can see everything. Changes to records are made by the owner.
      </p>

      <section v-for="d in record.deals" :key="d.id" class="card">
        <h2>Stage</h2>
        <ol class="stage-steps">
          <li v-for="s in [...BOARD_STAGES, ...OTHER_STAGES]" :key="s" :aria-current="s === d.stage ? 'step' : undefined">{{ STAGE_LABEL[s] }}</li>
        </ol>
        <p v-if="d.stage === 'lost'" class="hint">This deal is marked Lost.</p>
        <template v-if="session.isOwner">
          <label for="stage">Move to</label>
          <select id="stage" :value="d.stage" :disabled="busy" @change="setStage(d.id, ($event.target as HTMLSelectElement).value as CrmStage)">
            <option v-for="s in [...BOARD_STAGES, ...OTHER_STAGES, 'lost' as CrmStage]" :key="s" :value="s">{{ STAGE_LABEL[s] }}</option>
          </select>
        </template>
        <dl class="facts-list two-col" style="margin-top:1rem">
          <div><dt>Need</dt><dd>{{ d.need ?? 'Not noted' }}</dd></div>
          <div><dt>Follow up</dt><dd>{{ followUp(d.followUpOn).text }}</dd></div>
          <div><dt>Next step</dt><dd>{{ d.nextStep ?? 'Not set' }}</dd></div>
        </dl>
        <form v-if="session.isOwner" class="two-col" @submit.prevent="saveFollow(d.id)">
          <div><label for="fo">Follow up on</label><input id="fo" v-model="followOn" type="date" /></div>
          <div><label for="ns">Next step</label><input id="ns" v-model="nextStep" maxlength="300" /></div>
          <div><button type="submit" class="secondary" :disabled="busy">Save follow-up</button></div>
        </form>
      </section>

      <section class="card">
        <h2>People</h2>
        <div class="two-col">
          <div v-for="c in record.contacts" :key="c.id">
            <h3>{{ c.name }}</h3>
            <p class="row-sub">{{ [c.title, c.isMain ? 'main contact' : ''].filter(Boolean).join(' · ') }}</p>
            <p v-if="c.email" class="row-sub">{{ c.email }}</p>
          </div>
        </div>
        <p v-if="record.organization.lifecycle === 'lead'" class="hint">These people have no portal access until they are invited as a client.</p>
      </section>

      <section class="card" aria-labelledby="team-comments">
        <h2 id="team-comments">Team comments</h2>
        <p class="hint">Only you and your assistant see these. They are not on the client's timeline.</p>
        <TeamThread :organization-id="record.organization.id" label="Team comments on this contact" />
      </section>

      <section class="card">
        <h2>Timeline</h2>
        <ul class="tl">
          <li v-for="t in record.timeline" :key="t.id">
            <strong>{{ t.title }}</strong>
            <div class="row-sub">{{ formatDateTime(t.createdAt) }}</div>
            <p v-if="t.body" style="margin:.25rem 0 0">{{ t.body }}</p>
          </li>
        </ul>
        <form v-if="session.isOwner" @submit.prevent="addNote">
          <label for="note">Add a note</label>
          <textarea id="note" v-model="note" rows="2" maxlength="4000"></textarea>
          <button type="submit" :disabled="busy || !note.trim()">Save note</button>
        </form>
      </section>
    </template>
  </div>
</template>
