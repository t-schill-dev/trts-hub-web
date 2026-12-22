<script setup lang="ts">
import BaseInput from '../../ui/BaseInput.vue';
import BaseButton from '../../ui/BaseButton.vue';
import PortalIcon from '../../components/PortalIcon.vue';
import { useFormCheck } from '../../lib/formCheck';
import '../../preview/preview.css';
// Messages: team channels (General plus topic channels) and a list of contacts
// with unread comments. Comments themselves are written on each contact's page,
// so talk about a lead stays with the lead. The owner makes, renames and archives
// channels; the assistant reads and posts in all of them. Clients never see any of this.
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import TeamThread from '../../components/TeamThread.vue';
import InboxThread from '../../components/InboxThread.vue';
import { usePolling } from '../../lib/usePolling';
import { adminApi, explain } from '../../lib/adminApi';
import { formatDateTime } from '../../lib/format';
import type { InboxItemsResponse } from '../../contract';
import { ApiError } from '../../lib/api';
import { useSession } from '../../stores/session';
import { useTeamUnread } from '../../stores/teamUnread';

/** Validate on submit: buttons stay enabled and say what is missing. */
const check = useFormCheck();
const unread = useTeamUnread();
const session = useSession();
const channels = computed(() => unread.summary?.channels ?? []);
const route = useRoute() as ReturnType<typeof useRoute> | undefined;
const router = useRouter() as ReturnType<typeof useRouter> | undefined;

// Client projects sit under the team channels: one heading per client, one row per project, each with its own
// unread count. A project opens its Messages tab (the client conversation) or its Comments tab (read only).
type ProjectRow = { projectId: string; projectName: string; unread: number };
// Phones show one pane at a time: the list of channels and clients, or the conversation you opened (with a Back button).
// Desktop shows both side by side, so this only changes the layout under 48rem.
const showList = ref(!(route?.query.project || route?.query.view || route?.query.channel));
const backToList = () => { showList.value = true; };
const clientGroups = ref<{ organizationId: string; name: string; projects: ProjectRow[] }[]>([]);
const selProject = ref<string | null>(typeof route?.query.project === 'string' ? route.query.project : null);
const projectTab = ref<'messages' | 'comments'>(route?.query.tab === 'comments' ? 'comments' : 'messages');
const selectedProject = computed(() => {
  for (const g of clientGroups.value) {
    const p = g.projects.find((x) => x.projectId === selProject.value);
    if (p) return { org: g.name, organizationId: g.organizationId, ...p };
  }
  return null;
});
async function loadClients() {
  try {
    const [projects, inbox] = await Promise.all([adminApi.projectsOverview(true), adminApi.inbox('all')]);
    const unreadOf = new Map(inbox.items.map((i) => [i.projectId, i.unread]));
    const byOrg = new Map<string, { organizationId: string; name: string; projects: ProjectRow[] }>();
    for (const p of projects) {
      const g = byOrg.get(p.organizationId) ?? { organizationId: p.organizationId, name: p.clientName, projects: [] };
      g.projects.push({ projectId: p.projectId, projectName: p.projectName, unread: unreadOf.get(p.projectId) ?? 0 });
      byOrg.set(p.organizationId, g);
    }
    clientGroups.value = [...byOrg.values()].sort((a, b) => a.name.localeCompare(b.name));
  } catch {
    /* The list stays as it was; the team channels still work. */
  }
}
// All unread: every unread client message and comment in one list, or the ones waiting on your reply.
type UnreadItem = InboxItemsResponse['items'][number];
type ViewKey = 'unread' | 'waiting' | 'done';
const view = ref<ViewKey | null>(['unread', 'waiting', 'done'].includes(String(route?.query.view)) ? (route!.query.view as ViewKey) : null);
const search = ref('');
const unreadItems = ref<UnreadItem[]>([]);
const unreadCounts = ref({ unread: 0, waiting: 0, done: 0 });
const unreadLoaded = ref(false);
async function loadUnread() {
  try {
    const r = await adminApi.inboxItems('all', view.value ?? 'unread', search.value.trim());
    unreadCounts.value = { unread: r.filters.unread, waiting: r.filters.waiting, done: r.filters.done };
    unreadItems.value = r.items.filter((i) => i.kind !== 'task' && (view.value === 'done' || !unread.mutedProjects.includes(i.projectId)));
  } catch {
    /* The list stays as it was. */
  } finally {
    unreadLoaded.value = true;
  }
}
const teamUnreadChannels = computed(() => channels.value.filter((c) => c.unread > 0 && !unread.mutedChannels.includes(c.id)));
function showUnread(v: ViewKey) {
  view.value = v;
  showList.value = false;
  selProject.value = null;
  mode.value = 'none';
  router?.replace({ query: { view: v } });
  loadUnread();
}
async function setItem(i: UnreadItem, state: { read?: boolean; done?: boolean }) {
  try {
    await adminApi.inboxItemState(i.id, state);
    await Promise.all([loadUnread(), unread.load()]);
  } catch {
    /* The row stays as it was. */
  }
}
function openItem(i: UnreadItem) {
  openProject(i.projectId);
  if (i.kind === 'comment') projectTab.value = 'comments';
}
const snippet = (t: string) => (t.length > 140 ? `${t.slice(0, 140)}…` : t);
onMounted(() => view.value && loadUnread());
usePolling(() => (view.value ? loadUnread() : undefined));

