<script setup lang="ts">
import { onMounted, ref } from 'vue';
import { adminApi, explain, formatDate, STATUS_LABEL, type ClientSummary } from '../lib/adminApi';
import { ApiError } from '../lib/api';

const clients = ref<ClientSummary[] | null>(null);
const problem = ref('');

onMounted(async () => {
  try {
    clients.value = await adminApi.listClients();
  } catch (e) {
    problem.value = explain(e instanceof ApiError ? e.code : 'unknown');
  }
});
</script>

<template>
  <div class="page-head">
    <h2 id="clients-heading">All clients</h2>
    <div class="row-actions">
      <router-link :to="{ name: 'admin-steps' }">Default onboarding steps</router-link>
      <router-link class="button-link" :to="{ name: 'admin-new-client' }">Add client</router-link>
    </div>
  </div>
  <p v-if="problem" class="problem" role="alert">{{ problem }}</p>
  <p v-else-if="clients === null" role="status">Loading clients…</p>
  <p v-else-if="clients.length === 0">No clients yet. Use <strong>Add client</strong> to set up the first one.</p>
  <ul v-else class="client-list" aria-labelledby="clients-heading">
    <li v-for="c in clients" :key="c.id">
      <router-link :to="{ name: 'admin-client', params: { id: c.id } }">{{ c.name }}</router-link>
      <span class="badge" :class="{ draft: c.status === 'draft' }">{{ STATUS_LABEL[c.status] }}</span>
      <ul class="facts">
        <li v-if="c.projectName">Project: {{ c.projectName }}</li>
        <li>People: {{ c.peopleActive }} of {{ c.peopleLimit }}</li>
        <li v-if="c.notInvited > 0">Not invited yet: {{ c.notInvited }}</li>
        <li>Last client sign-in: {{ formatDate(c.lastClientSignIn) }}</li>
        <li>This month: {{ c.signInsThisMonth }} sign-ins, {{ c.codesThisMonth }} codes</li>
        <li>Open steps: {{ c.openSteps }}</li>
        <li v-if="c.waitingOn"><strong>{{ c.waitingOn === 'owner' ? 'Waiting on you' : 'Waiting on the client' }}</strong></li>
        <li v-if="c.overdueSteps > 0"><strong>Overdue steps: {{ c.overdueSteps }}</strong></li>
      </ul>
    </li>
  </ul>
</template>
