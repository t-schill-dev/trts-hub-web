<script setup lang="ts">
import BaseInput from '../../ui/BaseInput.vue';
import BaseTextarea from '../../ui/BaseTextarea.vue';
import BaseButton from '../../ui/BaseButton.vue';
// Project templates: one step list per service. Each step has a due window in days after the kickoff date.
// Applying a template copies its steps into a project, so changing a template never changes a project that
// already has them. Sits next to the default onboarding steps (same step editor, same save pattern).
import { computed, nextTick, onMounted, ref } from 'vue';
import StepListEditor from '../../components/StepListEditor.vue';
import { adminApi, explain, formatDateTime, type StepItem } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { useSession } from '../../stores/session';

const props = withDefaults(defineProps<{ stage?: 'project' | 'onboarding' }>(), { stage: 'project' });
const isOnboarding = computed(() => props.stage === 'onboarding');
const session = useSession();
const list = ref<{ id: string; service: string; description: string; stepCount: number; updatedAt: string }[] | null>(null);
/** null = nothing open; 'new' = a template being made; otherwise the open template's id. */
const openId = ref<string | null>(null);
const service = ref('');
const description = ref('');
const items = ref<StepItem[]>([]);
const updatedAt = ref<string | null>(null);
const notice = ref<{ ok: boolean; text: string } | null>(null);
const busy = ref(false);
const editor = ref<InstanceType<typeof StepListEditor> | null>(null);
const canEdit = computed(() => session.isOwner);

async function loadList() {
  try {
    list.value = await adminApi.templates(props.stage);
  } catch (e) {
    list.value = [];
    notice.value = { ok: false, text: explain(e instanceof ApiError ? e.code : 'unknown') };
  }
}
onMounted(loadList);

function blank(): StepItem {
  return { type: 'info', forWhom: 'client_team', title: '', body: '', link: null, linkSlot: null, reminderDaysBefore: 2, dueDayOffset: 0 };
}
function startNew() {
  openId.value = 'new';
  service.value = '';
  description.value = '';
  items.value = [blank()];
  updatedAt.value = null;
  notice.value = null;
}
async function open(id: string, keepNotice = false) {
  if (!keepNotice) notice.value = null;
  try {
    const t = await adminApi.template(id);
    openId.value = id;
    service.value = t.service;
    description.value = t.description;
    items.value = t.items.map((i) => ({ ...i }));
    updatedAt.value = t.updatedAt;
  } catch (e) {
    notice.value = { ok: false, text: explain(e instanceof ApiError ? e.code : 'unknown') };
  }
}

async function save() {
  if (!service.value.trim()) return void (notice.value = { ok: false, text: 'Give the template a name.' });
  const missing = items.value.findIndex((s) => !s.title.trim());
  if (missing >= 0) return void (notice.value = { ok: false, text: `Step ${missing + 1} needs a title.` });
  busy.value = true;
  notice.value = null;
  const body = {
    service: service.value.trim(),
    ...(openId.value === 'new' ? { stage: props.stage } : {}),
    description: description.value.trim(),
    items: items.value.map((s) => ({ ...s, title: s.title.trim() })),
  };
  try {
    if (openId.value === 'new') openId.value = (await adminApi.createTemplate(body)).id;
    else await adminApi.saveTemplate(openId.value!, body);
    notice.value = { ok: true, text: 'Saved. Projects that already have steps from this template do not change.' };
    await loadList();
    await open(openId.value!, true);
    await nextTick();
    editor.value?.collapseAll();
  } catch (e) {
    notice.value = { ok: false, text: e instanceof ApiError ? explain(e.code, e.field) : explain('unknown') };
  } finally {
    busy.value = false;
  }
}

async function remove() {
  if (!openId.value || openId.value === 'new') return;
  busy.value = true;
  try {
    await adminApi.deleteTemplate(openId.value);
    openId.value = null;
    notice.value = { ok: true, text: 'Template removed. Projects that used it keep their steps.' };
    await loadList();
  } catch (e) {
    notice.value = { ok: false, text: e instanceof ApiError ? explain(e.code) : explain('unknown') };
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="record">
    <h2>{{ isOnboarding ? 'Onboarding templates' : 'Project templates' }}</h2>
    <p class="record-sub">{{ isOnboarding ? 'Named lists of onboarding steps, such as a short start for a returning client. Pick one in the Add client or Start project setup; the steps are copied there and can still be changed.' : 'One step list for each service. Pick one in the Add client or Start project setup; the steps are copied and their due dates are counted from the kickoff date.' }}</p>
    <section class="card" aria-labelledby="tpl-list">
      <h3 id="tpl-list">Templates</h3>
      <p v-if="list === null" role="status">Loading…</p>
      <div v-else-if="list.length" class="data-wrap">
        <table class="data-table templates-table">
          <caption class="sr-only">Project templates. Select a name to open it.</caption>
          <thead>
            <tr><th scope="col">Name</th><th scope="col">What it covers</th><th scope="col" class="num">Tasks</th><th scope="col">Updated</th></tr>
          </thead>
          <tbody>
            <tr v-for="t in list" :key="t.id" class="row-link" :class="{ 'is-open': openId === t.id }" @click="open(t.id)">
              <th scope="row">
                <a class="name-link" href="#tpl-edit" :aria-current="openId === t.id ? 'true' : undefined" @click.prevent.stop="open(t.id)">{{ t.service }}</a>
              </th>
              <td class="cell-sub">{{ t.description || 'No description' }}</td>
              <td class="num">{{ t.stepCount }}</td>
              <td>{{ formatDateTime(t.updatedAt) }}</td>
            </tr>
          </tbody>
        </table>
      </div>
      <p v-if="list && list.length === 0" class="hint">No templates yet.</p>
      <BaseButton v-if="canEdit" type="button" variant="secondary" icon="plus" @click="startNew">New template</BaseButton>
      <p v-else class="hint">Only the owner can change templates.</p>
    </section>

    <section v-if="openId" class="card" aria-labelledby="tpl-edit">
      <h3 id="tpl-edit">{{ openId === 'new' ? 'New template' : service }}</h3>
      <p v-if="updatedAt" class="hint">Last saved {{ formatDateTime(updatedAt) }}</p>
      <form novalidate @submit.prevent="save">
        <fieldset :disabled="!canEdit">
          <label for="tpl-service">{{ isOnboarding ? 'Name' : 'Service' }}</label>
          <BaseInput id="tpl-service" v-model="service" maxlength="80" />
          <label for="tpl-description">What it covers (for you)</label>
          <BaseTextarea id="tpl-description" v-model="description" maxlength="1000" rows="2" />
          <StepListEditor ref="editor" v-model="items" id-prefix="tpl-step" due-days />
        </fieldset>
        <p v-if="notice" :class="notice.ok ? 'ok' : 'problem'" role="status">{{ notice.text }}</p>
        <div v-if="canEdit" class="row-actions">
          <BaseButton type="submit" :disabled="busy" icon="check">Save template</BaseButton>
          <BaseButton v-if="openId !== 'new'" type="button" variant="danger" icon="trash" :disabled="busy" @click="remove">Remove template</BaseButton>
        </div>
      </form>
    </section>
    <p v-else-if="notice" :class="notice.ok ? 'ok' : 'problem'" role="status">{{ notice.text }}</p>
  </div>
</template>
