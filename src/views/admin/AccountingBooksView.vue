<script setup lang="ts">
import PortalIcon from '../../components/PortalIcon.vue';
// Books: a link to the bookkeeping app (Ledgerline). The hub shows no numbers from it and holds no
// key to it; the app has its own sign-in. The address is a public setting (VITE_LEDGERLINE_URL).
import { site } from '../../config/site';
</script>

<template>
  <section class="card" aria-label="Books">
    <p>Your bookkeeping lives in Ledgerline: income, expenses and what the accountant needs. It has its own sign-in, so nothing from it is copied into this hub.</p>
    <p v-if="site.ledgerlineUrl">
      <a class="button-link" :href="site.ledgerlineUrl" target="_blank" rel="noopener noreferrer"><PortalIcon name="external" />Open Ledgerline</a>
      <span class="hint hint-key">Opens in a new tab</span>
    </p>
    <p v-else class="note">The address of Ledgerline is not set yet. Add it as <code>VITE_LEDGERLINE_URL</code> in the web app's settings (it must start with https://) and this button appears.</p>
    <h3>Where invoices fit</h3>
    <p>Invoices you send to clients are tracked on the <router-link :to="{ name: 'admin-accounting-invoices' }">Invoices</router-link> tab, with Unpaid and Paid. Ledgerline records money that has already moved; matching a paid invoice to a deposit is still done by hand.</p>
  </section>
</template>
