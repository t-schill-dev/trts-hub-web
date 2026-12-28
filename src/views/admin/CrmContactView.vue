<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
import PortalIcon from '../../components/PortalIcon.vue';
import BaseInput from '../../ui/BaseInput.vue';
import BaseSelect from '../../ui/BaseSelect.vue';
import BaseTextarea from '../../ui/BaseTextarea.vue';
import BaseButton from '../../ui/BaseButton.vue';
import { useFormCheck } from '../../lib/formCheck';
import { computed, inject, onMounted, reactive, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import SectionBar from '../../components/SectionBar.vue';
import DeleteClientPanel from '../../components/DeleteClientPanel.vue';
import { ACTIVITY_LABEL, adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { CrmRecord, CrmStage } from '../../contract';
import { ORIGIN_LABEL, stageTitle } from '../../lib/crm';
import type { Origin } from '../../contract';
import { formatDate, formatDateTime, formatMoney } from '../../lib/format';
import { useSession } from '../../stores/session';
import TeamThread from '../../components/TeamThread.vue';
import StageButtons from '../../components/StageButtons.vue';
import ProposalValue from '../../components/ProposalValue.vue';
import ContactFollowUp from '../../components/ContactFollowUp.vue';
import DoNotContact from '../../components/DoNotContact.vue';
import ProposalSend from '../../components/ProposalSend.vue';
import FilesPanel from '../../components/FilesPanel.vue';
import { adminFiles } from '../../lib/filesApi';
import { site } from '../../config/site';
import '../../preview/preview.css';

/** Validate on submit: buttons stay enabled and say what is missing. */
const check = useFormCheck();
/**
 * Portal people who are not also sales contacts (matched by email). A client
 * added through the portal often has no sales contact, so without these the
 * Sales tab would say "No one on this record yet".
 */
/** A portal exists once the record has one or the lead was invited. */
const hasPortal = computed(() => !!record.value?.portal || (!!record.value && record.value.organization.lifecycle !== 'lead'));
const portalOnly = computed(() => {
  const r = record.value;
  if (!r?.portal) return [];
  const known = new Set(r.contacts.map((c) => (c.email ?? '').toLowerCase()).filter(Boolean));
  return r.portal.people.filter((p) => !known.has(p.email.toLowerCase()));
});
/** One line on portal access for a person, matched by email: what the Project tab shows. */
function portalStatus(email: string | null): string {
  const r = record.value;
  if (!r?.portal) return r?.organization.lifecycle === 'lead' ? 'Not invited (lead)' : 'No access';
  const p = email ? r.portal.people.find((x) => x.email.toLowerCase() === email.toLowerCase()) : undefined;
  if (!p) return 'No access';
  if (p.lastSignInAt) return `Signed in ${formatDateTime(p.lastSignInAt)}`;
  return p.invitedAt ? 'Invited, not signed in yet' : 'Not invited yet';
}
const props = defineProps<{ id: string }>();
const session = useSession();
const router = useRouter();
const route = useRoute();
// The record's sections as a bar on top (DESIGN.md, "Section bar"), each with its own address (?tab=).
const showFiles = computed(() => !!record.value && (record.value.organization.lifecycle === 'lead' || !record.value.portal));
const TAB_DEFS = computed(() => [
  { key: 'overview', label: 'Overview', show: true },
  { key: 'proposal', label: record.value?.organization.lifecycle === 'lead' ? 'Proposal' : 'Files', show: showFiles.value },
  { key: 'notes', label: 'Comments and timeline', show: true },
].filter((t) => t.show));
const tab = computed(() => {
  const asked = String(route?.query?.tab ?? 'overview');
  return TAB_DEFS.value.find((t) => t.key === asked)?.key ?? 'overview';
});
const tabItems = computed(() => TAB_DEFS.value.map((t) => ({ key: t.key, label: t.label, to: { name: 'organization', params: { id: props.id }, query: t.key === 'overview' ? {} : { tab: t.key } } })));
const record = ref<CrmRecord | null>(null);
const problem = ref('');
const note = ref('');
const bookingCopied = ref(false);
const bookingLink = `${site.discoveryCallUrl}?source=email`;
async function copyBookingLink() {
  try {
    await navigator.clipboard.writeText(bookingLink);
    bookingCopied.value = true;
  } catch {
    problem.value = 'Could not copy. The booking link is ' + bookingLink;
  }
}
const followOn = ref('');
const nextStep = ref('');
const busy = ref(false);

async function load() {
  try {
    record.value = await adminApi.crmRecord(props.id);
    const d = record.value.deals[0];
    followOn.value = d?.followUpOn ?? '';
    nextStep.value = d?.nextStep ?? '';
    if (!detailsDirty.value) fillDetails();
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
    // Keep the shared record header (name, stage, source) in step.
    void refreshRecord?.();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.weCouldNotSaveThat;
  } finally {
    busy.value = false;
  }
}
const refreshRecord = inject<(() => Promise<void>) | null>('refreshRecord', null);
/** Edit details: name, source and origin (owner only). */
const details = reactive({ open: false, name: '', source: '', origin: '' as Origin | '' });
/** The details form is always open for the owner; typed changes are kept until saved. */
const detailsDirty = ref(false);
function fillDetails() {
  const o = record.value!.organization;
  Object.assign(details, { open: true, name: o.name, source: o.source ?? '', origin: o.origin ?? '' });
}
const saveDetails = () =>
  run(async () => {
    await adminApi.crmUpdateOrganization(props.id, { name: details.name.trim(), source: details.source.trim(), origin: details.origin || null });
    detailsDirty.value = false;
  });
const isRfp = computed(() => !!record.value?.organization.tags.some((t) => t.trim().toLowerCase() === 'rfp'));
const isClosedDeal = (stage: string) => stage === 'lost' || stage === 'rfp_expired';
/** A closed deal moves under "Earlier deals" while the contact has an open one, so each contact shows one Stage box. */
const hasOpenDeal = computed(() => !!record.value?.deals.some((d) => !isClosedDeal(d.stage)));
const stageDeals = computed(() => (record.value?.deals ?? []).filter((d) => !hasOpenDeal.value || !isClosedDeal(d.stage)));
const earlierDeals = computed(() => (record.value?.deals ?? []).filter((d) => hasOpenDeal.value && isClosedDeal(d.stage)));
const toggleRfp = () => run(() => adminApi.crmSetRfp(props.id, !isRfp.value));
const setStage = (dealId: string, stage: CrmStage, lostReason?: string) => run(() => adminApi.crmMoveStage(dealId, stage, lostReason));
const saveFollow = (dealId: string) => run(() => adminApi.crmSetFollowUp(dealId, followOn.value || null, nextStep.value));
/** Sales notes and portal events in one timeline, newest first. */
const timeline = computed(() => {
  const r = record.value;
  if (!r) return [];
  const sales = r.timeline.map((t) => ({ key: `t${t.id}`, title: stageTitle(t.title), body: t.body, at: t.createdAt, portal: false }));
  const portal = r.portalActivity.map((a, i) => ({
    key: `p${i}`,
    title: [ACTIVITY_LABEL[a.event] ?? a.event.replace(/_/g, ' '), a.stepTitle ?? a.who].filter(Boolean).join(': '),
    body: a.stepTitle && a.who ? `By ${a.who}` : null,
    at: a.at,
    portal: true,
  }));
  return [...sales, ...portal].sort((x, y) => y.at.localeCompare(x.at));
});
// People on the record: add, change, remove. Owner only.
const personForm = reactive({ id: '' as string, name: '', email: '', title: '', phone: '', isMain: false, open: false });
/** The person being edited can sign in to the portal: their email is their sign-in, so it is locked here. */
const signsIn = computed(() => {
  const e = (personForm.id && personForm.email.trim().toLowerCase()) || '';
  return !!e && !!record.value?.portal?.people.some((x) => x.email.toLowerCase() === e);
});
function editPerson(c?: CrmRecord['contacts'][number]) {
  Object.assign(personForm, { id: c?.id ?? '', name: c?.name ?? '', email: c?.email ?? '', title: c?.title ?? '', phone: c?.phone ?? '', isMain: c?.isMain ?? false, open: true });
}
const savePerson = () =>
  run(async () => {
    const body = { name: personForm.name.trim(), email: personForm.email.trim(), title: personForm.title.trim(), phone: personForm.phone.trim(), isMain: personForm.isMain };
    if (personForm.id) await adminApi.crmUpdatePerson(props.id, personForm.id, body);
    else await adminApi.crmAddPerson(props.id, body);
    personForm.open = false;
  });
const removePerson = (cid: string) => run(() => adminApi.crmRemovePerson(props.id, cid));
const addNote = () => run(async () => { await adminApi.crmAddNote(props.id, note.value); note.value = ''; });
</script>

<template>
  <div class="record">
    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-if="!record && !problem" role="status">Loading…</p>
    <template v-if="record">
      <SectionBar :items="tabItems" :current="tab" label="Parts of the sales record" />
      <template v-if="tab === 'overview'">
      <p v-if="record.organization.lifecycle === 'lead' && !hasPortal && session.isOwner && ['won', 'nurture'].includes(record.deals[0]?.stage ?? '')" class="row-actions">
        <router-link class="button-link" :class="{ secondary: record.deals[0]?.stage !== 'won' }" :to="{ name: 'organization-invite', params: { leadId: record.organization.id } }" title="Invite to portal: set up this client's portal and email them an invitation"><PortalIcon name="send" />Invite</router-link>
      </p>
      <p class="row-actions">
        <BaseButton type="button" variant="secondary" icon="copy" @click="copyBookingLink">Copy booking link</BaseButton>
        <span v-if="bookingCopied" role="status">Copied. Paste it into your email.</span>
      </p>
      <p v-if="isRfp && !session.isOwner" class="row-actions rfp-row"><span class="tag tag-waiting">RFP</span></p>
      <form v-if="session.isOwner" class="details-edit confirm" novalidate @input="detailsDirty = true"
        @submit.prevent="check.need('details', !!details.name.trim(), 'Type the organization name.', 'd-name') && saveDetails()">
        <div class="two-col">
          <div>
            <label for="d-name">Organization name</label><BaseInput id="d-name" v-model="details.name" maxlength="200" />
            <label class="radio rfp-check"><input type="checkbox" :checked="isRfp" :disabled="busy" @change="toggleRfp" /> RFP <span class="hint">(own stages: applied, expired, won, lost)</span></label>
          </div>
          <div><label for="d-source">Source (optional)</label><BaseInput id="d-source" v-model="details.source" maxlength="60" placeholder="For example Cal.com, referral, event" /></div>
          <div>
            <label for="d-origin">Who reached out first</label>
            <BaseSelect id="d-origin" v-model="details.origin">
              <option value="">{{ ORIGIN_LABEL.unknown }}</option>
              <option value="inbound">{{ ORIGIN_LABEL.inbound }}</option>
              <option value="outbound">{{ ORIGIN_LABEL.outbound }}</option>
            </BaseSelect>
          </div>
        </div>
        <p class="hint">To change the category, move the stage below. Lead, client and past client change through Invite to portal, Archive and Restore.</p>
        <div class="row-actions"><BaseButton type="submit" :disabled="busy || !detailsDirty" icon="check">Save details</BaseButton></div>
        <p v-if="check.missingFor('details')" class="problem" role="alert">{{ check.missingFor('details') }}</p>
      </form>
      <p v-if="!session.isOwner" class="readonly-band" role="note">
        <strong>Read-only access.</strong> You can see everything. Changes to records are made by the owner.
      </p>

      <section class="card" aria-labelledby="people-heading">
        <h2 id="people-heading">People</h2>
        <p v-if="!record.contacts.length && !portalOnly.length" class="hint">No one on this record yet.</p>
        <div v-if="record.contacts.length || portalOnly.length" class="table-wrap">
          <table class="stack-table people-table" aria-labelledby="people-heading">
            <thead>
              <tr>
                <th scope="col">Person</th>
                <th scope="col">Role</th>
                <th scope="col">Phone</th>
                <th scope="col">Portal</th>
                <th scope="col"><span class="sr-only">Actions</span></th>
              </tr>
            </thead>
            <tbody>
              <tr v-for="c in record.contacts" :key="c.id">
                <td class="person-cell">
                  {{ c.name }}<template v-if="c.email"><br /><span class="hint">{{ c.email }}</span></template>
                  <template v-if="c.isMain"><br /><strong>Main contact</strong></template>
                </td>
                <td data-label="Role" :class="{ blank: !c.title }">{{ c.title ?? '' }}</td>
                <td data-label="Phone" :class="{ blank: !c.phone }">{{ c.phone ?? '' }}</td>
                <td data-label="Portal">{{ portalStatus(c.email) }}</td>
                <td class="actions-cell">
                  <div v-if="session.isOwner" class="row-actions">
                    <BaseButton type="button" variant="secondary" class="compact" :disabled="busy" @click="editPerson(c)" icon="pencil" icon-only title="Edit">Edit<span class="sr-only"> {{ c.name }}</span></BaseButton>
                    <BaseButton type="button" variant="danger" class="compact" :disabled="busy" @click="removePerson(c.id)" icon="trash" icon-only title="Remove">Remove<span class="sr-only"> {{ c.name }}</span></BaseButton>
                  </div>
                </td>
              </tr>
              <!-- People who can sign in to the portal but are not sales contacts. Managed on the Project tab. -->
              <tr v-for="p in portalOnly" :key="p.email">
                <td class="person-cell">
                  {{ p.name ?? p.email }}<template v-if="p.name"><br /><span class="hint">{{ p.email }}</span></template>
                </td>
                <td data-label="Role" class="blank"></td>
                <td data-label="Phone" class="blank"></td>
                <td data-label="Portal">{{ portalStatus(p.email) }}</td>
                <td class="actions-cell">
                  <router-link :to="{ name: 'organization-project', params: { id: record.organization.id } }">Edit on the Project tab<span class="sr-only">: {{ p.name ?? p.email }}</span></router-link>
                </td>
              </tr>
            </tbody>
          </table>
        </div>
        <p v-if="portalOnly.length" class="hint">
          People with portal access only are managed on the
          <router-link :to="{ name: 'organization-project', params: { id: record.organization.id } }">Project tab</router-link>.
        </p>
        <BaseButton v-if="session.isOwner && !personForm.open" type="button" variant="secondary" @click="editPerson()" icon="plus">Add person</BaseButton>
        <BaseButton v-else-if="!session.isOwner" type="button" variant="secondary" icon="plus" disabled title="Only the owner can add a person">Add person (owner only)</BaseButton>
        <form v-if="personForm.open" id="person-form" class="confirm" novalidate @submit.prevent="check.need('person', !!personForm.name.trim(), PROBLEMS.typeTheirNameFirst, 'pf-name') && check.need('person', !!personForm.email.trim(), 'Type their email. It links them to the client portal.', 'pf-email') && savePerson()">
          <h3>{{ personForm.id ? 'Edit person' : 'Add a person' }}</h3>
          <div class="two-col">
            <div><label for="pf-name">Name</label><BaseInput id="pf-name" v-model="personForm.name" maxlength="120" /></div>
            <div>
              <label for="pf-email">Email</label>
              <BaseInput id="pf-email" v-model="personForm.email" type="email" autocomplete="off" :readonly="signsIn" :aria-describedby="signsIn ? 'pf-email-hint' : undefined" />
              <span v-if="signsIn" id="pf-email-hint" class="hint">They sign in with this email. To use a new one, remove their access on the Project tab and add them again.</span>
            </div>
            <div><label for="pf-title">Role (optional)</label><BaseInput id="pf-title" v-model="personForm.title" maxlength="200" /></div>
            <div><label for="pf-phone">Phone (optional)</label><BaseInput id="pf-phone" v-model="personForm.phone" maxlength="60" /></div>
          </div>
          <label class="radio"><input v-model="personForm.isMain" type="checkbox" /> Main contact</label>
          <p class="hint">Only one person is the main contact. Ticking it here moves it from whoever has it now.</p>
          <div class="row-actions">
            <BaseButton type="submit" :disabled="busy" icon="check">Save person</BaseButton>
            <BaseButton type="button" variant="secondary" @click="(personForm.open = false), check.clear('person')" icon="close">Cancel</BaseButton>
          </div>
          <p v-if="check.missingFor('person')" class="problem" role="alert">{{ check.missingFor('person') }}</p>
        </form>
        <p v-if="record.organization.lifecycle === 'lead'" class="hint">These people have no portal access until they are invited as a client.</p>
      </section>

      <p v-if="record.portal" class="tab-pointer">
        Who can sign in, the onboarding steps and the client's files are on the
        <router-link :to="{ name: 'organization-project', params: { id: record.organization.id } }">Project tab</router-link>.
      </p>

      <section v-for="d in stageDeals" :key="d.id" class="card">
        <h2>Stage</h2>
        <p v-if="session.isOwner" class="hint">Click a stage to move this deal there. The category follows the stage.</p>
        <StageButtons :id="d.id" :stage="d.stage" :name="record.organization.name" :disabled="busy" :read-only="!session.isOwner" :is-rfp="isRfp"
          @move="(s, r) => setStage(d.id, s, r)" />
        <p v-if="d.stage === 'lost'" class="hint">This deal is marked Lost{{ d.lostReason ? `: ${d.lostReason}` : '' }}.</p>
        <ProposalSend v-if="session.isOwner && (d.stage === 'in_conversation' || d.stage === 'proposal_sent')" :deal-id="d.id"
          :organization-name="record.organization.name" :contact-name="record.contacts[0]?.name ?? null"
          :contact-email="record.contacts[0]?.email ?? null" :proposal-sent-at="d.proposalSentAt" :value="d.valueEstimate" :url="d.proposalUrl" @changed="load" />
        <p v-else-if="d.stage === 'proposal_sent'" class="row-sub">{{ d.proposalSentAt ? `Proposal sent ${formatDate(d.proposalSentAt)}` : 'Proposal not sent yet' }}</p>
        <ProposalValue v-if="session.isOwner && d.stage !== 'lost'" :deal-id="d.id" :value="d.valueEstimate" :url="d.proposalUrl" @changed="load" />
        <p v-else-if="d.valueEstimate !== null" class="row-sub">Proposal value {{ formatMoney(d.valueEstimate) }}</p>
        <form v-if="session.isOwner" class="two-col" @submit.prevent="saveFollow(d.id)">
          <div><label for="fo">Follow up on</label><BaseInput id="fo" v-model="followOn" type="date" /></div>
          <div><label for="ns">Next step</label><BaseInput id="ns" v-model="nextStep" maxlength="300" /></div>
          <div><BaseButton type="submit" variant="secondary" :disabled="busy" icon="check">Save follow-up</BaseButton></div>
        </form>
      </section>

      <details v-if="earlierDeals.length" class="card fold">
        <summary><h2>Earlier deals ({{ earlierDeals.length }})</h2></summary>
        <div v-for="d in earlierDeals" :key="d.id">
          <p class="hint">{{ d.title }}: {{ d.stage === 'lost' ? `Lost${d.lostReason ? `, ${d.lostReason}` : ''}` : 'RFP expired' }}</p>
          <StageButtons :id="d.id" :stage="d.stage" :name="record.organization.name" :disabled="busy" :read-only="!session.isOwner" :is-rfp="isRfp" @move="(s, r) => setStage(d.id, s, r)" />
        </div>
      </details>

      <details v-if="session.isOwner" open class="card fold">
        <summary><h2 id="remove-heading">Danger zone</h2></summary>
        <p class="hint">Deleting removes the record and everything attached to it. Clients can be archived instead on the Project tab.</p>
        <DeleteClientPanel :organization-id="record.organization.id" :name="record.organization.name" @deleted="router.push({ name: 'organizations' })" />
      </details>

      </template>
      <template v-if="tab === 'proposal'">
      <details v-if="record.organization.lifecycle === 'lead'" class="card fold">
        <summary><h2 id="contact-files">Proposal</h2></summary>
        <p class="hint">Add the proposal here. It stays with this contact. When they become a client and you create their project, it moves onto that project and shows in their portal.</p>
        <FilesPanel :files="adminFiles(record.organization.id)" :mode="session.isOwner ? 'owner' : 'assistant'" :owner-name="site.ownerFirstName" proposal-only />
      </details>
      <section v-else-if="!record.portal" class="card" aria-labelledby="contact-files">
        <h2 id="contact-files">Files</h2>
        <p>Files belong to the client's project, on the <router-link :to="{ name: 'organization-project', params: { id: record.organization.id } }">Project tab</router-link>.</p>
      </section>

      <ContactFollowUp :organization-id="id" />
      <DoNotContact :organization-id="id" />

      </template>
      <template v-if="tab === 'notes'">
      <section class="card" aria-labelledby="team-comments">
        <h2 id="team-comments">Team comments</h2>
        <p class="hint">Only you and your assistant see these. They are not on the client's timeline.</p>
        <TeamThread :organization-id="record.organization.id" label="Team comments on this contact" />
      </section>

      <section class="card" aria-labelledby="timeline-heading">
        <h2 id="timeline-heading">Sales notes and timeline</h2>
        <p class="hint">Only staff see these.<template v-if="record.portal"> Client portal events are marked "Portal". Private notes about the project are on the Project tab.</template></p>
        <p v-if="!timeline.length" class="hint">Nothing yet.</p>
        <ul class="tl">
          <li v-for="t in timeline" :key="t.key">
            <strong>{{ t.title }}</strong>
            <div class="row-sub">{{ formatDateTime(t.at) }}<template v-if="t.portal"> · Portal</template></div>
            <p v-if="t.body" style="margin:.25rem 0 0">{{ t.body }}</p>
          </li>
        </ul>
        <form v-if="session.isOwner" @submit.prevent="check.need('note', !!note.trim(), 'Write the note first.', 'note') && addNote()">
          <label for="note">Add a sales note</label>
          <BaseTextarea id="note" v-model="note" rows="2" maxlength="4000"></BaseTextarea>
          <BaseButton type="submit" :disabled="busy" icon="check">Save note</BaseButton>
          <p v-if="check.missingFor('note')" class="problem" role="alert">{{ check.missingFor('note') }}</p>
        </form>
      </section>

      </template>
    </template>
  </div>
</template>
