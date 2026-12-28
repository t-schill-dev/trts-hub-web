<script setup lang="ts">
// Portal invite, at the top of every organization page (Contact and Project tabs), so it does not get
// lost further down. It shows whether the invitation went out and who has accepted it (signed in at
// least once), and holds the one button that fits: Invite to portal for a lead, Send invitations for
// people not invited yet, or Resend invite for people who have not signed in.
import { computed, ref, watch } from 'vue';
import PortalIcon from './PortalIcon.vue';
import BaseButton from '../ui/BaseButton.vue';
import { adminApi, explain, type ClientPage, type Person } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import type { CrmRecord } from '../contract';
import { formatDate, formatDateTime } from '../lib/format';

const props = defineProps<{ record: CrmRecord; isOwner: boolean }>();
const emit = defineEmits<{ changed: [] }>();

const org = computed(() => props.record.organization);
const portal = computed(() => props.record.portal);
const isLead = computed(() => org.value.lifecycle === 'lead' && !portal.value);
const archived = computed(() => !!org.value.archivedAt);

/** The portal people with their ids (the record only has names and emails). */
const page = ref<ClientPage | null>(null);
async function loadPeople() {
  if (!portal.value) { page.value = null; return; }
  try {
    page.value = await adminApi.getClient(org.value.id);
  } catch {
    page.value = null;
  }
}
watch(() => `${org.value.id}:${portal.value?.people.map((p) => `${p.email}${p.invitedAt}${p.lastSignInAt}`).join()}`, loadPeople, { immediate: true });

type Row = { key: string; name: string; email: string; state: 'not_invited' | 'waiting' | 'accepted'; line: string; person: Person | null };
const rows = computed<Row[]>(() => {
  const people = page.value
    ? page.value.people.filter((p) => p.active).map((p) => ({ name: p.displayName || p.email, email: p.email, invitedAt: p.lastInvitedAt ?? p.invitedAt, lastSignInAt: p.lastSignInAt, person: p as Person | null }))
    : (portal.value?.people ?? []).map((p) => ({ name: p.name || p.email, email: p.email, invitedAt: p.invitedAt, lastSignInAt: p.lastSignInAt, person: null }));
  return people.map((p) => {
    if (p.lastSignInAt) return { key: p.email, name: p.name, email: p.email, state: 'accepted', line: `Accepted, signed in ${formatDateTime(p.lastSignInAt)}`, person: p.person };
    if (p.invitedAt) return { key: p.email, name: p.name, email: p.email, state: 'waiting', line: `Invite sent ${formatDate(p.invitedAt)}, not accepted yet`, person: p.person };
    return { key: p.email, name: p.name, email: p.email, state: 'not_invited', line: 'Not invited yet', person: p.person };
  });
});
const counts = computed(() => ({
  total: rows.value.length,
  sent: rows.value.filter((r) => r.state !== 'not_invited').length,
  accepted: rows.value.filter((r) => r.state === 'accepted').length,
}));
/** One short line and its colour, shown beside the button. */
const summary = computed<{ text: string; tone: 'done' | 'waiting' | 'todo' }>(() => {
  if (isLead.value) return { text: 'Not invited to the portal yet', tone: 'todo' };
  if (archived.value) return { text: 'Portal archived: no access', tone: 'todo' };
  const c = counts.value;
  if (!c.total) return { text: 'No one has portal access yet', tone: 'todo' };
  if (!c.sent) return { text: `Invite not sent yet (${c.total} ${c.total === 1 ? 'person' : 'people'})`, tone: 'todo' };
  if (c.accepted === c.total) return { text: `Invite accepted by ${c.total === 1 ? 'the only person' : `all ${c.total}`}`, tone: 'done' };
  const sent = c.sent === c.total ? `Invite sent to ${c.total}` : `Invite sent to ${c.sent} of ${c.total}`;
  return { text: `${sent}, ${c.accepted} accepted`, tone: 'waiting' };
});
const notInvited = computed(() => rows.value.filter((r) => r.state === 'not_invited'));
const waiting = computed(() => rows.value.filter((r) => r.state === 'waiting' && r.person));

const busy = ref(false);
const notice = ref<{ ok: boolean; text: string } | null>(null);
const open = ref(false);

async function act(fn: () => Promise<{ ok: boolean; text: string }>) {
  busy.value = true;
  notice.value = null;
  try {
    notice.value = await fn();
  } catch (e) {
    notice.value = { ok: false, text: e instanceof ApiError ? explain(e.code, e.field) : explain('unknown') };
  } finally {
    busy.value = false;
    emit('changed');
    await loadPeople();
  }
}
/** Invitations for everyone not invited yet. Says how many went out and which did not. */
const sendInvitations = () =>
  act(async () => {
    const r = await adminApi.sendInvitations(org.value.id);
    const sent = r.invitations.filter((x) => x.result === 'sent').length;
    const total = r.invitations.length;
    if (sent === total) return { ok: true, text: `Invitation sent to ${sent} ${sent === 1 ? 'person' : 'people'}. It shows as accepted once they sign in.` };
    return { ok: false, text: `Invitation sent to ${sent} of ${total}. The email did not go out to the others. Try again in a minute.` };
  });
