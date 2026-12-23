<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
import BaseInput from '../../ui/BaseInput.vue';
import BaseTextarea from '../../ui/BaseTextarea.vue';
import BaseButton from '../../ui/BaseButton.vue';
import { computed, nextTick, onMounted, reactive, ref } from 'vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import type { MarketingAccount, MarketingPlatform } from '../../contract';
import { useSession } from '../../stores/session';
import '../../preview/preview.css';

const session = useSession();
const accounts = ref<MarketingAccount[]>([]);
const loading = ref(true);
const problem = ref('');
const saved = ref('');

const SLOTS: { platform: MarketingPlatform; title: string; hint: string }[] = [
  { platform: 'instagram', title: 'Instagram', hint: 'A Business or Creator account.' },
  { platform: 'facebook', title: 'Facebook Page', hint: 'The business Page, not a personal profile.' },
  { platform: 'linkedin_profile', title: 'LinkedIn profile', hint: 'Your own profile.' },
  { platform: 'linkedin_company', title: 'LinkedIn company page', hint: 'The page for the business.' },
];
const others = computed(() => accounts.value.filter((a) => a.platform === 'other'));
const forSlot = (p: MarketingPlatform) => accounts.value.find((a) => a.platform === p) ?? null;

async function load() {
  try {
    accounts.value = await adminApi.marketingAccounts();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the accounts. Please reload.';
  } finally {
    loading.value = false;
  }
}
onMounted(load);

