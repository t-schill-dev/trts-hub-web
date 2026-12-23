<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
// Settings > Email signatures (owner only). The signature goes under a message when you press Send in Email. Each one
// has a version for the mail (HTML) and a plain-text version for mail apps that show no formatting.
import { computed, onMounted, ref } from 'vue';
import BaseButton from '../../ui/BaseButton.vue';
import { adminApi, explain } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { useSession } from '../../stores/session';
import type { MailSignature } from '../../contract';

const session = useSession();
const items = ref<MailSignature[]>([]);
const loaded = ref(false);
const openKey = ref('');
const name = ref('');
const html = ref('');
const plain = ref('');
const problem = ref('');
const saved = ref(false);
const busy = ref(false);

async function load() {
  try {
    items.value = await adminApi.mailSignatures();
    if (!openKey.value && items.value[0]) pick(items.value.find((s) => s.key === 'general') ?? items.value[0]);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'The signatures did not load. Please try again.';
  }
  loaded.value = true;
}
onMounted(() => {
  if (session.isOwner) void load();
});

function pick(s: MailSignature) {
  openKey.value = s.key;
  name.value = s.name;
  html.value = s.html;
  plain.value = s.plain;
  problem.value = '';
  saved.value = false;
}
const current = computed(() => items.value.find((s) => s.key === openKey.value) ?? null);
const dirty = computed(() => !!current.value && (name.value !== current.value.name || html.value !== current.value.html || plain.value !== current.value.plain));
const ready = computed(() => name.value.trim() !== '' && html.value.trim() !== '' && plain.value.trim() !== '');
// The preview is its own small page, so a pasted style or script cannot touch the hub.
const frame = computed(() => `<!doctype html><meta charset="utf-8"><base target="_blank"><body style="margin:12px;background:#fff">${html.value}`);

async function save() {
  if (!ready.value || busy.value) return;
  busy.value = true;
  problem.value = '';
  saved.value = false;
  try {
    await adminApi.mailSaveSignature(openKey.value, { name: name.value, html: html.value, plain: plain.value });
    await load();
    const again = items.value.find((s) => s.key === openKey.value);
    if (again) pick(again);
    saved.value = true;
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <p v-if="!session.isOwner" class="note">Only the owner can change email signatures.</p>
  <section v-else class="sigs" aria-label="Email signatures">
    <p class="note">A signature goes under your message when you press Send in Email. You pick which one in the message window.</p>
    <p v-if="loaded && !items.length && !problem" class="note">No signatures yet.</p>
    <ul v-if="items.length" class="tabs" aria-label="Signatures">
      <li v-for="s in items" :key="s.key">
        <button type="button" :aria-current="s.key === openKey ? 'true' : undefined" @click="pick(s)">{{ s.name }}</button>
      </li>
    </ul>
    <form v-if="current" @submit.prevent="save">
      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      <p v-if="saved" class="note" role="status">Saved.</p>
      <div class="field"><label for="sig-name">Name (only you see this)</label><input id="sig-name" v-model="name" type="text" maxlength="60" /></div>
      <div class="field"><label for="sig-html">Signature in the mail (HTML)</label><textarea id="sig-html" v-model="html" maxlength="8000" rows="9"></textarea></div>
      <div class="field"><label for="sig-plain">Plain-text version</label><textarea id="sig-plain" v-model="plain" maxlength="2000" rows="6"></textarea></div>
      <h2 class="h">Preview</h2>
      <iframe class="preview" title="Signature preview" sandbox="" :srcdoc="frame"></iframe>
      <p class="note">Pictures need a public web address, so the signatures use none.</p>
      <BaseButton type="submit" :disabled="!dirty || !ready || busy">{{ busy ? 'Saving…' : 'Save signature' }}</BaseButton>
    </form>
  </section>
</template>

<style scoped>
.tabs { display: flex; gap: .5rem; list-style: none; padding: 0; margin: 0 0 1rem; }
.tabs button { margin: 0; }
.tabs button[aria-current='true'] { outline: 2px solid currentColor; }
.field { display: grid; gap: .25rem; margin: 0 0 .75rem; }
.field label { font-weight: 600; font-size: .9em; }
.field textarea, .field input { width: 100%; box-sizing: border-box; font: inherit; }
.field textarea { resize: vertical; font-family: ui-monospace, monospace; font-size: .85em; }
.h { font-size: 1rem; margin: 1rem 0 .25rem; }
.preview { width: 100%; min-height: 11rem; border: 1px solid #ccd; background: #fff; border-radius: .5rem; }
</style>
