<script setup lang="ts">
// Inside the "Your proposal" step: which file is the proposal, and a link to the Files tab where the file itself lives.
import { computed, onMounted, ref } from 'vue';
import { adminFiles, type FileRecord } from '../lib/filesApi';
import { formatDateTime } from '../lib/adminApi';
import PortalIcon from './PortalIcon.vue';

const props = defineProps<{ organizationId: string }>();
const files = ref<FileRecord[]>([]);
const loaded = ref(false);
onMounted(async () => {
  files.value = await adminFiles(props.organizationId).list().catch(() => []);
  loaded.value = true;
});
/** The newest proposal that is still stored. */
const proposal = computed(() => files.value.filter((f) => f.purpose === 'proposal' && !f.expiredAt).sort((a, b) => (b.addedAt ?? '').localeCompare(a.addedAt ?? ''))[0] ?? null);
const filesTo = computed(() => ({ name: 'organization-project', params: { id: props.organizationId }, query: { tab: 'files' } }));
</script>

<template>
  <p v-if="loaded" class="proposal-file">
    <template v-if="proposal">
      <PortalIcon name="download" />
      <strong>{{ proposal.name }}</strong>
      <span v-if="proposal.addedAt" class="hint">added {{ formatDateTime(proposal.addedAt) }}</span>
      <router-link :to="filesTo">View in Files</router-link>
    </template>
    <template v-else>
      No proposal file is attached yet. Add it in the <router-link :to="filesTo">Files tab</router-link>.
    </template>
  </p>
</template>

<style scoped>
.proposal-file { display: flex; flex-wrap: wrap; align-items: center; gap: .25rem .75rem; }
.proposal-file :deep(.icon) { flex: none; }
</style>
