<script setup lang="ts">
// Settings, Templates: two sections. Project = one step list per service. Onboarding = the starting list every new
// client gets, plus named onboarding templates you can pick in the Add client and Start project setup.
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import DefaultStepsView from './DefaultStepsView.vue';
import ProjectTemplatesView from './ProjectTemplatesView.vue';

const route = useRoute();
const router = useRouter();
const section = computed<'project' | 'onboarding'>(() => (route.query.section === 'onboarding' ? 'onboarding' : 'project'));
const SECTIONS = [
  { key: 'project', label: 'Project' },
  { key: 'onboarding', label: 'Onboarding' },
] as const;
const go = (key: string) => router.replace({ name: 'admin-templates', query: key === 'project' ? {} : { section: key } });
</script>

<template>
  <div class="templates-page">
    <div class="template-sections" role="group" aria-label="Template sections">
      <button v-for="s in SECTIONS" :key="s.key" type="button" class="section-pill" :class="{ 'is-current': section === s.key }" :aria-pressed="section === s.key" @click="go(s.key)">{{ s.label }}</button>
    </div>
    <ProjectTemplatesView v-if="section === 'project'" stage="project" />
    <template v-else>
      <DefaultStepsView />
      <ProjectTemplatesView stage="onboarding" />
    </template>
  </div>
</template>

<style scoped>
.templates-page { text-align: left; }
.template-sections { display: flex; gap: .5rem; margin: 0 0 1.25rem; }
.section-pill { min-height: 44px; padding: 0 1.25rem; border-radius: 999px; border: 1px solid var(--line); background: var(--white); color: var(--navy); font-weight: 600; cursor: pointer; }
button.section-pill:hover:not(:disabled) { background: var(--white); color: var(--navy); border-color: var(--navy); }
.section-pill.is-current, button.section-pill.is-current:hover:not(:disabled) { background: var(--navy); color: var(--white); border-color: var(--navy); }
.section-pill:focus-visible { outline: 3px solid var(--navy); outline-offset: 2px; }
</style>