function openProject(id: string) {
  view.value = null;
  showList.value = false;
  selProject.value = id;
  projectTab.value = 'messages';
  mode.value = 'none';
  router?.replace({ query: { project: id } });
}
async function projectChanged() {
  await Promise.all([loadClients(), unread.load()]);
}
onMounted(loadClients);
usePolling(() => loadClients());
/** A notification can open a channel with ?channel=<id>. */
const chosen = ref<string | null>(typeof route?.query.channel === 'string' ? route.query.channel : null);
const current = computed(() => channels.value.find((c) => c.id === chosen.value) ?? channels.value[0] ?? null);
const showingChannel = computed(() => !selProject.value && !view.value);

const problem = ref('');
const mode = ref<'none' | 'new' | 'rename' | 'archive'>('none');
const nameDraft = ref('');
const busy = ref(false);

onMounted(() => unread.load());

function open(id: string) {
  view.value = null;
  showList.value = false;
  selProject.value = null;
  chosen.value = id;
  mode.value = 'none';
  problem.value = '';
}
/** The channel whose Rename / Remove menu is open (right-click, or the ⋯ button that shows on hover). */
const menuFor = ref<string | null>(null);
function openMenu(id: string) {
  menuFor.value = menuFor.value === id ? null : id;
}
const isMuted = (kind: 'channel' | 'project', id: string) => (kind === 'channel' ? unread.mutedChannels : unread.mutedProjects).includes(id);
async function toggleMute(kind: 'channel' | 'project', id: string) {
  menuFor.value = null;
  try {
    await unread.setMute(kind, id, !isMuted(kind, id));
  } catch {
    /* Nothing changed. */
  }
}
function pick(id: string, m: 'rename' | 'archive') {
  open(id);
  start(m);
  menuFor.value = null;
}
function closeMenu(e: Event) {
  if (menuFor.value && !(e.target as HTMLElement).closest('.channel-item')) menuFor.value = null;
}
onMounted(() => {
  document.addEventListener('click', closeMenu);
  document.addEventListener('keydown', (e) => e.key === 'Escape' && (menuFor.value = null));
});
onBeforeUnmount(() => document.removeEventListener('click', closeMenu));
function start(m: 'new' | 'rename' | 'archive') {
  problem.value = '';
  mode.value = m;
  nameDraft.value = m === 'rename' ? (current.value?.name ?? '') : '';
}

