<script setup lang="ts">
// Messages: team channels (General plus topic channels) and a list of contacts
// with unread comments. Comments themselves are written on each contact's page,
// so talk about a lead stays with the lead. The owner makes, renames and archives
// channels; the assistant reads and posts in all of them. Clients never see any of this.
import { computed, onMounted, ref } from 'vue';
import TeamThread from '../../components/TeamThread.vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { useSession } from '../../stores/session';
import { useTeamUnread } from '../../stores/teamUnread';

const unread = useTeamUnread();
const session = useSession();
const channels = computed(() => unread.summary?.channels ?? []);
const chosen = ref<string | null>(null);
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
        <h2>Channels</h2>
        <ul class="channel-nav">
          <li v-for="c in channels" :key="c.id">
            <button type="button" class="channel-btn" :aria-current="c.id === current?.id ? 'true' : undefined" @click="open(c.id)">
              <span class="channel-name"># {{ c.name }}</span>
              <span v-if="c.unread" class="tag tag-today"><span class="sr-only">Unread: </span>{{ c.unread }}</span>
            </button>
          </li>
        </ul>
        <template v-if="session.isOwner">
          <button v-if="mode !== 'new'" type="button" class="secondary" @click="start('new')">New channel</button>
          <form v-else class="channel-form" novalidate @submit.prevent="create">
            <label for="new-channel">Channel name</label>
            <input id="new-channel" v-model="nameDraft" maxlength="40" :disabled="busy" autocomplete="off" />
            <div class="form-actions">
              <button type="submit" :disabled="busy || !nameDraft.trim()">Create channel</button>
              <button type="button" class="secondary" :disabled="busy" @click="mode = 'none'">Cancel</button>
            </div>
          </form>
        </template>
      </nav>

      <section class="panel channel-main" aria-labelledby="chat">
        <div class="channel-head">
          <h2 id="chat"># {{ current?.name ?? 'General' }}</h2>
          <div v-if="session.isOwner && current && mode === 'none'" class="form-actions">
            <button type="button" class="secondary" @click="start('rename')">Rename</button>
            <button v-if="!current.isGeneral" type="button" class="secondary" @click="start('archive')">Archive</button>
          </div>
        </div>
        <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
        <form v-if="mode === 'rename'" class="channel-form" novalidate @submit.prevent="rename">
          <label for="rename-channel">New name</label>
          <input id="rename-channel" v-model="nameDraft" maxlength="40" :disabled="busy" autocomplete="off" />
          <div class="form-actions">
            <button type="submit" :disabled="busy || !nameDraft.trim()">Save name</button>
            <button type="button" class="secondary" :disabled="busy" @click="mode = 'none'">Cancel</button>
          </div>
        </form>
        <div v-if="mode === 'archive'" class="channel-form" role="group" aria-label="Archive this channel">
          <p>Archive “{{ current?.name }}”? It leaves the list and stops counting as unread. Its messages are kept.</p>
          <div class="form-actions">
            <button type="button" :disabled="busy" @click="archive">Yes, archive it</button>
            <button type="button" class="secondary" :disabled="busy" @click="mode = 'none'">Keep it</button>
          </div>
        </div>
        <TeamThread v-if="current" :key="current.id" :channel-id="current.id" :label="`Messages in ${current.name}`" />
      </section>
    </div>

    <section v-if="unread.summary?.records.length" class="panel" aria-labelledby="rec">
      <h2 id="rec">Unread comments on contacts</h2>
      <ul class="row-list">
        <li v-for="r in unread.summary.records" :key="r.organizationId">
          <span class="row-main">
            <router-link :to="{ name: 'admin-contact', params: { id: r.organizationId } }"><strong>{{ r.organizationName }}</strong></router-link>
          </span>
          <span class="tag tag-today">{{ r.unread }} unread</span>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.channels-layout { display: grid; grid-template-columns: minmax(180px, 240px) minmax(0, 1fr); gap: 16px; align-items: start; }
.channel-list h2, .channel-head h2 { margin-top: 0; }
.channel-nav { list-style: none; margin: 0 0 12px; padding: 0; display: grid; gap: 4px; }
.channel-btn {
  width: 100%; display: flex; justify-content: space-between; align-items: center; gap: 8px; text-align: left;
  background: transparent; color: var(--ink); border: 1px solid transparent; border-radius: 8px; padding: 8px 10px; min-height: 44px;
}
.channel-btn[aria-current='true'] { background: var(--navy); color: var(--white); }
.channel-name { overflow-wrap: anywhere; }
.channel-head { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 8px 12px; }
.channel-head h2 { margin: 0; overflow-wrap: anywhere; }
.channel-form { display: grid; gap: 8px; margin: 8px 0 12px; }
.form-actions { display: flex; flex-wrap: wrap; gap: 8px; }
@media (max-width: 720px) {
  .channels-layout { grid-template-columns: minmax(0, 1fr); }
}
</style>
