<script setup lang="ts">
// Settings > Coming later: planned items, listed in place and marked "Not built yet".
import { SETTINGS_SOON } from '../../copy/staff';
</script>

<template>
  <section class="panel" aria-labelledby="settings-later">
    <h2 id="settings-later">Coming later</h2>
    <ul class="settings-list">
      <li v-for="s in SETTINGS_SOON" :key="s.title">
        <strong>{{ s.title }}</strong> <span class="badge draft">Not built yet</span>
        <p class="hint">{{ s.text }}</p>
      </li>
    </ul>
  </section>
</template>
