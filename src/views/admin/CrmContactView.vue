<script setup lang="ts">
import { useFormCheck } from '../../lib/formCheck';
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import DeleteClientPanel from '../../components/DeleteClientPanel.vue';
import { ACTIVITY_LABEL, adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CrmRecord, CrmStage } from '../../contract';
import { BOARD_GROUPS, CATEGORY_LABEL, ORIGIN_SHORT, STAGE_LABEL, categoryOf, followUp } from '../../lib/crm';
import { formatDate, formatDateTime, formatMoney } from '../../lib/format';
import { useSession } from '../../stores/session';
import TeamThread from '../../components/TeamThread.vue';
import MoveStage from '../../components/MoveStage.vue';
import ProposalValue from '../../components/ProposalValue.vue';
import ProposalSend from '../../components/ProposalSend.vue';
import FilesPanel from '../../components/FilesPanel.vue';
import { adminFiles } from '../../lib/filesApi';
import { site } from '../../config/site';
import ClientStageMirror from '../../components/ClientStageMirror.vue';
import '../../preview/preview.css';

/** Validate on submit: buttons stay enabled and say what is missing. */
const check = useFormCheck();
const props = defineProps<{ id: string }>();
const session = useSession();
const router = useRouter();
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
const setStage = (dealId: string, stage: CrmStage, lostReason?: string) => run(() => adminApi.crmMoveStage(dealId, stage, lostReason));
const category = computed(() => record.value ? categoryOf(record.value.organization.lifecycle, record.value.deals[0]?.stage ?? null) : 'lead');
const saveFollow = (dealId: string) => run(() => adminApi.crmSetFollowUp(dealId, followOn.value || null, nextStep.value));
/** Sales notes and portal events in one timeline, newest first. */
const timeline = computed(() => {
  const r = record.value;
  if (!r) return [];
  const sales = r.timeline.map((t) => ({ key: `t${t.id}`, title: t.title, body: t.body, at: t.createdAt, portal: false }));
  const portal = r.portalActivity.map((a, i) => ({
    key: `p${i}`,
    title: [ACTIVITY_LABEL[a.event] ?? a.event.replace(/_/g, ' '), a.stepTitle ?? a.who].filter(Boolean).join(': '),
    body: a.stepTitle && a.who ? `By ${a.who}` : null,
    at: a.at,
    portal: true,
  }));
  return [...sales, ...portal].sort((x, y) => y.at.localeCompare(x.at));
});
const PORTAL_STATUS: Record<string, string> = { draft: 'Draft, not invited yet', active: 'Active', paused: 'Paused' };
// People on the record: add, change, remove. Owner only.
const personForm = reactive({ id: '' as string, name: '', email: '', title: '', phone: '', open: false });
function editPerson(c?: CrmRecord['contacts'][number]) {
  Object.assign(personForm, { id: c?.id ?? '', name: c?.name ?? '', email: c?.email ?? '', title: c?.title ?? '', phone: c?.phone ?? '', open: true });
}
const savePerson = () =>
  run(async () => {
    const body = { name: personForm.name.trim(), email: personForm.email.trim(), title: personForm.title.trim(), phone: personForm.phone.trim() };
    if (personForm.id) await adminApi.crmUpdatePerson(props.id, personForm.id, body);
    else await adminApi.crmAddPerson(props.id, body);
    personForm.open = false;
  });
