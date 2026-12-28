<script setup lang="ts">
// Portal invitation, at the top of every organization record (both tabs), so it never gets lost further down.
// A lead: "Invite to portal" opens the wizard. A client: one line per person on whether the invitation went out
// and whether they accepted it (accepted = signed in at least once), with Send invitations for anyone not invited
// and Send again for anyone who has not signed in. The result of a send shows right here.
import { computed, ref, watch } from 'vue';
import BaseButton from '../ui/BaseButton.vue';
import PortalIcon from './PortalIcon.vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import type { CrmRecord, Person } from '../contract';
import { formatDateTime } from '../lib/format';

const props = defineProps<{ record: CrmRecord; canEdit: boolean }>();
const emit = defineEmits<{ changed: [] }>();

const org = computed(() => props.record.organization);
const archived = computed(() => !!org.value.archivedAt);
/** A lead with no portal yet: the wizard sets one up and sends the invitations. */
const isLead = computed(() => org.value.lifecycle === 'lead' && !props.record.portal);
const hasPortal = computed(() => !!props.record.portal && !archived.value);

const people = ref<Person[] | null>(null);
const loadProblem = ref('');
const busy = ref(false);
const result = ref<{ ok: boolean; text: string } | null>(null);

async function load() {
  if (!hasPortal.value) { people.value = null; return; }
  try {
    people.value = (await adminApi.getClient(org.value.id)).people.filter((p) => p.active);
    loadProblem.value = '';
  } catch {
    loadProblem.value = 'The invitation status could not be loaded. Reload the page to try again.';
  }
}
// The record reloads after any change on either tab, so the status follows it.
watch(() => props.record, load, { immediate: true });

type InviteState = 'not_invited' | 'pending' | 'accepted';
const stateOf = (p: Person): InviteState => (p.lastSignInAt ? 'accepted' : p.invitedAt ? 'pending' : 'not_invited');
const notInvited = computed(() => (people.value ?? []).filter((p) => stateOf(p) === 'not_invited'));
const accepted = computed(() => (people.value ?? []).filter((p) => stateOf(p) === 'accepted'));
const summary = computed(() => {
  const all = people.value ?? [];
  if (!all.length) return { label: 'No one has access yet', tone: 'notinvited' };
  if (notInvited.value.length === all.length) return { label: 'Not invited yet', tone: 'notinvited' };
  if (accepted.value.length === all.length) return { label: all.length === 1 ? 'Invitation accepted' : 'All invitations accepted', tone: 'signedin' };
  return { label: `${accepted.value.length} of ${all.length} accepted`, tone: 'pending' };
});
function line(p: Person): string {
  const s = stateOf(p);
  if (s === 'accepted') return `Accepted: signed in ${formatDateTime(p.lastSignInAt!)}`;
  if (s === 'pending') {
    const times = p.inviteCount > 1 ? ` (sent ${p.inviteCount} times)` : '';
    return `Invitation sent ${formatDateTime(p.lastInvitedAt ?? p.invitedAt!)}${times}, not accepted yet`;
  }
  return 'Not invited yet: cannot sign in';
}

async function act(fn: () => Promise<{ ok: boolean; text: string }>) {
  busy.value = true;
  result.value = null;
  try {
    result.value = await fn();
  } catch (e) {
    result.value = { ok: false, text: e instanceof ApiError ? explain(e.code, e.field) : explain('unknown') };
  } finally {
    busy.value = false;
  }
  await load();
  emit('changed');
}
const sendAll = () =>
  act(async () => {
    const r = await adminApi.sendInvitations(org.value.id);
    const sent = r.invitations.filter((x) => x.result === 'sent').length;
    if (!r.invitations.length) return { ok: true, text: 'Everyone already has an invitation.' };
    return sent === r.invitations.length
      ? { ok: true, text: `Invitation sent to ${sent} ${sent === 1 ? 'person' : 'people'}. They can sign in now.` }
      : { ok: false, text: `Invitation sent to ${sent} of ${r.invitations.length}. Try the others again in a minute.` };
  });
const resend = (p: Person) =>
  act(async () => {
    const r = await adminApi.resendInvitation(p.id);
    const who = p.displayName || p.email;
    if (r.invitation.result === 'sent') return { ok: true, text: `Invitation sent again to ${who}.` };
    return { ok: false, text: r.invitation.result === 'too_soon' ? explain('too_soon') : `The invitation to ${who} did not go out. Please try again in a minute.` };
  });
</script>

<template>
  <section v-if="(isLead || hasPortal) && !archived" class="card invite-status" aria-labelledby="invite-status-h">
    <div class="invite-head">
      <h2 id="invite-status-h">Portal invitation</h2>
      <span v-if="isLead" class="badge stage-notinvited">Not invited yet</span>
      <span v-else-if="people" class="badge" :class="`stage-${summary.tone}`">{{ summary.label }}</span>
      <span class="invite-gap"></span>
      <router-link v-if="isLead && canEdit" class="button-link" :class="{ secondary: record.deals[0]?.stage !== 'won' }"
        :to="{ name: 'organization-invite', params: { leadId: org.id } }" title="Set up this client's portal and email them an invitation">
        <PortalIcon name="send" />Invite to portal
      </router-link>
      <BaseButton v-if="hasPortal && canEdit && notInvited.length" type="button" icon="send" :disabled="busy" @click="sendAll">
        Send invitations
      </BaseButton>
    </div>
    <p v-if="isLead" class="hint">This lead has no portal access. Invite them once the deal is won.</p>
    <p v-if="loadProblem" class="problem" role="alert">{{ loadProblem }}</p>
    <ul v-if="hasPortal && people?.length" class="invite-people">
      <li v-for="p in people" :key="p.id">
        <span class="invite-who">{{ p.displayName || p.email }}<span v-if="p.displayName" class="hint"> {{ p.email }}</span></span>
        <span class="invite-line" :class="`invite-${stateOf(p)}`">{{ line(p) }}</span>
        <BaseButton v-if="canEdit && stateOf(p) === 'pending'" type="button" variant="secondary" icon="refresh" :disabled="busy" @click="resend(p)">
          Send again<span class="sr-only"> to {{ p.displayName || p.email }}</span>
        </BaseButton>
      </li>
    </ul>
    <p v-if="result" :class="result.ok ? 'ok' : 'problem'" role="status">{{ result.text }}</p>
  </section>
</template>

<style scoped>
.invite-status { margin-bottom: 1.25rem; }
.invite-head { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; }
.invite-head h2 { font-size: var(--text-body, 1rem); margin: 0; }
.invite-head .badge { margin-left: 0; }
.invite-gap { flex: 1; }
.invite-head :deep(button), .invite-head .button-link { margin: 0; }
.invite-people { list-style: none; padding: 0; margin: .5rem 0 0; display: grid; gap: .35rem; }
.invite-people li { display: flex; flex-wrap: wrap; align-items: center; gap: .25rem 1rem; }
.invite-people li :deep(button) { margin: 0; }
.invite-who { font-weight: 600; min-width: 12rem; }
.invite-line { flex: 1; }
.invite-accepted { color: var(--done-fg, inherit); }
.invite-status .hint, .invite-status .problem, .invite-status .ok { margin: .5rem 0 0; }
</style>