async function run(action: () => Promise<void>) {
  busy.value = true;
  problem.value = '';
  try {
    await action();
    mode.value = 'none';
    await unread.load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'That did not work. Please try again.';
  } finally {
    busy.value = false;
  }
}
const create = () => run(async () => { chosen.value = (await adminApi.teamCreateChannel(nameDraft.value)).id; });
const rename = () => run(async () => { if (current.value) await adminApi.teamRenameChannel(current.value.id, nameDraft.value); });
const archive = () => run(async () => {
  if (!current.value) return;
  await adminApi.teamArchiveChannel(current.value.id);
  chosen.value = null;
});
</script>

<template>
  <div class="record">
    <header class="page-head">
      <div>
        <h1>Team messages</h1>
        <p class="lead-line">Team messages are only for you and your assistant. Clients never see them.</p>
      </div>
    </header>

    <div class="channels-layout" :class="showList ? 'list-mode' : 'thread-mode'">
      <nav class="panel channel-list" aria-label="Channels">
        <ul class="channel-nav all-unread-nav">
          <li>
            <BaseButton type="button" class="channel-btn" :class="{ 'has-unread': unread.notificationsTotal + unread.teamTotal > 0 }" :aria-current="view ? 'true' : undefined" @click="showUnread('unread')">
              <span class="channel-name">All unread</span>
              <span v-if="unread.notificationsTotal + unread.teamTotal" class="count"><span class="sr-only">Unread: </span>{{ unread.notificationsTotal + unread.teamTotal }}</span>
            </BaseButton>
          </li>
        </ul>
        <h2>Team</h2>
        <ul class="channel-nav">
          <li v-for="c in channels" :key="c.id" class="channel-item" @contextmenu.prevent="openMenu(c.id)">
            <div class="channel-row">
              <BaseButton type="button" class="channel-btn" :class="{ 'has-unread': c.unread > 0 }" :aria-current="showingChannel && c.id === current?.id ? 'true' : undefined" @click="open(c.id)">
                <span class="channel-name"># {{ c.name }}<span v-if="isMuted('channel', c.id)" class="hint"> (muted)</span></span>
                <span v-if="c.unread" class="count"><span class="sr-only">Unread: </span>{{ c.unread }}</span>
              </BaseButton>
              <BaseButton type="button" variant="secondary" class="channel-more" icon-only icon="more" title="Mute, rename or remove this channel" :aria-expanded="menuFor === c.id" @click.stop="openMenu(c.id)">Channel options</BaseButton>
            </div>
            <div v-if="menuFor === c.id" class="channel-menu" role="menu">
              <BaseButton type="button" variant="secondary" icon="bell" role="menuitem" title="A muted channel stays here but stops counting in the menu and the bell" @click="toggleMute('channel', c.id)">{{ isMuted('channel', c.id) ? 'Unmute' : 'Mute' }}</BaseButton>
              <BaseButton v-if="session.isOwner" type="button" variant="secondary" icon="pencil" role="menuitem" @click="pick(c.id, 'rename')">Rename</BaseButton>
              <BaseButton v-if="session.isOwner && !c.isGeneral" type="button" variant="secondary" icon="trash" role="menuitem" title="Remove this channel from the list. Its messages are kept." @click="pick(c.id, 'archive')">Remove</BaseButton>
            </div>
          </li>
        </ul>
        <template v-if="session.isOwner">
          <BaseButton v-if="mode !== 'new'" type="button" variant="secondary" class="new-channel" @click="start('new')" icon="plus">New channel</BaseButton>
          <form v-else class="channel-form" novalidate @submit.prevent="check.need('new-channel', !!nameDraft.trim(), 'Type a name for the channel.', 'new-channel') && create()">
            <label for="new-channel">Channel name</label>
            <BaseInput id="new-channel" v-model="nameDraft" maxlength="40" :disabled="busy" autocomplete="off" />
            <div class="form-actions">
              <BaseButton type="submit" :disabled="busy" icon="plus">Create channel</BaseButton>
              <BaseButton type="button" variant="secondary" :disabled="busy" @click="mode = 'none'" icon="close">Cancel</BaseButton>
            </div>
            <p v-if="check.missingFor('new-channel')" class="problem" role="alert">{{ check.missingFor('new-channel') }}</p>
          </form>
        </template>
        <template v-if="clientGroups.length">
          <h2 class="clients-head">Clients</h2>
          <ul class="channel-nav">
            <li v-for="g in clientGroups" :key="g.organizationId" class="client-group">
              <p class="client-name">{{ g.name }}</p>
              <ul class="channel-nav">
                <li v-for="p in g.projects" :key="p.projectId">
                  <BaseButton type="button" class="channel-btn" :class="{ 'has-unread': p.unread > 0 }" :aria-current="selProject === p.projectId ? 'true' : undefined" @click="openProject(p.projectId)">
                    <span class="channel-name">{{ p.projectName }}<span v-if="isMuted('project', p.projectId)" class="hint"> (muted)</span></span>
                    <span v-if="p.unread" class="count"><span class="sr-only">Unread: </span>{{ p.unread }}</span>
                  </BaseButton>
                </li>
              </ul>
            </li>
          </ul>
        </template>
      </nav>

      <section v-if="view" class="panel channel-main" aria-labelledby="allun">
        <div class="channel-head">
          <BaseButton type="button" variant="link" class="phone-back" @click="backToList">Back to messages</BaseButton>
          <h2 id="allun">{{ view === 'done' ? 'Done' : 'All unread' }}</h2>
          <div class="proj-tabs filter-tabs" role="group" aria-label="Show">
            <BaseButton type="button" variant="secondary" class="proj-tab" :aria-pressed="view === 'unread'" @click="showUnread('unread')">Unread {{ unreadCounts.unread }}</BaseButton>
            <BaseButton type="button" variant="secondary" class="proj-tab" :aria-pressed="view === 'waiting'" @click="showUnread('waiting')">Waiting on you {{ unreadCounts.waiting }}</BaseButton>
            <BaseButton type="button" variant="secondary" class="proj-tab" :aria-pressed="view === 'done'" @click="showUnread('done')">Done {{ unreadCounts.done }}</BaseButton>
          </div>
          <form class="unread-search" role="search" @submit.prevent="loadUnread">
            <label class="sr-only" for="unread-q">Search messages and comments</label>
            <input id="unread-q" v-model="search" type="search" placeholder="Search client, project or text" @input="loadUnread" />
          </form>
        </div>
        <div class="unread-scroll">
          <ul v-if="teamUnreadChannels.length && view === 'unread'" class="unread-list" aria-label="Team channels with new messages">
            <li v-for="c in teamUnreadChannels" :key="c.id">
              <BaseButton type="button" variant="secondary" class="unread-row" @click="open(c.id)">
                <span class="unread-main"><strong># {{ c.name }}</strong><span class="hint">Team channel</span></span>
                <span class="count">{{ c.unread }}</span>
              </BaseButton>
            </li>
          </ul>
          <p v-if="unreadLoaded && !unreadItems.length && !(teamUnreadChannels.length && view === 'unread')" class="hint">{{ search.trim() ? 'Nothing matches that search.' : view === 'waiting' ? 'No client is waiting on a reply from you.' : view === 'done' ? 'Nothing is marked done yet.' : 'Nothing unread. You are all caught up.' }}</p>
          <ul class="unread-list">
            <li v-for="i in unreadItems" :key="i.id" class="unread-item">
              <BaseButton type="button" variant="secondary" class="unread-row" @click="openItem(i)">
                <span class="unread-main">
                  <span class="unread-top"><strong>{{ i.organizationName }}</strong><span class="hint">{{ i.projectName }}</span><span class="tag">{{ i.kind === 'comment' ? 'Comment' : i.kind === 'task' ? 'Task' : 'Message' }}</span></span>
                  <span class="unread-text">{{ snippet(i.body) }}</span>
                </span>
                <time :datetime="i.createdAt" class="hint">{{ formatDateTime(i.createdAt) }}</time>
              </BaseButton>
              <span class="unread-actions">
                <BaseButton type="button" variant="secondary" @click="setItem(i, { read: !i.read })">{{ i.read ? 'Mark unread' : 'Mark read' }}</BaseButton>
                <BaseButton type="button" variant="secondary" @click="setItem(i, { done: !i.done })">{{ i.done ? 'Reopen' : 'Done' }}</BaseButton>
              </span>
            </li>
          </ul>
        </div>
      </section>

      <section v-else-if="selectedProject" class="panel channel-main" aria-labelledby="proj">
        <div class="channel-head project-head">
          <BaseButton type="button" variant="link" class="phone-back" @click="backToList">Back to messages</BaseButton>
          <div>
            <p class="hint crumb">{{ selectedProject.org }}</p>
            <h2 id="proj">{{ selectedProject.projectName }}</h2>
          </div>
          <span class="project-actions">
            <BaseButton type="button" variant="secondary" icon="bell" title="A muted project stays here but stops counting in the menu and the bell" @click="toggleMute('project', selectedProject.projectId)">{{ isMuted('project', selectedProject.projectId) ? 'Unmute' : 'Mute' }}</BaseButton>
            <router-link class="name-link" :to="{ name: 'organization-project', params: { id: selectedProject.organizationId } }">Open client page</router-link>
          </span>
        </div>
        <div class="proj-tabs" role="tablist" aria-label="This project">
          <BaseButton type="button" variant="secondary" role="tab" class="proj-tab" :aria-selected="projectTab === 'messages'" @click="projectTab = 'messages'">Messages</BaseButton>
          <BaseButton type="button" variant="secondary" role="tab" class="proj-tab" :aria-selected="projectTab === 'comments'" @click="projectTab = 'comments'">Comments</BaseButton>
        </div>
        <InboxThread :key="`${selectedProject.projectId}-${projectTab}`" :project-id="selectedProject.projectId" :can-write="session.isOwner" bare fixed
          :only-messages="projectTab === 'messages'" :only-comments="projectTab === 'comments'" :auto-read="projectTab === 'messages'" @changed="projectChanged" />
      </section>

      <section v-else class="panel channel-main" aria-labelledby="chat">
        <div class="channel-head">
          <BaseButton type="button" variant="link" class="phone-back" @click="backToList">Back to messages</BaseButton>
          <h2 id="chat"># {{ current?.name ?? 'General' }}</h2>
        </div>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <form v-if="mode === 'rename'" class="channel-form" novalidate @submit.prevent="check.need('rename-channel', !!nameDraft.trim(), 'Type the new name.', 'rename-channel') && rename()">
          <label for="rename-channel">New name</label>
          <BaseInput id="rename-channel" v-model="nameDraft" maxlength="40" :disabled="busy" autocomplete="off" />
          <div class="form-actions">
            <BaseButton type="submit" :disabled="busy" icon="check">Save name</BaseButton>
            <BaseButton type="button" variant="secondary" :disabled="busy" @click="mode = 'none'" icon="close">Cancel</BaseButton>
          </div>
          <p v-if="check.missingFor('rename-channel')" class="problem" role="alert">{{ check.missingFor('rename-channel') }}</p>
        </form>
        <div v-if="mode === 'archive'" class="channel-form" role="group" aria-label="Remove this channel">
          <p>Remove “{{ current?.name }}”? It leaves the list and stops counting as unread. Its messages are kept.</p>
          <div class="form-actions">
            <BaseButton type="button" :disabled="busy" @click="archive" icon="trash">Yes, remove it</BaseButton>
            <BaseButton type="button" variant="secondary" :disabled="busy" @click="mode = 'none'">Keep it</BaseButton>
          </div>
        </div>
        <TeamThread v-if="current" :key="current.id" :channel-id="current.id" :label="`Messages in ${current.name}`" />
      </section>
    </div>

    <section v-if="unread.summary?.records.length" class="panel" aria-labelledby="rec">
      <h2 id="rec">Unread comments on contacts</h2>
      <div class="data-wrap">
        <table class="data-table">
          <caption class="sr-only">Contacts with unread comments</caption>
          <thead><tr><th scope="col">Contact</th><th scope="col" class="num">Unread</th></tr></thead>
          <tbody>
            <tr v-for="r in unread.summary.records" :key="r.organizationId">
              <th scope="row"><router-link class="name-link" :to="{ name: 'organization', params: { id: r.organizationId } }">{{ r.organizationName }}</router-link></th>
              <td class="num"><span class="tag tag-today">{{ r.unread }} unread</span></td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>

