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
    <section class="panel" aria-labelledby="settings-now">
      <h2 id="settings-now">Client settings</h2>
      <ul class="settings-list">
        <li>
          <router-link :to="{ name: 'admin-steps' }"><strong>Default onboarding steps</strong></router-link>
          <p class="hint">The steps every new client starts with.{{ session.isOwner ? '' : ' Read only for you.' }}</p>
        </li>
      </ul>
    </section>
    <section class="panel" aria-labelledby="settings-team">
      <h2 id="settings-team">Team</h2>
      <ul class="settings-list">
        <li>
          <router-link :to="{ name: 'admin-team' }"><strong>Team and roles</strong></router-link>
          <p class="hint">Who has owner or read-only access.{{ session.isOwner ? ' Add or remove your assistant.' : '' }}</p>
        </li>
      </ul>
    </section>
    <section class="panel" aria-labelledby="settings-security">
      <h2 id="settings-security">Security</h2>
      <ul class="settings-list">
        <li>
          <router-link :to="{ name: 'admin-security' }"><strong>Sign-in security</strong></router-link>
          <p class="hint">Your authenticators. Add a new one, such as a passwords app, or remove an old one.</p>
        </li>
      </ul>
    </section>
    <section class="panel" aria-labelledby="settings-later">
      <h2 id="settings-later">Automations</h2>
      <ul class="settings-list">
        <li v-for="s in SETTINGS_SOON" :key="s.title">
          <strong>{{ s.title }}</strong> <span class="badge draft">Not built yet</span>
          <p class="hint">{{ s.text }}</p>
        </li>
      </ul>
    </section>
  </div>
</template>