const removePerson = (cid: string) => run(() => adminApi.crmRemovePerson(props.id, cid));
const needsProject = computed(
  () => !!record.value && !record.value.organization.archivedAt && record.value.organization.lifecycle !== 'lead' && !!record.value.portal && !record.value.portal.projectName,
);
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
            <span class="tag" :class="`tag-${category.replace('_', '-')}`">{{ CATEGORY_LABEL[category] }}</span>
            <span v-if="record.organization.source"> · {{ record.organization.source }}</span>
            <span v-if="record.organization.origin"> · {{ ORIGIN_SHORT[record.organization.origin] }}</span>
          </p>
        </div>
      </div>
      <p v-if="record.organization.lifecycle === 'lead' && session.isOwner" class="row-actions">
        <router-link class="button-link" :to="{ name: 'admin-invite', params: { leadId: record.organization.id } }">Invite to portal</router-link>
      </p>
      <p v-if="!session.isOwner" class="readonly-band" role="note">
        <strong>Read-only access.</strong> You can see everything. Changes to records are made by the owner.
      </p>

      <section v-if="record.portal" class="card" aria-labelledby="portal-heading">
        <h2 id="portal-heading">Client portal</h2>
        <dl class="facts-list two-col">
          <div><dt>Portal</dt><dd>{{ record.organization.archivedAt ? 'Archived' : PORTAL_STATUS[record.portal.status] ?? record.portal.status }}</dd></div>
          <div><dt>Project</dt><dd>{{ record.portal.projectName ?? 'No open project' }}</dd></div>
        </dl>
        <ClientStageMirror :organization-id="record.organization.id" :steps-done="record.portal.stepsDone" :steps-total="record.portal.stepsTotal" />
        <h3>People with portal access</h3>
        <p v-if="!record.portal.people.length" class="hint">No one yet.</p>
        <ul v-else class="row-list">
          <li v-for="p in record.portal.people" :key="p.email">
            <span class="row-main">
              <strong>{{ p.name ?? p.email }}</strong>
              <span class="row-sub">{{ p.name ? p.email : '' }}</span>
            </span>
            <span class="row-sub">{{ p.lastSignInAt ? `Last signed in ${formatDateTime(p.lastSignInAt)}` : p.invitedAt ? 'Invited, not signed in yet' : 'Not invited yet' }}</span>
          </li>
        </ul>
        <p class="row-actions">
          <router-link class="button-link" :to="{ name: 'admin-client', params: { id: record.organization.id } }">{{ session.isOwner ? 'Manage steps on the client page' : 'Open the client page' }}</router-link>
          <router-link class="button-link secondary" :to="{ name: 'admin-preview-client', query: { client: record.organization.id } }">Preview as this client</router-link>
        </p>
      </section>

      <section v-for="d in record.deals" :key="d.id" class="card">
        <h2>Stage</h2>
        <ol class="stage-steps">
          <template v-for="g in BOARD_GROUPS" :key="g.category">
            <li v-for="s in g.stages" :key="s" :aria-current="s === d.stage ? 'step' : undefined">
              <span v-if="s === g.stages[0]" class="row-sub">{{ g.label }} ·</span> {{ STAGE_LABEL[s] }}
            </li>
          </template>
        </ol>
        <p v-if="d.stage === 'lost'" class="hint">This deal is marked Lost{{ d.lostReason ? `: ${d.lostReason}` : '' }}.</p>
        <MoveStage v-if="session.isOwner" :id="d.id" :stage="d.stage" :name="record.organization.name" :disabled="busy" show-label
          @move="(s, r) => setStage(d.id, s, r)" />
        <ProposalSend v-if="session.isOwner && (d.stage === 'in_conversation' || d.stage === 'proposal_sent')" :deal-id="d.id"
          :organization-name="record.organization.name" :contact-name="record.contacts[0]?.name ?? null"
          :contact-email="record.contacts[0]?.email ?? null" :proposal-sent-at="d.proposalSentAt" :value="d.valueEstimate" :url="d.proposalUrl" @changed="load" />
        <p v-else-if="d.stage === 'proposal_sent'" class="row-sub">{{ d.proposalSentAt ? `Proposal sent ${formatDate(d.proposalSentAt)}` : 'Proposal not sent yet' }}</p>
        <ProposalValue v-if="session.isOwner && d.stage !== 'lost'" :deal-id="d.id" :value="d.valueEstimate" :url="d.proposalUrl" @changed="load" />
        <p v-else-if="d.valueEstimate !== null" class="row-sub">Proposal value {{ formatMoney(d.valueEstimate) }}<template v-if="d.proposalUrl"> · <a :href="d.proposalUrl" target="_blank" rel="noopener">Open the proposal<span class="sr-only"> (opens in a new tab)</span></a></template></p>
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

      <p v-if="needsProject && session.isOwner" class="row-actions">
        <router-link class="button-link" :to="{ name: 'admin-start-project', params: { id: record.organization.id } }">Start a project</router-link>
      </p>

      <section class="card" aria-labelledby="people-heading">
        <h2 id="people-heading">{{ record.portal ? 'Sales contacts' : 'People' }}</h2>
        <p v-if="!record.contacts.length" class="hint">No one on this record yet.</p>
        <div class="two-col">
          <div v-for="c in record.contacts" :key="c.id">
            <h3>{{ c.name }}</h3>
            <p class="row-sub">{{ [c.title, c.isMain ? 'main contact' : ''].filter(Boolean).join(' · ') }}</p>
            <p v-if="c.email" class="row-sub">{{ c.email }}</p>
            <div v-if="session.isOwner" class="row-actions">
              <button type="button" class="link" @click="editPerson(c)">Edit<span class="sr-only"> {{ c.name }}</span></button>
              <button type="button" class="link" :disabled="busy" @click="removePerson(c.id)">Remove<span class="sr-only"> {{ c.name }}</span></button>
            </div>
          </div>
        </div>
        <button v-if="session.isOwner && !personForm.open" type="button" class="secondary" @click="editPerson()">Add a person</button>
        <form v-if="personForm.open" class="confirm" novalidate @submit.prevent="check.need('person', !!personForm.name.trim(), 'Type their name first.', 'pf-name') && savePerson()">
          <h3>{{ personForm.id ? 'Edit person' : 'Add a person' }}</h3>
          <div class="two-col">
            <div><label for="pf-name">Name</label><input id="pf-name" v-model="personForm.name" maxlength="120" /></div>
            <div><label for="pf-email">Email (optional)</label><input id="pf-email" v-model="personForm.email" type="email" autocomplete="off" /></div>
            <div><label for="pf-title">Role (optional)</label><input id="pf-title" v-model="personForm.title" maxlength="200" /></div>
            <div><label for="pf-phone">Phone (optional)</label><input id="pf-phone" v-model="personForm.phone" maxlength="60" /></div>
          </div>
          <div class="row-actions">
            <button type="submit" :disabled="busy">Save person</button>
            <button type="button" class="secondary" @click="(personForm.open = false), check.clear('person')">Cancel</button>
          </div>
          <p v-if="check.missingFor('person')" class="problem" role="alert">{{ check.missingFor('person') }}</p>
        </form>
        <p v-if="record.organization.lifecycle === 'lead'" class="hint">These people have no portal access until they are invited as a client.</p>
      </section>

      <section v-if="record.organization.lifecycle === 'lead'" class="card" aria-labelledby="contact-files">
        <h2 id="contact-files">Proposal</h2>
        <p class="hint">Add the proposal here. It stays with this contact. When they become a client and you create their project, it moves onto that project and shows in their portal.</p>
        <FilesPanel :files="adminFiles(record.organization.id)" :mode="session.isOwner ? 'owner' : 'assistant'" :owner-name="site.ownerFirstName" proposal-only />
      </section>
      <section v-else class="card" aria-labelledby="contact-files">
        <h2 id="contact-files">Files</h2>
        <p>Files belong to the client's project. <router-link :to="{ name: 'admin-client', params: { id: record.organization.id } }">Open the client page to see and add files</router-link>.</p>
      </section>

      <section class="card" aria-labelledby="team-comments">
        <h2 id="team-comments">Team comments</h2>
        <p class="hint">Only you and your assistant see these. They are not on the client's timeline.</p>
        <TeamThread :organization-id="record.organization.id" label="Team comments on this contact" />
      </section>

      <section class="card">
        <h2>Timeline</h2>
        <p v-if="!timeline.length" class="hint">Nothing yet.</p>
        <ul class="tl">
          <li v-for="t in timeline" :key="t.key">
            <strong>{{ t.title }}</strong>
            <div class="row-sub">{{ formatDateTime(t.at) }}<template v-if="t.portal"> · Portal</template></div>
            <p v-if="t.body" style="margin:.25rem 0 0">{{ t.body }}</p>
          </li>
        </ul>
        <form v-if="session.isOwner" @submit.prevent="check.need('note', !!note.trim(), 'Write the note first.', 'note') && addNote()">
          <label for="note">Add a note</label>
          <textarea id="note" v-model="note" rows="2" maxlength="4000"></textarea>
          <button type="submit" :disabled="busy">Save note</button>
          <p v-if="check.missingFor('note')" class="problem" role="alert">{{ check.missingFor('note') }}</p>
        </form>
      </section>

      <section v-if="session.isOwner" class="card" aria-labelledby="remove-heading">
        <h2 id="remove-heading">Remove this contact</h2>
        <p class="hint">Deleting removes the record and everything attached to it. Clients can be archived instead from the client page.</p>
        <DeleteClientPanel :organization-id="record.organization.id" :name="record.organization.name" @deleted="router.push({ name: 'admin-contacts' })" />
      </section>
    </template>
  </div>
</template>
