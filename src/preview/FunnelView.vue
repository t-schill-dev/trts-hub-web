<script setup lang="ts">
import BaseButton from '../ui/BaseButton.vue';
import { funnelSteps, bySource, trackedLinks } from './sample';
import { usePreview } from './usePreview';
const preview = usePreview();
const shade = ['var(--sea)', '#4a7676', 'var(--navy-hover)', 'var(--navy)'];
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Funnel and marketing</h1>
      <p class="lead-line">Where your contacts come from and how far each source gets (sample numbers).</p>
    </div>
  </div>

  <section class="panel" aria-labelledby="all">
    <h2 id="all">All sources together</h2>
    <ul class="funnel-steps">
      <li v-for="(s, i) in funnelSteps" :key="s.name">
        <strong>{{ s.name }}</strong>
        <span class="funnel-bar" :style="{ width: `${s.pct}%`, background: shade[i], color: i === 0 ? 'var(--navy)' : 'var(--white)', minWidth: '3rem' }">{{ s.n }}</span>
        <span class="row-sub">{{ s.note }}</span>
      </li>
    </ul>
  </section>

  <section class="card wide-card">
    <h2>By source</h2>
    <div class="table-wrap">
      <table class="stack-table">
        <thead><tr><th>Source</th><th>Lead</th><th>Meeting</th><th>Proposal</th><th>Won</th><th>Lead to won</th></tr></thead>
        <tbody>
          <tr v-for="r in bySource" :key="r.src">
            <td data-label="Source"><strong>{{ r.src }}</strong><div class="row-sub">{{ r.how }}</div></td>
            <td data-label="Lead">{{ r.lead }}</td><td data-label="Meeting">{{ r.meet }}</td>
            <td data-label="Proposal">{{ r.prop }}</td><td data-label="Won">{{ r.won }}</td><td data-label="Lead to won">{{ r.rate }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </section>

  <div class="today-grid">
    <section class="panel" aria-labelledby="nl">
      <h2 id="nl">Newsletter</h2>
      <p>Subscribers: [#] · Last open rate: [%] · Became leads: [#]</p>
      <p class="hint">Opt-in only. People sign up on your website and can unsubscribe in one click. Sent through Resend.</p>
      <div v-if="!preview.readOnly" class="inline-actions">
        <BaseButton type="button" icon="pencil">Write newsletter</BaseButton><BaseButton type="button" variant="secondary" icon="eye">See subscribers</BaseButton>
      </div>
    </section>
    <section class="panel" aria-labelledby="tl">
      <h2 id="tl">Tracked links for social posts</h2>
      <ul class="row-list">
        <li v-for="l in trackedLinks" :key="l.name">
          <span class="row-main"><code>{{ l.name }}</code><span class="row-sub">{{ l.where }}</span></span><span>{{ l.stats }}</span>
        </li>
      </ul>
      <BaseButton v-if="!preview.readOnly" type="button" variant="secondary" icon="link">Create tracked link</BaseButton>
      <p class="hint">Paste the link into your post. Anyone who fills in the form or books a call through it is labeled with that post.</p>
    </section>
  </div>
</template>
