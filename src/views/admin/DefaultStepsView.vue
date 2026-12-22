<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
import BaseButton from '../../ui/BaseButton.vue';
// The default onboarding step list. Each new client starts with a copy;
// changing it never changes clients that already exist.
import { nextTick, onMounted, ref } from 'vue';
import StepListEditor from '../../components/StepListEditor.vue';
import { adminApi, explain, formatDateTime, type StepItem } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';

const items = ref<StepItem[] | null>(null);
const updatedAt = ref<string | null>(null);
const notice = ref<{ ok: boolean; text: string } | null>(null);
const busy = ref(false);
const editor = ref<InstanceType<typeof StepListEditor> | null>(null);

async function load() {
  try {
    const t = await adminApi.getDefaultSteps();
    items.value = t.items;
    updatedAt.value = t.updatedAt;
  } catch (e) {
    notice.value = { ok: false, text: explain(e instanceof ApiError ? e.code : 'unknown') };
  }
}
onMounted(load);

async function save() {
  if (!items.value) return;
  const missing = items.value.findIndex((s) => !s.title.trim());
  if (missing >= 0) {
    notice.value = { ok: false, text: `Step ${missing + 1} needs a title.` };
    return;
  }
  busy.value = true;
  notice.value = null;
  try {
    await adminApi.saveDefaultSteps(items.value.map((s) => ({ ...s, title: s.title.trim() })));
    notice.value = { ok: true, text: 'Saved. New clients start with this list.' };
    await load();
    await nextTick();
    editor.value?.collapseAll();
  } catch (e) {
    notice.value = { ok: false, text: e instanceof ApiError ? explain(e.code, e.field) : explain('unknown') };
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="record">
    <h2>Default onboarding steps</h2>
    <p class="record-sub">Each new client starts with a copy of this list. Changing it does not change clients you already added.</p>
    <p v-if="updatedAt" class="hint">Last saved {{ formatDateTime(updatedAt) }}</p>
  <section class="card">
    <p v-if="items === null && !notice" role="status">Loading…</p>
    <form v-if="items" novalidate @submit.prevent="save">
      <StepListEditor ref="editor" v-model="items" id-prefix="default-step" template />
      <p v-if="notice" :class="notice.ok ? 'ok' : 'problem'" role="status">{{ notice.text }}</p>
      <BaseButton type="submit" :disabled="busy" icon="check">Save default steps</BaseButton>
    </form>
    <p v-else-if="notice" class="problem" role="alert">{{ notice.text }}</p>
  </section>
  </div>
</template>