<style scoped>
.channels-layout {
  display: grid; grid-template-columns: minmax(190px, 250px) minmax(0, 1fr); align-items: stretch;
  border: 1px solid var(--line); border-radius: var(--radius-panel); overflow: hidden; background: var(--white);
  /* Fixed height: the thread scrolls and the writing box stays put (same as the client inbox). */
  height: min(78vh, 52rem); min-height: 26rem;
}
.channel-list, .channel-main { border: 0; border-radius: 0; margin: 0; box-shadow: none; }
.channel-list { background: var(--navy-deep); color: var(--white); padding: 16px 12px; }
.channel-list h2 { margin: 22px 8px 10px; font-family: var(--font-body); font-size: var(--text-title); line-height: 1.25; font-weight: 700; letter-spacing: 0; color: var(--white); padding-bottom: 6px; border-bottom: 1px solid var(--navy-line); }
.channel-list h2:first-child, .channel-list .all-unread-nav + h2 { margin-top: 18px; }
.channel-nav { list-style: none; margin: 0 0 12px; padding: 0; display: grid; gap: 2px; }
.channel-btn {
  width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 8px; text-align: left;
  background: transparent; color: var(--on-navy-muted); border: 0; border-radius: var(--radius-input); padding: 6px 10px; min-height: 40px; font-weight: 400;
}
.channel-btn:hover:not([aria-current='true']) { background: var(--navy-hover); color: var(--white); }
.channel-btn.has-unread { color: var(--white); font-weight: 700; }
.channel-btn[aria-current='true'] { background: var(--sea-soft); color: var(--navy-deep); font-weight: 700; }
.channel-name { overflow-wrap: anywhere; min-width: 0; }
/* Phones: the channel list sits above the thread, full width. */
@media (max-width: 47.99rem) {
  .channels-layout { grid-template-columns: minmax(0, 1fr); }
  .channel-btn { white-space: nowrap; }
  .channel-name { overflow: hidden; text-overflow: ellipsis; }
}
.channel-row { display: flex; align-items: center; gap: 2px; }
.channel-row .channel-btn { flex: 1; min-width: 0; }
.channel-more { flex: none; width: 36px; min-width: 36px; min-height: 36px; padding: 0; justify-content: center; gap: 0; background: transparent; border-color: transparent; color: var(--on-navy-muted); opacity: 0; }
.channel-row:hover .channel-more, .channel-row:focus-within .channel-more, .channel-more[aria-expanded='true'] { opacity: 1; }
.channel-more:hover { background: var(--navy-hover); color: var(--white); }
@media (hover: none) { .channel-more { opacity: 1; } }
.channel-item { position: relative; }
.channel-menu { display: grid; gap: 4px; margin: 2px 0 6px 10px; padding: 6px; background: var(--white); border-radius: 10px;  border: 1px solid var(--line); }
.channel-menu button { justify-content: flex-start; min-height: 40px; }
.count { background: var(--accent); color: var(--white); border-radius: 999px; padding: 0 8px; font-size: var(--text-caption); font-weight: 700; min-width: 24px; text-align: center; }
.channel-list .secondary { background: transparent; color: var(--white); border-color: var(--navy-line); width: 100%; }
.channel-list .channel-row .channel-more { width: 36px; flex: none; }
.channel-list .secondary:hover:not(:disabled) { background: var(--navy-hover); color: var(--white); }
.channel-list label { color: var(--white); }
.channel-main { padding: 0; display: flex; flex-direction: column; min-height: 0; min-width: 0; }
.channel-main :deep(.team-thread) { flex: 1; min-height: 0; display: flex; flex-direction: column; }
.channel-main :deep(.chat) { flex: 1; min-height: 0; max-height: none; overscroll-behavior: contain; }
.channel-main :deep(.compose) { flex: none; }
.channel-head { flex: none; }
.clients-head { margin-top: 12px; }
.channel-list .new-channel { margin: 6px 0 32px; }
.channel-list .channel-form { margin-bottom: 32px; }
.channel-list .channel-nav + .secondary, .channel-list .channel-nav + template + .secondary { margin-top: 4px; }
.all-unread-nav { margin-bottom: 8px; }
.filter-tabs { border: 0; padding: 0; }
.project-actions { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
.project-actions button { margin: 0; }
.unread-search input { min-width: 14rem; margin: 0; }
.unread-item { display: flex; gap: 8px; align-items: flex-start; }
.unread-item .unread-row { flex: 1; }
.unread-actions { display: flex; gap: 6px; flex-shrink: 0; }
.unread-actions button { margin: 0; min-height: 44px; font-weight: 400; }
.proj-tab[aria-pressed='true'] { background: var(--navy-deep); color: var(--white); font-weight: 700; }
.unread-scroll { flex: 1; min-height: 0; overflow-y: auto; padding: 8px 12px 12px; overscroll-behavior: contain; }
.unread-list { list-style: none; margin: 0 0 8px; padding: 0; display: grid; gap: 4px; }
.unread-row { width: 100%; display: flex; justify-content: space-between; align-items: flex-start; gap: 12px; text-align: left; margin: 0; min-height: 44px; font-weight: 400; }
.unread-main { display: grid; gap: 2px; min-width: 0; }
.unread-top { display: flex; flex-wrap: wrap; gap: 4px 10px; align-items: baseline; }
.unread-text { overflow-wrap: anywhere; }
.client-name { margin: 14px 8px 4px; color: var(--white); font-size: var(--text-body); font-weight: 700; overflow-wrap: anywhere; }
.client-group .channel-nav { margin: 0; }
.client-group { margin-bottom: 4px; }
.channel-list .channel-btn { font-size: var(--text-ui); }
.project-head .crumb { margin: 0; color: var(--muted); }
.proj-tabs { flex: none; display: flex; gap: 4px; padding: 6px 12px 0; border-bottom: 1px solid var(--line); }
.proj-tab { border-radius: 8px 8px 0 0; margin: 0; }
.proj-tab[aria-selected='true'] { background: var(--navy-deep); color: var(--white); font-weight: 700; }
.channel-main :deep(.inbox-thread.fixed) { flex: 1; min-height: 0; height: auto; padding: 0 12px 12px; }
.channel-list { overflow-y: auto; min-height: 0; }
.channels-layout + .panel { margin-top: 1.5rem; }
.channel-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 12px; padding: 12px 16px; border-bottom: 1px solid var(--line); }
.channel-head h2 { margin: 0; font-size: var(--text-subtitle); overflow-wrap: anywhere; }
.channel-main :deep(.team-thread) { padding: 4px 12px 14px; }
.channel-main > .problem, .channel-main > .channel-form { margin: 8px 16px; }
.channel-form { display: grid; gap: 8px; margin: 8px 0 12px; }
.form-actions { display: flex; flex-wrap: wrap; gap: 8px; }
.phone-back { display: none; margin: 0; }
@media (max-width: 47.99rem) {
  .channels-layout { grid-template-columns: minmax(0, 1fr); grid-template-rows: minmax(0, 1fr); height: calc(100dvh - 15rem); min-height: 24rem; }
  .channel-nav { grid-template-columns: minmax(0, 1fr); }
  .list-mode .channel-main, .thread-mode .channel-list { display: none; }
  .phone-back { display: inline-flex; flex-basis: 100%; justify-content: flex-start; }
}
</style>
