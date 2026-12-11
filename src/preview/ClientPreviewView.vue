<script setup lang="ts">
// What a client sees: portal tabs only. Static, exactly the Home layout, with
// no leads, pipeline, team messages or private notes anywhere on the screen.
import PortalIcon, { PATHS } from '../components/PortalIcon.vue';
import { site } from '../config/site';
import './preview.css';

type Item = { label: string; icon: keyof typeof PATHS; note?: string };
const main: Item[] = [
  { label: 'Home', icon: 'home' }, { label: 'Getting started', icon: 'flag', note: '4/7' }, { label: 'Your project', icon: 'layers' },
  { label: 'Requests', icon: 'bulb' }, { label: 'Messages', icon: 'message' }, { label: 'Files', icon: 'folder' }, { label: 'Invoices', icon: 'receipt' },
];
const bottom: Item[] = [
  { label: 'Updates', icon: 'bell' }, { label: 'Help and contact', icon: 'help' }, { label: 'Your account', icon: 'user' },
];
const phases = [
  { label: '1. Getting started', word: 'In progress · 4 of 7 done', now: true },
  { label: '2. Design and build', word: 'Starts after kickoff' },
  { label: '3. Review and approve', word: 'Two review rounds per module' },
  { label: '4. Launch', word: 'You get the course and source files' },
];
</script>

<template>
  <p class="env-banner" role="note">Preview with sample data. Nothing here is saved.</p>
  <div class="client-banner" style="margin:12px">
    <span><strong>Previewing as a client:</strong> Youth camp nonprofit (sample). This is what they see.</span>
    <router-link class="button-link" :to="{ name: 'preview-today' }"><PortalIcon name="close" />Exit preview</router-link>
  </div>
  <div class="portal">
    <div class="sidebar-col">
      <nav class="sidebar" aria-label="Portal preview">
        <div class="logo">
          <span class="logo-tile"><PortalIcon name="click" /></span>
          <span class="logo-text"><span class="logo-brand">{{ site.brandName }}</span><span class="logo-sub">Client portal</span></span>
        </div>
        <div class="project-box"><span class="project-org">Youth camp nonprofit (sample)</span><span class="project-name">Counselor onboarding course</span></div>
        <ul class="nav-list">
          <li v-for="(i, n) in main" :key="i.label">
            <span class="nav-item" :aria-current="n === 0 ? 'page' : undefined">
              <PortalIcon :name="i.icon" /><span>{{ i.label }}</span><span v-if="i.note" class="nav-note">{{ i.note }}</span>
            </span>
          </li>
        </ul>
        <ul class="nav-list nav-bottom">
          <li v-for="i in bottom" :key="i.label"><span class="nav-item"><PortalIcon :name="i.icon" /><span>{{ i.label }}</span></span></li>
        </ul>
      </nav>
    </div>
    <div class="portal-body">
      <main id="main" tabindex="-1" class="portal-main">
        <h1>Welcome back, Jordan</h1>
        <div class="home-grid">
          <div>
            <section class="next-step" aria-labelledby="ns">
              <h2 id="ns">Your next step</h2>
              <h3>Share your current onboarding materials</h3>
              <p>Upload what you use today: slides, handouts, any videos. Rough drafts are welcome. There are no wrong files here.</p>
              <span class="main-button"><PortalIcon name="upload" />Upload files</span>
              <p class="hint">Suggested by Fri 4 Dec. Need more time? Just tell {{ site.ownerFirstName }}.</p>
            </section>
            <section class="panel" aria-labelledby="where">
              <h2 id="where">Where we are</h2>
              <ol class="phase-strip">
                <li v-for="p in phases" :key="p.label" :class="{ 'phase-now': p.now }">
                  <span class="phase-label">{{ p.label }}</span><span class="phase-word">{{ p.word }}</span>
                </li>
              </ol>
            </section>
            <section class="panel" aria-labelledby="dec">
              <h2 id="dec">Decisions waiting on you</h2>
              <p>Nothing right now. When something needs your approval, it shows here first.</p>
            </section>
          </div>
          <aside>
            <section class="contact-card" aria-labelledby="wk">
              <h2 id="wk">This week</h2>
              <p>Thanks for signing the agreement. Our kickoff call is booked for Tue 8 Dec.</p>
              <p class="contact-name">{{ site.ownerFirstName }}</p>
              <span class="main-button"><PortalIcon name="message" />Send {{ site.ownerFirstName }} a message</span>
            </section>
          </aside>
        </div>
        <p class="hint">Clients never see leads, the pipeline, team messages, private notes or other clients. Their menu has only these portal tabs.</p>
      </main>
    </div>
  </div>
</template>
