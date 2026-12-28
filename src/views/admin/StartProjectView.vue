<script setup lang="ts">
import { PROBLEMS } from '../../copy/problems';
import BaseBreadcrumb from '../../ui/BaseBreadcrumb.vue';
import BaseInput from '../../ui/BaseInput.vue';
import BaseSelect from '../../ui/BaseSelect.vue';
import BaseButton from '../../ui/BaseButton.vue';
// Start a project for a client that has none open: a restored client, or one that
// never came through the pipeline. Same steps and links as the Add client wizard.
import { computed, onMounted, reactive, ref } from 'vue';
import { useRouter } from 'vue-router';
import OptionalSteps from '../../components/OptionalSteps.vue';
import StepListEditor from '../../components/StepListEditor.vue';
import TemplatePicker from '../../components/TemplatePicker.vue';
import { adminApi, explain, LINK_SLOT_LABEL, type ClientPage, type LinkSlot, type SigningProvider, type StepItem, PROVIDER_LABEL } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { emptyLinks, LINK_HINT, makeLinkFor } from '../../lib/wizardLinks';
import PortalIcon from '../../components/PortalIcon.vue';

const props = defineProps<{ id: string }>();
const router = useRouter();
const page = ref<ClientPage | null>(null);
const steps = ref<StepItem[]>([]);
const kickoffDate = ref('');
/** Steps the default list marks off by default (such as the intake form): added only when ticked. */
const optionalSteps = ref<StepItem[]>([]);
const problem = ref('');
const busy = ref(false);
const form = reactive({
  projectName: '',
  approverPersonId: '',
  links: emptyLinks(),
  signingProvider: 'pandadoc' as SigningProvider,
});

const people = computed(() => page.value?.people.filter((p) => p.active) ?? []);
const linkSlots = computed(() => {
  const used = new Set(steps.value.map((s) => s.linkSlot).filter(Boolean) as LinkSlot[]);
  return (Object.keys(LINK_SLOT_LABEL) as LinkSlot[]).filter((s) => used.has(s));
});

onMounted(async () => {
  try {
    page.value = await adminApi.getClient(props.id);
    form.approverPersonId = page.value.people.find((p) => p.active)?.id ?? '';
    const all = (await adminApi.getDefaultSteps()).items;
    optionalSteps.value = all.filter((i) => i.startsOff);
    steps.value = all.filter((i) => !i.startsOff);
    const counter = await adminApi.signingCounter().catch(() => null);
    if (counter?.suggested) form.signingProvider = counter.suggested;
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code) : 'This page could not load. Please reload.';
  }
});

function isHttps(v: string) {
  if (!v.trim()) return true;
  try {
    return new URL(v.trim()).protocol === 'https:';
  } catch {
    return false;
  }
}

async function submit() {
  problem.value = '';
  if (!form.projectName.trim()) return void (problem.value = PROBLEMS.pleaseEnterTheProjectName);
  if (!form.approverPersonId) return void (problem.value = explain('approver_required'));
  for (const s of linkSlots.value) if (!isHttps(form.links[s])) return void (problem.value = `${LINK_SLOT_LABEL[s]} must start with https://`);
  if (steps.value.length === 0) return void (problem.value = PROBLEMS.keepAtLeastOneOnboarding);
  busy.value = true;
  try {
    const links: Partial<Record<LinkSlot, string>> = {};
    for (const s of linkSlots.value) if (form.links[s].trim()) links[s] = form.links[s].trim();
    await adminApi.startProject(props.id, {
      project: { name: form.projectName.trim() },
      approverPersonId: form.approverPersonId,
      links,
      signingProvider: form.signingProvider,
      kickoffDate: kickoffDate.value || undefined,
      steps: steps.value.map((s) => ({ ...s, title: s.title.trim(), link: s.link?.trim() || null })),
    });
    router.push({ name: 'organization-project', params: { id: props.id } });
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : explain('unknown');
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="record">
    <BaseBreadcrumb :items="[{ label: 'Clients', to: { name: 'admin' } }, { label: page?.organization.name ?? 'Client', to: { name: 'organization-project', params: { id: props.id } } }, { label: 'Start project' }]" />
    <h1>Start project<template v-if="page"> for {{ page.organization.name }}</template></h1>
    <p v-if="!page && !problem" role="status">Loading…</p>
    <form v-if="page" class="card" novalidate @submit.prevent="submit">
      <label for="sp-name">Project name</label>
      <BaseInput id="sp-name" v-model="form.projectName" maxlength="200" />

      <label for="sp-approver">Named approver</label>
      <BaseSelect id="sp-approver" v-model="form.approverPersonId">
        <option value="" disabled>Choose a person</option>
        <option v-for="p in people" :key="p.id" :value="p.id">{{ p.displayName || p.email }}</option>
      </BaseSelect>
      <p v-if="!people.length" class="hint">No one has portal access. Add a person on the client page first.</p>

      <template v-if="linkSlots.length">
        <h2>Links</h2>
        <p class="hint">These fill the matching steps. You can leave one empty and add it later.</p>
        <div v-for="s in linkSlots" :key="s">
          <label :for="`sp-link-${s}`">{{ LINK_SLOT_LABEL[s] }}</label>
          <div class="link-field">
            <BaseInput :id="`sp-link-${s}`" v-model="form.links[s]" type="url" inputmode="url" :aria-describedby="`sp-link-${s}-hint`" />
            <a v-if="makeLinkFor(s, form.signingProvider)" class="button-link secondary" :href="makeLinkFor(s, form.signingProvider)!.href" target="_blank" rel="noopener noreferrer">
              <PortalIcon name="external" />{{ makeLinkFor(s, form.signingProvider)!.label }}<span class="sr-only"> (opens in a new tab)</span>
            </a>
          </div>
          <p :id="`sp-link-${s}-hint`" class="hint">{{ LINK_HINT[s] }}</p>
        </div>
        <fieldset v-if="linkSlots.includes('agreement')" class="choice-group">
          <legend>Signing tool for the agreement</legend>
          <label v-for="(label, key) in PROVIDER_LABEL" :key="key">
            <input v-model="form.signingProvider" type="radio" name="sp-provider" :value="key" /> {{ label }}
          </label>
        </fieldset>
      </template>

      <h2>Onboarding steps</h2>
      <p class="hint">This project starts with a copy of your default steps. Changes here apply to this project only.</p>
      <OptionalSteps v-model="steps" :optional="optionalSteps" id-prefix="start-step" />
      <TemplatePicker id-prefix="start" v-model:kickoff="kickoffDate" @add="(items) => (steps = [...steps, ...items])" />
      <StepListEditor v-model="steps" id-prefix="start-step" show-links />

      <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
      <div class="row-actions">
        <BaseButton type="submit" :disabled="busy" icon="arrowRight">{{ busy ? 'Starting…' : 'Start project' }}</BaseButton>
        <router-link class="button-link secondary" :to="{ name: 'organization-project', params: { id: props.id } }">Cancel</router-link>
      </div>
    </form>
    <p v-else-if="problem" class="problem" role="alert">{{ problem }}</p>
  </div>
</template>

<style scoped>
.link-field { display: flex; flex-wrap: wrap; gap: .5rem; align-items: center; }
.link-field > :first-child { flex: 1 1 18rem; }
.link-field .button-link { margin: 0; }
</style>
