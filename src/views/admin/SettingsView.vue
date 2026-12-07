<script setup lang="ts">
// Staff settings: what exists today links to its page; planned items are
// listed in place and marked "Not built yet".
import { SETTINGS_SOON } from '../../copy/staff';
import { useSession } from '../../stores/session';

const session = useSession();
</script>

<template>
  <div class="record">
    <header class="page-head">
      <h1>Settings</h1>
    </header>
    <section class="panel" aria-label="Settings pages">
      <ul class="settings-list">
        <li>
          <router-link :to="{ name: 'admin-steps' }">Default onboarding steps</router-link>
          <p class="hint hint-key">The steps every new client starts with.{{ session.isOwner ? '' : ' Read only for you.' }}</p>
        </li>
        <li>
          <router-link :to="{ name: 'admin-team' }">Team and roles</router-link>
          <p class="hint hint-key">Who has owner or read-only access.{{ session.isOwner ? ' Add or remove your assistant.' : '' }}</p>
        </li>
        <li>
          <router-link :to="{ name: 'admin-security' }">Sign-in security</router-link>
          <p class="hint hint-key">Your authenticators. Add a new one, such as a passwords app, or remove an old one.</p>
        </li>
        <li>
          <router-link :to="{ name: 'admin-follow-up-timing' }">Follow-up timing</router-link>
          <p class="hint hint-key">How many days each follow-up waits, and which contacts have their own timing.{{ session.isOwner ? '' : ' Read only for you.' }}</p>
        </li>
        <li>
          <router-link :to="{ name: 'admin-automations' }">Automations</router-link>
          <p class="hint hint-key">Simple rules: when something happens, wait if you like, then send an email, add a task or tell you. A run log shows what happened.{{ session.isOwner ? '' : ' Read only for you.' }}</p>
        </li>
      </ul>
    </section>
    <section class="panel" aria-labelledby="settings-later">
      <h2 id="settings-later">Coming later</h2>
      <ul class="settings-list">
        <li v-for="s in SETTINGS_SOON" :key="s.title">
          <strong>{{ s.title }}</strong> <span class="badge draft">Not built yet</span>
          <p class="hint">{{ s.text }}</p>
        </li>
      </ul>
    </section>
  </div>
</template>

<style scoped>
.settings-list a { font-weight: 700; display: inline-flex; align-items: center; min-height: 44px; }
</style>
