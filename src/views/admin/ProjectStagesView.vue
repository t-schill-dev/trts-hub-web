<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
import BaseButton from '../../ui/BaseButton.vue';
import '../../preview/preview.css';
// Project stages: every open client project, grouped by the phase the client
// sees in their portal (Onboarding, Project, Wrap-up), with who has the ball.
// Read live from the same steps and phase as the client's portal; nothing is
// copied. Steps are changed on the client page. Each client can be opened to
// show "What the client sees now", loaded only when opened.
import { computed, onMounted, ref } from 'vue';
import { adminApi, explain, type ClientSummary } from '../../lib/adminApi';
import { ApiError } from '../../lib/api';
import { PHASES } from '../../copy/client';
import { portalStageText } from '../../lib/crm';
import { formatDate } from '../../lib/format';
import ClientStageMirror from '../../components/ClientStageMirror.vue';

const clients = ref<ClientSummary[] | null>(null);
const problem = ref('');
const opened = ref<Record<string, boolean>>({});

onMounted(async () => {
  try {
    clients.value = (await adminApi.listClients()).filter((c) => !c.archivedAt && c.status !== 'closed');
  } catch (e) {
    problem.value = e instanceof ApiError ? explain(e.code, e.field) : 'We could not load the projects. Please reload.';
  }
});

/** Not sent yet first (nothing for the client yet), then the phases in order. */
const groups = computed(() => {
  const all = clients.value ?? [];
  return [
    { key: 'draft', label: 'Portal not sent yet', tone: 'later', rows: all.filter((c) => c.status === 'draft') },
    ...PHASES.map((p) => ({ key: p.key, label: p.label, tone: p.key === 'onboarding' ? 'waiting' : p.key === 'project' ? 'working' : 'done', rows: all.filter((c) => c.status !== 'draft' && c.phase === p.key) })),
    { key: 'none', label: 'No open project', tone: 'later', rows: all.filter((c) => c.status !== 'draft' && !c.phase) },
  ].filter((g) => g.rows.length || PHASES.some((p) => p.key === g.key));
});
// One hue for "waiting on you" (the accent) and a neutral for "waiting on the client". The words always say which.
const ballTone = (c: ClientSummary) => (!c.phase ? 'later' : c.overdueSteps ? 'overdue' : c.waitingOn === 'owner' ? 'you' : c.waitingOn === 'client' ? 'later' : 'done');
</script>

<template>
  <div class="record">
    <header class="page-head">
      <div>
        <h1>Project stages</h1>
        <p class="lead-line">Every client project, by the phase the client sees in their portal. Change steps on the client page; this page and their portal follow.</p>
      </div>
    </header>

    <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
    <p v-else-if="!clients" role="status">Loading…</p>
    <p v-else-if="!clients.length" class="note">No client projects yet. Invite a won lead to the portal from the Pipeline to start one.</p>

    <template v-else>
      <section v-for="g in groups" :key="g.key" class="stage-section" :class="`tone-${g.tone}`" :aria-labelledby="`ph-${g.key}`">
        <h2 :id="`ph-${g.key}`">{{ g.label }} <span class="stage-count">{{ g.rows.length }}</span></h2>
        <p v-if="!g.rows.length" class="hint">Nothing here.</p>
        <ul v-else class="stage-rows">
          <li v-for="c in g.rows" :key="c.id" class="stage-row project-row">
            <div class="stage-main">
              <span class="client-name">
                <router-link :to="{ name: 'admin-client', params: { id: c.id } }">{{ c.name }}</router-link>
                <span v-if="c.overdueSteps > 0" class="tag tag-overdue">{{ c.overdueSteps }} late</span>
              </span>
              <span class="row-sub">{{ c.projectName ?? 'No open project' }}{{ c.lastClientSignIn ? ` · last signed in ${formatDate(c.lastClientSignIn)}` : '' }}</span>
              <span v-if="g.key !== 'draft'"><span class="tag" :class="`tag-${ballTone(c)}`">{{ portalStageText(c) }}</span></span>
            </div>
            <dl class="stage-stats">
              <div class="stat"><dt>People</dt><dd>{{ c.peopleActive }}<span class="sr-only"> of {{ c.peopleLimit }}</span></dd></div>
              <div class="stat"><dt>Sign-ins this month</dt><dd>{{ c.signInsThisMonth }}</dd></div>
              <div class="stat"><dt>Open steps</dt><dd>{{ c.openSteps }}</dd></div>
            </dl>
            <div class="stage-action">
              <BaseButton type="button" variant="secondary" icon-only icon="eye" :aria-expanded="!!opened[c.id]" :title="opened[c.id] ? 'Hide what the client sees' : 'What the client sees'" @click="opened[c.id] = !opened[c.id]">
                {{ opened[c.id] ? 'Hide what the client sees' : 'What the client sees' }}: {{ c.name }}
              </BaseButton>
              <router-link class="button-link secondary icon-only" title="Open the steps" :to="{ name: 'admin-client', params: { id: c.id } }">
                <PortalIcon name="arrowRight" /><span class="sr-only">Open the steps for {{ c.name }}</span>
              </router-link>
            </div>
            <ClientStageMirror v-if="opened[c.id]" class="project-mirror" :organization-id="c.id" />
          </li>
        </ul>
      </section>
    </template>
  </div>
</template>

<style scoped>
.project-row .tag { white-space: normal; }
.project-mirror { grid-column: 1 / -1; }
.tag-you { color: var(--accent); background: var(--sand-bg); }
</style>
