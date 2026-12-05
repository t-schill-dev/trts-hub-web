<script setup lang="ts">
// The comments on one round, as a conversation with two sides: the client team on the left, the
// practice on the right. Who is speaking shows in position, colour and a name-and-time line (never
// colour alone). A decision closes the thread with a plain line, and a "changes asked for" decision
// tags the comment that came with it.
import { computed } from 'vue';
import { formatDate, formatDateTime } from '../lib/format';

interface Comment {
  id: string;
  authorKind: 'owner' | 'client';
  authorName: string | null;
  body: string;
  createdAt: string;
}
const props = defineProps<{
  comments: Comment[];
  label: string;
  /** What to call the practice's side: the owner's first name for clients, "You" for the owner. */
  ownerName: string;
  decision?: { outcome: 'approved' | 'changes_requested'; decidedAt: string } | null;
}>();

/** Consecutive comments by the same person share one name-and-time line. */
const rows = computed(() =>
  props.comments.map((c, i) => {
    const prev = props.comments[i - 1];
    const who = c.authorKind === 'owner' ? props.ownerName : c.authorName || 'Your team';
    const sameAsPrev = !!prev && prev.authorKind === c.authorKind && prev.authorName === c.authorName;
    return { ...c, who, header: !sameAsPrev };
  }),
);
/** The comment that came with a "changes asked for" decision is always the last one: the round closes with it. */
const lastId = computed(() => props.comments[props.comments.length - 1]?.id);
</script>

<template>
  <div v-if="comments.length || decision" class="conversation" role="group" :aria-label="label">
    <ul class="bubbles">
      <li v-for="c in rows" :key="c.id" class="bubble-row" :class="c.authorKind === 'owner' ? 'from-owner' : 'from-client'">
        <p v-if="c.header" class="bubble-who"><strong>{{ c.who }}</strong> <span class="when">{{ formatDateTime(c.createdAt) }}</span></p>
        <p class="bubble">
          {{ c.body }}
          <span v-if="decision?.outcome === 'changes_requested' && c.id === lastId" class="tag tag-waiting bubble-tag">Changes asked for</span>
        </p>
      </li>
    </ul>
    <p v-if="decision" class="round-closed">
      {{ decision.outcome === 'approved' ? 'Approved' : 'Changes asked for' }} · round closed {{ formatDate(decision.decidedAt) }}
    </p>
  </div>
</template>

<style scoped>
.conversation { display: grid; gap: 8px; margin: 10px 0; min-width: 0; }
.bubbles { list-style: none; margin: 0; padding: 0; display: grid; gap: 2px; min-width: 0; }
.bubble-row { display: grid; min-width: 0; }
.bubble-row.from-client { justify-items: start; }
.bubble-row.from-owner { justify-items: end; }
.bubble-who { margin: 8px 0 2px; font-size: var(--text-caption); color: var(--muted); }
.bubble-row:first-child .bubble-who { margin-top: 0; }
.bubble-who strong { color: var(--ink); }
.bubble {
  margin: 0; max-width: 85%; padding: 8px 12px; border-radius: 12px; white-space: pre-wrap; overflow-wrap: anywhere;
  color: var(--ink); border: 1px solid transparent;
}
.from-client .bubble { background: var(--sea-soft); border-bottom-left-radius: 4px; }
.from-owner .bubble { background: var(--warm-soft); border-color: var(--warm-line); border-bottom-right-radius: 4px; }
.bubble-tag { display: block; width: fit-content; margin-top: 6px; }
.round-closed { display: flex; align-items: center; gap: 10px; margin: 4px 0 0; font-size: var(--text-caption); color: var(--muted); font-weight: 700; }
.round-closed::before, .round-closed::after { content: ''; flex: 1; border-top: 1px solid var(--line); }
</style>
