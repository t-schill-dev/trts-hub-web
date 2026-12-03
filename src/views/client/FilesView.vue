<script setup lang="ts">
import FilesPanel from '../../components/FilesPanel.vue';
import { clientFiles } from '../../lib/filesApi';
import { site } from '../../config/site';
</script>

<template>
  <h1>Files</h1>
  <section class="panel">
    <FilesPanel :files="clientFiles" mode="client" :owner-name="site.ownerFirstName" />
  </section>
</template>
