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
import { useRoute } from 'vue-router';
import TeamThread from '../../components/TeamThread.vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { useSession } from '../../stores/session';
import { useTeamUnread } from '../../stores/teamUnread';

/** Validate on submit: buttons stay enabled and say what is missing. */
const check = useFormCheck();
const unread = useTeamUnread();
const session = useSession();
const channels = computed(() => unread.summary?.channels ?? []);
const route = useRoute() as ReturnType<typeof useRoute> | undefined;
/** A notification can open a channel with ?channel=<id>. */
const chosen = ref<string | null>(typeof route?.query.channel === 'string' ? route.query.channel : null);
const current = computed(() => channels.value.find((c) => c.id === chosen.value) ?? channels.value[0] ?? null);

const problem = ref('');
const mode = ref<'none' | 'new' | 'rename' | 'archive'>('none');
const nameDraft = ref('');
const busy = ref(false);

onMounted(() => unread.load());

function open(id: string) {
  chosen.value = id;
  mode.value = 'none';
  problem.value = '';
}
/** The channel whose Rename / Remove menu is open (right-click, or the ⋯ button that shows on hover). */
const menuFor = ref<string | null>(null);
function openMenu(id: string) {
  if (!session.isOwner) return;
  menuFor.value = menuFor.value === id ? null : id;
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
        <h1>Messages</h1>
        <p class="lead-line">Team messages are only for you and your assistant. Clients never see them.</p>
      </div>
    </header>

    <div class="channels-layout">
      <nav class="panel channel-list" aria-label="Channels">
        <h2>Team</h2>
        <ul class="channel-nav">
          <li v-for="c in channels" :key="c.id" class="channel-item" @contextmenu.prevent="openMenu(c.id)">
            <div class="channel-row">
              <BaseButton type="button" class="channel-btn" :class="{ 'has-unread': c.unread > 0 }" :aria-current="c.id === current?.id ? 'true' : undefined" @click="open(c.id)">
                <span class="channel-name"># {{ c.name }}</span>
                <span v-if="c.unread" class="count"><span class="sr-only">Unread: </span>{{ c.unread }}</span>
              </BaseButton>
              <BaseButton v-if="session.isOwner" type="button" variant="secondary" class="channel-more" icon-only icon="more" title="Rename or remove this channel" :aria-expanded="menuFor === c.id" @click.stop="openMenu(c.id)">Channel options</BaseButton>
            </div>
            <div v-if="menuFor === c.id" class="channel-menu" role="menu">
              <BaseButton type="button" variant="secondary" icon="pencil" role="menuitem" @click="pick(c.id, 'rename')">Rename</BaseButton>
              <BaseButton v-if="!c.isGeneral" type="button" variant="secondary" icon="trash" role="menuitem" title="Remove this channel from the list. Its messages are kept." @click="pick(c.id, 'archive')">Remove</BaseButton>
            </div>
          </li>
        </ul>
        <template v-if="session.isOwner">
          <BaseButton v-if="mode !== 'new'" type="button" variant="secondary" @click="start('new')" icon="plus">New channel</BaseButton>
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
      </nav>

      <section class="panel channel-main" aria-labelledby="chat">
        <div class="channel-head">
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
              <th scope="row"><router-link class="name-link" :to="{ name: 'admin-contact', params: { id: r.organizationId } }">{{ r.organizationName }}</router-link></th>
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
.channel-list h2 { margin: 0 8px 8px; font-family: var(--font-body); font-size: var(--text-micro); letter-spacing: 0.06em; text-transform: uppercase; color: var(--on-navy-muted); }
.channel-nav { list-style: none; margin: 0 0 12px; padding: 0; display: grid; gap: 2px; }
.channel-btn {
  width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 8px; text-align: left;
  background: transparent; color: var(--on-navy-muted); border: 0; border-radius: 8px; padding: 6px 10px; min-height: 40px; font-weight: 400;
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
.channel-menu { display: grid; gap: 4px; margin: 2px 0 6px 10px; padding: 6px; background: var(--white); border-radius: 10px; box-shadow: 0 8px 24px rgb(0 0 0 / 0.25); }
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
.channel-list { overflow-y: auto; min-height: 0; }
.channels-layout + .panel { margin-top: 1.5rem; }
.channel-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 12px; padding: 12px 16px; border-bottom: 1px solid var(--line); }
.channel-head h2 { margin: 0; font-size: var(--text-subtitle); overflow-wrap: anywhere; }
.channel-main :deep(.team-thread) { padding: 4px 12px 14px; }
.channel-main > .problem, .channel-main > .channel-form { margin: 8px 16px; }
.channel-form { display: grid; gap: 8px; margin: 8px 0 12px; }
.form-actions { display: flex; flex-wrap: wrap; gap: 8px; }
@media (max-width: 720px) {
  .channels-layout { grid-template-columns: minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); }
  .channel-nav { grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); }
}
</style>