// One edit form at a time, keyed by a slot name ("instagram", ..., or "other:<id>" / "other:new").
const editing = ref('');
const f = reactive({ name: '', handle: '', url: '', manager: '', note: '' });
const busy = ref(false);
async function edit(key: string, a: MarketingAccount | null) {
  editing.value = key; problem.value = ''; saved.value = '';
  f.name = a?.name ?? ''; f.handle = a?.handle ?? ''; f.url = a?.url ?? ''; f.manager = a?.manager ?? ''; f.note = a?.note ?? '';
  await nextTick();
  document.getElementById('mk-handle')?.focus();
}
async function save(platform: MarketingPlatform, id: string | null) {
  if (platform === 'other' && !f.name.trim()) { problem.value = 'Give the account a name, for example YouTube.'; return; }
  if (f.url.trim() && !/^https:\/\//i.test(f.url.trim())) { problem.value = 'A link must start with https://'; return; }
  busy.value = true; problem.value = '';
  try {
    await adminApi.marketingSaveAccount(id, { platform, name: f.name, handle: f.handle, url: f.url, manager: f.manager, note: f.note });
    editing.value = '';
    saved.value = 'Saved.';
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.weCouldNotSaveThat;
  } finally {
    busy.value = false;
  }
}
async function remove(a: MarketingAccount) {
  busy.value = true; problem.value = '';
  try {
    await adminApi.marketingRemoveAccount(a.id);
    editing.value = '';
    saved.value = 'Removed.';
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not remove that. Please try again.';
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Marketing</h1>
      <p class="lead-line">Your social accounts in one list. Nothing here connects to Instagram, Facebook or LinkedIn yet, so every account says not connected.</p>
    </div>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <p v-if="saved" class="ok" role="status">{{ saved }}</p>
  <p v-if="loading" role="status">Loading the accounts…</p>
  <section v-else aria-labelledby="accounts-h">
    <h2 id="accounts-h">Accounts</h2>
    <p v-if="!session.isOwner" class="hint">You can read this list. Only the owner can change it.</p>
    <ul class="mk-list">
      <li v-for="s in SLOTS" :key="s.platform" class="mk-card">
        <div class="mk-head">
          <h3>{{ s.title }}</h3>
          <span class="tag">Not connected</span>
        </div>
        <template v-if="forSlot(s.platform) && editing !== s.platform">
          <dl class="mk-fields">
            <div v-if="forSlot(s.platform)!.handle"><dt>Handle</dt><dd>{{ forSlot(s.platform)!.handle }}</dd></div>
            <div v-if="forSlot(s.platform)!.url"><dt>Link</dt><dd><a :href="forSlot(s.platform)!.url!" target="_blank" rel="noopener">{{ forSlot(s.platform)!.url }}<span class="sr-only"> (opens in a new tab)</span></a></dd></div>
            <div v-if="forSlot(s.platform)!.manager"><dt>Managed by</dt><dd>{{ forSlot(s.platform)!.manager }}</dd></div>
            <div v-if="forSlot(s.platform)!.note"><dt>Note</dt><dd>{{ forSlot(s.platform)!.note }}</dd></div>
          </dl>
          <div v-if="session.isOwner" class="row-actions">
            <BaseButton type="button" variant="secondary" @click="edit(s.platform, forSlot(s.platform))" icon="pencil" icon-only :title="`Edit ${s.title}`">Edit<span class="sr-only"> {{ s.title }}</span></BaseButton>
            <BaseButton type="button" variant="secondary" :disabled="busy" @click="remove(forSlot(s.platform)!)" icon="trash" icon-only :title="`Remove ${s.title}`">Remove<span class="sr-only"> {{ s.title }}</span></BaseButton>
          </div>
        </template>
        <template v-else-if="editing !== s.platform">
          <p class="hint">{{ s.hint }} Not added yet.</p>
          <BaseButton v-if="session.isOwner" type="button" @click="edit(s.platform, null)" icon="plus">Add {{ s.title }}</BaseButton>
        </template>
        <form v-if="editing === s.platform" class="mk-form" @submit.prevent="save(s.platform, forSlot(s.platform)?.id ?? null)">
          <label for="mk-handle">Handle or name</label>
          <BaseInput id="mk-handle" v-model="f.handle" maxlength="100" />
          <label for="mk-url">Link (https://)</label>
          <BaseInput id="mk-url" v-model="f.url" type="url" maxlength="500" inputmode="url" />
          <label for="mk-manager">Managed by</label>
          <BaseInput id="mk-manager" v-model="f.manager" maxlength="100" />
          <label for="mk-note">Note</label>
          <BaseTextarea id="mk-note" v-model="f.note" maxlength="1000" rows="3" />
          <div class="row-actions">
            <BaseButton type="submit" :disabled="busy" icon="check">{{ busy ? 'Saving…' : 'Save changes' }}</BaseButton>
            <BaseButton type="button" variant="secondary" @click="editing = ''" icon="close">Cancel</BaseButton>
          </div>
        </form>
      </li>

      <li v-for="a in others" :key="a.id" class="mk-card">
        <div class="mk-head"><h3>{{ a.name }}</h3><span class="tag">Not connected</span></div>
        <template v-if="editing !== `other:${a.id}`">
          <dl class="mk-fields">
            <div v-if="a.handle"><dt>Handle</dt><dd>{{ a.handle }}</dd></div>
            <div v-if="a.url"><dt>Link</dt><dd><a :href="a.url" target="_blank" rel="noopener">{{ a.url }}<span class="sr-only"> (opens in a new tab)</span></a></dd></div>
            <div v-if="a.manager"><dt>Managed by</dt><dd>{{ a.manager }}</dd></div>
            <div v-if="a.note"><dt>Note</dt><dd>{{ a.note }}</dd></div>
          </dl>
          <div v-if="session.isOwner" class="row-actions">
            <BaseButton type="button" variant="secondary" @click="edit(`other:${a.id}`, a)" icon="pencil" icon-only :title="`Edit ${a.name}`">Edit<span class="sr-only"> {{ a.name }}</span></BaseButton>
            <BaseButton type="button" variant="secondary" :disabled="busy" @click="remove(a)" icon="trash" icon-only :title="`Remove ${a.name}`">Remove<span class="sr-only"> {{ a.name }}</span></BaseButton>
          </div>
        </template>
        <form v-else class="mk-form" @submit.prevent="save('other', a.id)">
          <label for="mk-name">Account name</label>
          <BaseInput id="mk-name" v-model="f.name" maxlength="80" required />
          <label for="mk-handle">Handle</label>
          <BaseInput id="mk-handle" v-model="f.handle" maxlength="100" />
          <label for="mk-url">Link (https://)</label>
          <BaseInput id="mk-url" v-model="f.url" type="url" maxlength="500" inputmode="url" />
          <label for="mk-manager">Managed by</label>
          <BaseInput id="mk-manager" v-model="f.manager" maxlength="100" />
          <label for="mk-note">Note</label>
          <BaseTextarea id="mk-note" v-model="f.note" maxlength="1000" rows="3" />
          <div class="row-actions">
            <BaseButton type="submit" :disabled="busy" icon="check">{{ busy ? 'Saving…' : 'Save changes' }}</BaseButton>
            <BaseButton type="button" variant="secondary" @click="editing = ''" icon="close">Cancel</BaseButton>
          </div>
        </form>
      </li>

      <li v-if="session.isOwner" class="mk-card">
        <div class="mk-head"><h3>Other account</h3></div>
        <template v-if="editing !== 'other:new'">
          <p class="hint">YouTube, TikTok, a podcast or any other link.</p>
          <BaseButton type="button" @click="edit('other:new', null)" icon="plus">Add account</BaseButton>
        </template>
        <form v-else class="mk-form" @submit.prevent="save('other', null)">
          <label for="mk-name">Account name</label>
          <BaseInput id="mk-name" v-model="f.name" maxlength="80" required />
          <label for="mk-handle">Handle</label>
          <BaseInput id="mk-handle" v-model="f.handle" maxlength="100" />
          <label for="mk-url">Link (https://)</label>
          <BaseInput id="mk-url" v-model="f.url" type="url" maxlength="500" inputmode="url" />
          <label for="mk-manager">Managed by</label>
          <BaseInput id="mk-manager" v-model="f.manager" maxlength="100" />
          <label for="mk-note">Note</label>
          <BaseTextarea id="mk-note" v-model="f.note" maxlength="1000" rows="3" />
          <div class="row-actions">
            <BaseButton type="submit" :disabled="busy" icon="check">{{ busy ? 'Saving…' : 'Save changes' }}</BaseButton>
            <BaseButton type="button" variant="secondary" @click="editing = ''" icon="close">Cancel</BaseButton>
          </div>
        </form>
      </li>
    </ul>
    <p class="hint">Connecting these accounts to read numbers comes later, after a small test with each platform.</p>
  </section>
</template>

<style scoped>
.mk-list { list-style: none; margin: 0; padding: 0; display: grid; grid-template-columns: repeat(auto-fill, minmax(20rem, 1fr)); gap: 1rem; }
.mk-card { border: 1px solid var(--sand-edge); border-radius: var(--radius-input); padding: 1rem; background: #fff; display: flex; flex-direction: column; gap: 0.5rem; }
.mk-head { display: flex; justify-content: space-between; align-items: center; gap: 0.5rem; }
.mk-head h3 { margin: 0; }
.mk-fields { margin: 0; display: grid; gap: 0.25rem; }
.mk-fields div { display: flex; gap: 0.5rem; }
.mk-fields dt { font-weight: 600; min-width: 6rem; }
.mk-fields dd { margin: 0; overflow-wrap: anywhere; }
</style>
