<script setup lang="ts">
import PortalIcon from '../components/PortalIcon.vue';
import BaseButton from '../ui/BaseButton.vue';
import { followUps, stages, board, toneOf } from './sample';
import { usePreview } from './usePreview';
import { site } from '../config/site';
const preview = usePreview();
const count = (s: string) => board.find((c) => c.stage === s)?.cards.length ?? 0;
const open = board.reduce((n, c) => (c.stage === 'Won' ? n : n + c.cards.length), 0);
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Good morning, {{ preview.readOnly ? 'Assistant' : site.ownerFirstName }}</h1>
      <p class="lead-line">Tuesday, 24 November (sample). 3 follow-ups due, 1 call today, 1 new lead from the website.</p>
    </div>
    <div v-if="!preview.readOnly" class="head-actions">
      <BaseButton type="button" variant="secondary" icon="plus">Add contact</BaseButton>
      <BaseButton type="button" icon="plus">Add lead</BaseButton>
    </div>
  </div>

  <div class="today-grid">
    <section class="panel" aria-labelledby="fu">
      <h2 id="fu">Follow-ups due</h2>
      <ul class="row-list">
        <li v-for="f in followUps" :key="f.task">
          <span class="row-main">
            <router-link :to="{ name: 'preview-contact' }"><strong>{{ f.task }}</strong></router-link>
            <span class="row-sub">{{ f.org }} · {{ f.stage }}</span>
          </span>
          <span class="tag" :class="`tag-${toneOf(f.due)}`">{{ f.due }}</span>
        </li>
      </ul>
    </section>

    <div>
      <section class="panel" aria-labelledby="calls">
        <h2 id="calls">Today's calls</h2>
        <p><strong>2:00 pm</strong> · Intro call, 30 min <span class="hint">(from Cal.com)</span></p>
        <p class="row-sub">Jordan P. · Youth camp nonprofit (sample)</p>
        <router-link class="button-link" :to="{ name: 'preview-contact' }"><PortalIcon name="folder" />Open record</router-link>
      </section>

      <section class="panel" aria-labelledby="new">
        <h2 id="new">New from your website</h2>
        <p class="quote">"We need our staff onboarding course to be more trauma-informed and accessible. Can we talk about timing?"</p>
        <p class="row-sub">Casey M. · State housing services agency (sample) · Contact form, 8:12 am</p>
        <div v-if="!preview.readOnly" class="inline-actions">
          <router-link class="button-link" :to="{ name: 'preview-contact' }"><PortalIcon name="eye" />Review lead</router-link>
          <BaseButton type="button" variant="secondary" icon="ban">Mark as spam</BaseButton>
        </div>
      </section>
    </div>
  </div>

  <div class="today-grid">
    <section class="panel" aria-labelledby="pipe">
      <div class="panel-head">
        <h2 id="pipe">Pipeline</h2>
        <router-link :to="{ name: 'preview-pipeline' }">Open board</router-link>
      </div>
      <ul class="mini-bars">
        <li v-for="s in stages.slice(0, 5)" :key="s">
          <span>{{ s }}</span><span class="bar" :style="{ width: `${count(s) * 28}%` }"></span><span>{{ count(s) }}</span>
        </li>
      </ul>
      <p class="hint">Open deals: {{ open }} (sample). Estimated value is added when you enter amounts.</p>
    </section>

    <section class="panel" aria-labelledby="clients">
      <h2 id="clients">Active clients</h2>
      <ul class="row-list">
        <li>
          <span class="row-main"><strong>Behavioral health clinic (sample)</strong><span class="row-sub">Module 2 review, round 1</span></span>
          <span class="tag tag-waiting">Waiting on client</span>
        </li>
        <li>
          <span class="row-main"><strong>Youth camp nonprofit (sample)</strong><span class="row-sub">Onboarding: 4 of 7 steps done</span></span>
          <span class="tag tag-working">On track</span>
        </li>
      </ul>
    </section>
  </div>
</template>
