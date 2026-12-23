<script setup lang="ts">
import { PROBLEMS } from '../copy/problems';
// Templates (owner only). They are kept in the hub: Gmail has no templates feature that another app can read. Same
// layout as the inbox: the list on the left (grouped by stage), the open template on the right. "Use" opens a new
// message with the subject and text filled in; [BRACKETS] are for you to fill in before you send.
import { computed, onMounted, ref } from 'vue';
import './mailPanes.css';
import BaseButton from '../ui/BaseButton.vue';
import { adminApi, explain } from '../lib/adminApi';
import { ApiError } from '../lib/api';
import type { MailTemplate } from '../contract';

defineProps<{ canUse: boolean }>();
const emit = defineEmits<{ use: [subject: string, body: string] }>();

const items = ref<MailTemplate[]>([]);
const loaded = ref(false);
const openId = ref<string | 'new' | null>(null);
const name = ref('');
const category = ref('');
const subject = ref('');
const body = ref('');
const problem = ref('');
const busy = ref(false);
const confirmDelete = ref(false);
// Copy works without a mailbox: subject, a blank line, then the text.
const copied = ref(false);
async function copyText() {
  try {
    await navigator.clipboard.writeText(subject.value ? `${subject.value}\n\n${body.value}` : body.value);
    copied.value = true;
    setTimeout(() => (copied.value = false), 2500);
  } catch {
    /* The browser refused; nothing was copied. */
  }
}

async function load() {
  try {
    items.value = await adminApi.mailTemplates();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'The templates did not load. Please try again.';
  }
  loaded.value = true;
}
onMounted(load);

const groups = computed(() => {
  const by = new Map<string, MailTemplate[]>();
  for (const t of items.value) by.set(t.category, [...(by.get(t.category) ?? []), t]);
  return [...by.entries()];
});
const current = computed(() => items.value.find((t) => t.id === openId.value) ?? null);
const editing = computed(() => openId.value !== null);
function open(t: MailTemplate) {
  openId.value = t.id;
  name.value = t.name;
  category.value = t.category;
  subject.value = t.subject;
  body.value = t.body;
  problem.value = '';
  confirmDelete.value = false;
}
function startNew() {
  openId.value = 'new';
  name.value = '';
  category.value = '';
  subject.value = '';
  body.value = '';
  problem.value = '';
  confirmDelete.value = false;
}
const dirty = computed(() => openId.value === 'new' || (!!current.value && (name.value !== current.value.name || category.value !== current.value.category || subject.value !== current.value.subject || body.value !== current.value.body)));
const ready = computed(() => name.value.trim() !== '' && body.value.trim() !== '');

async function save() {
  if (!ready.value || busy.value) return;
  busy.value = true;
  problem.value = '';
  try {
    const r = await adminApi.mailSaveTemplate({ name: name.value, category: category.value || 'Other', subject: subject.value, body: body.value }, openId.value === 'new' ? undefined : (openId.value ?? undefined));
    await load();
    const saved = items.value.find((t) => t.id === r.id);
    if (saved) open(saved);
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.saveFailed;
  } finally {
    busy.value = false;
  }
}
async function remove() {
  if (!current.value) return;
  busy.value = true;
  try {
    await adminApi.mailDeleteTemplate(current.value.id);
    openId.value = null;
    await load();
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : PROBLEMS.deleteFailed;
  } finally {
    busy.value = false;
    confirmDelete.value = false;
  }
}
</script>

<template>
  <section class="templates" aria-label="Templates">
    <div class="mp-panes" :class="{ 'has-open': editing }">
      <section class="mp-pane mp-list-pane" aria-label="Template list">
        <div class="mp-toolbar mp-head">
          <span>Templates</span>
          <BaseButton type="button" variant="secondary" icon-only icon="plus" class="mp-gap" title="New template" @click="startNew">New template</BaseButton>
        </div>
        <p v-if="loaded && !items.length" class="mp-empty">No templates yet. Press the plus to add one.</p>
        <template v-for="[group, list] in groups" :key="group">
          <p class="mp-group">{{ group }}</p>
          <ul class="mp-list">
            <li v-for="t in list" :key="t.id" class="mp-row" :class="{ open: t.id === openId }">
              <button type="button" class="mp-pick" :aria-current="t.id === openId ? 'true' : undefined" @click="open(t)">
                <span class="mp-title">{{ t.name }}</span>
                <span class="mp-sub">{{ t.subject || t.body.slice(0, 60) }}</span>
              </button>
            </li>
          </ul>
        </template>
      </section>
      <section class="mp-pane mp-reading" aria-label="Template">
        <article v-if="editing">
          <div class="mp-toolbar" role="toolbar" aria-label="Template actions">
            <BaseButton type="button" variant="secondary" icon-only icon="arrowLeft" class="mp-back" title="Back to the list" @click="openId = null">Back to the list</BaseButton>
            <BaseButton type="button" icon-only icon="send" :disabled="!canUse || openId === 'new' || dirty" :title="canUse ? (dirty ? 'Save first, then use it' : 'Use in a new message') : 'Connect the mailbox to use templates'" @click="emit('use', subject, body)">Use in a new message</BaseButton>
            <BaseButton type="button" variant="secondary" icon-only icon="copy" :disabled="!body && !subject" title="Copy the subject and text" @click="copyText">Copy the subject and text</BaseButton>
            <BaseButton type="button" variant="secondary" icon-only icon="save" :disabled="!dirty || !ready || busy" title="Save template" @click="save">Save template</BaseButton>
            <BaseButton v-if="openId !== 'new' && !confirmDelete" type="button" variant="secondary" icon-only icon="trash" class="mp-gap" title="Delete template" @click="confirmDelete = true">Delete template</BaseButton>
            <span v-if="copied" class="mp-note" role="status">Copied</span>
            <template v-if="confirmDelete">
              <span class="mp-note mp-gap">Delete this template?</span>
              <BaseButton type="button" variant="danger" icon-only icon="check" :disabled="busy" title="Yes, delete it" @click="remove">Yes, delete it</BaseButton>
              <BaseButton type="button" variant="secondary" icon-only icon="close" title="Keep it" @click="confirmDelete = false">Keep it</BaseButton>
            </template>
          </div>
          <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
          <div class="mp-field"><label for="tpl-name">Name</label><input id="tpl-name" v-model="name" type="text" maxlength="120" /></div>
          <div class="mp-field"><label for="tpl-cat">Group</label><input id="tpl-cat" v-model="category" type="text" maxlength="60" placeholder="For example: 2 Contacted" /></div>
          <div class="mp-field"><label for="tpl-subject">Subject</label><input id="tpl-subject" v-model="subject" type="text" maxlength="300" /></div>
          <div class="mp-field"><label for="tpl-body">Message</label><textarea id="tpl-body" v-model="body" maxlength="8000"></textarea></div>
          <p class="mp-note">Put anything you fill in by hand in [SQUARE BRACKETS], like [NAME] or [ORG]. The message window warns you if one is left. Templates live in the hub, not in Gmail.</p>
        </article>
        <p v-else class="mp-empty">Select a template to read or change it, or press the plus to add one.</p>
      </section>
    </div>
  </section>
</template>

<style scoped>
.mp-group { margin: .75rem .75rem .25rem; font-size: .8em; font-weight: 700; letter-spacing: .04em; text-transform: uppercase; opacity: .65; }
</style>
