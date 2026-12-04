<script setup lang="ts">
import FilesPanel from '../../components/FilesPanel.vue';
import { computed, inject, onMounted } from 'vue';
import { useOverview } from '../../stores/overview';
import { clientFiles } from '../../lib/filesApi';
import { FILES_SOURCE } from '../../lib/previewMode';
import { site } from '../../config/site';

const staffPreview = inject(FILES_SOURCE, null);
const files = staffPreview ?? clientFiles;
const overview = useOverview();
onMounted(() => {
  if (!overview.data) overview.load();
});
// No open project yet (Home says it is being set up): nothing can be uploaded until it is.
const uploadsWaiting = computed(() => !!overview.data && overview.data.project === null);
</script>

<template>
  <h1>Files</h1>
  <section class="panel">
    <FilesPanel :files="files" mode="client" :owner-name="site.ownerFirstName" :preview-only="!!staffPreview" :uploads-waiting="uploadsWaiting" />
  </section>
</template>
