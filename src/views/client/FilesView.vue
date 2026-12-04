<script setup lang="ts">
import FilesPanel from '../../components/FilesPanel.vue';
import { inject } from 'vue';
import { clientFiles } from '../../lib/filesApi';
import { FILES_SOURCE } from '../../lib/previewMode';
import { site } from '../../config/site';

const staffPreview = inject(FILES_SOURCE, null);
const files = staffPreview ?? clientFiles;
</script>

<template>
  <h1>Files</h1>
  <section class="panel">
    <FilesPanel :files="files" mode="client" :owner-name="site.ownerFirstName" :preview-only="!!staffPreview" />
  </section>
</template>
