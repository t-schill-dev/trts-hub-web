<script setup lang="ts">
import BaseSelect from '../ui/BaseSelect.vue';
import BaseButton from '../ui/BaseButton.vue';
import { computed, ref } from 'vue';
import { board, toneOf, stages } from './sample';
import { usePreview } from './usePreview';
const preview = usePreview();
const source = ref('');
const sources = ['Website form', 'Referral', 'LinkedIn', 'Event', 'Cal.com'];
const cols = computed(() =>
  board.map((c) => ({ ...c, cards: c.cards.filter((d) => !source.value || d.source === source.value) })),
);
</script>

<template>
  <div class="page-head">
    <div>
      <h1>Pipeline</h1>
      <p class="lead-line">Every lead and where it stands (sample). Each move is logged on the record.</p>
    </div>
    <div v-if="!preview.readOnly" class="head-actions"><BaseButton type="button" icon="plus">Add lead</BaseButton></div>
  </div>

  <div class="filter-bar single">
    <div>
      <label for="src">Source</label>
      <BaseSelect id="src" v-model="source">
        <option value="">All sources</option>
        <option v-for="s in sources" :key="s">{{ s }}</option>
      </BaseSelect>
    </div>
  </div>

  <div class="board" role="list" aria-label="Pipeline stages">
    <section v-for="c in cols" :key="c.stage" class="board-col" :class="{ won: c.stage === 'Won' }" role="listitem">
      <h2><span>{{ c.stage }}</span><span>{{ c.cards.length }}</span></h2>
      <article v-for="d in c.cards" :key="d.org" class="deal">
        <router-link :to="{ name: 'preview-contact' }">{{ d.org }} (sample)</router-link>
        <span class="row-sub">{{ d.person }} · {{ d.source }}</span>
        <span><span class="tag" :class="`tag-${toneOf(d.due)}`">{{ d.due }}</span></span>
        <template v-if="!preview.readOnly">
          <label class="sr-only" :for="`mv-${d.org}`">Move {{ d.org }} to</label>
          <BaseSelect :id="`mv-${d.org}`" :value="c.stage">
            <option v-for="s in stages" :key="s">{{ s }}</option>
          </BaseSelect>
        </template>
      </article>
      <p v-if="!c.cards.length && c.stage !== 'Won'" class="empty-note">Nothing here.</p>
      <div v-if="c.stage === 'Won'" class="invite-box">
        <strong>Behavioral health clinic (sample)</strong>
        <p class="row-sub">Won 18 Nov · Proposal signed</p>
        <BaseButton v-if="!preview.readOnly" type="button" icon="mail">Invite to portal</BaseButton>
        <p class="hint">Turns this lead into a client. Their details carry over.</p>
      </div>
    </section>
  </div>
  <p class="hint">Nurture is on a second row in the real app, hidden here to keep the board readable. Drag is never required: each card has a Move to menu.</p>
</template>