/** Resend to everyone invited who has not signed in yet. */
const resendAll = () =>
  act(async () => {
    const list = waiting.value;
    let sent = 0;
    let lastProblem = '';
    for (const r of list) {
      try {
        await adminApi.resendInvitation(r.person!.id);
        sent += 1;
      } catch (e) {
        lastProblem = e instanceof ApiError ? explain(e.code, e.field) : explain('unknown');
      }
    }
    if (sent === list.length) return { ok: true, text: sent === 1 ? `Invitation sent again to ${list[0]!.name}.` : `Invitation sent again to ${sent} people.` };
    return { ok: false, text: `Invitation sent again to ${sent} of ${list.length}. ${lastProblem}` };
  });
/** Resend to one person who has not signed in yet. */
const resend = (r: Row) =>
  act(async () => {
    await adminApi.resendInvitation(r.person!.id);
    return { ok: true, text: `Invitation sent again to ${r.name}.` };
  });
</script>

<template>
  <section class="invite-bar" :class="`invite-${summary.tone}`" aria-labelledby="invite-bar-h">
    <div class="invite-main">
      <h2 id="invite-bar-h" class="invite-title"><PortalIcon name="send" />Portal invite</h2>
      <p class="invite-status" role="status">
        <span class="badge" :class="`invite-badge-${summary.tone}`">{{ summary.text }}</span>
      </p>
      <div v-if="isOwner && !archived" class="invite-actions">
        <router-link v-if="isLead" class="button-link" :to="{ name: 'organization-invite', params: { leadId: org.id } }" title="Set up this client's portal and email them an invitation"><PortalIcon name="send" />Invite to portal</router-link>
        <BaseButton v-else-if="notInvited.length" type="button" icon="send" :disabled="busy" @click="sendInvitations">
          Send invitations<span class="sr-only"> to {{ notInvited.length }} {{ notInvited.length === 1 ? 'person' : 'people' }}</span>
        </BaseButton>
        <BaseButton v-else-if="waiting.length" type="button" variant="secondary" icon="send" :disabled="busy" @click="resendAll">
          Resend invite<span class="sr-only"> to {{ waiting.length === 1 ? waiting[0]!.name : `the ${waiting.length} people who have not signed in` }}</span>
        </BaseButton>
      </div>
      <BaseButton v-if="rows.length" type="button" variant="link" class="invite-toggle" :aria-expanded="open" aria-controls="invite-people" @click="open = !open">
        {{ open ? 'Hide who has accepted' : 'Who has accepted' }}
      </BaseButton>
    </div>
    <p v-if="notice" :class="notice.ok ? 'ok' : 'problem'" :role="notice.ok ? 'status' : 'alert'">{{ notice.text }}</p>
    <ul v-if="open && rows.length" id="invite-people" class="invite-people">
      <li v-for="r in rows" :key="r.key">
        <span class="invite-dot" :class="`dot-${r.state}`" aria-hidden="true"></span>
        <strong>{{ r.name }}</strong><span v-if="r.name !== r.email" class="hint"> {{ r.email }}</span>
        <span> · {{ r.line }}</span>
        <BaseButton v-if="isOwner && !archived && r.person && r.state !== 'accepted'" type="button" variant="secondary" class="compact" icon="send" :disabled="busy" @click="r.state === 'not_invited' ? sendInvitations() : resend(r)">
          {{ r.state === 'not_invited' ? 'Send invite' : 'Resend invite' }}<span class="sr-only"> to {{ r.name }}</span>
        </BaseButton>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.invite-bar { border: 1px solid var(--row-line); border-left-width: 4px; border-radius: var(--radius-card); padding: .75rem 1rem; margin: 0 0 1.25rem; background: var(--white); }
.invite-done { border-left-color: var(--sea); }
.invite-waiting { border-left-color: var(--waiting-fg); }
.invite-todo { border-left-color: var(--navy); }
.invite-main { display: flex; flex-wrap: wrap; align-items: center; gap: .5rem 1rem; }
.invite-title { display: inline-flex; align-items: center; gap: .4rem; font-size: var(--text-body); margin: 0; }
.invite-status { margin: 0; }
.invite-status .badge { margin-left: 0; }
.invite-badge-done { background: var(--done-bg); color: var(--done-fg); }
.invite-badge-waiting { background: var(--waiting-bg); color: var(--waiting-fg); }
.invite-badge-todo { background: var(--sea-soft); color: var(--navy); }
.invite-actions { display: flex; gap: .5rem; }
.invite-actions .button-link, .invite-actions :deep(button) { margin: 0; }
.invite-toggle { margin-left: auto; }
.invite-people { list-style: none; padding: 0; margin: .75rem 0 0; display: grid; gap: .4rem; }
.invite-people li { display: flex; flex-wrap: wrap; align-items: center; gap: .25rem .5rem; }
.invite-people :deep(button) { margin: 0 0 0 .5rem; }
.invite-dot { width: .6rem; height: .6rem; border-radius: 50%; display: inline-block; }
.dot-accepted { background: var(--sea); }
.dot-waiting { background: var(--waiting-fg); }
.dot-not_invited { border: 2px solid var(--navy); box-sizing: border-box; }
</style>
