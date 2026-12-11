<script setup lang="ts">
// The discussion on one deliverable: every comment on every round, newest first, under the composer.
// Each comment is a full-width card with an initials circle, the name and which side they are on, the
// time at the right, then the text. When a round is over, a centred "Round 1" divider separates its
// comments from the newer ones, and says how it ended. Who spoke shows in words (name and role) as well
// as in the circle colour.
import { computed } from 'vue';
import BaseButton from '../ui/BaseButton.vue';
import { site } from '../config/site';
import { formatDate, formatDateTime } from '../lib/format';

interface Comment {
  id: string;
  authorKind: 'owner' | 'client';
  authorName: string | null;
  body: string;
  createdAt: string;
}
interface RoundWithComments {
  id: string;
  roundNo: number;
  frozen: boolean;
  decision: { outcome: 'approved' | 'changes_requested'; decidedAt: string } | null;
  comments: Comment[];
}
const props = defineProps<{
  rounds: RoundWithComments[];
  /** What to call the practice's side: the owner's name. */
  ownerName: string;
  label: string;
  /** Show a Delete on the client's comments (hides them from my own view only). */
  removable?: boolean;
}>();
const emit = defineEmits<{ remove: [string] }>();

const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join('') || '?';

/** Newest round first. A closed round starts with its divider; the open round is the live area and has none. */
const groups = computed(() =>
  [...props.rounds].reverse().map((r) => {
    const lastId = r.comments[r.comments.length - 1]?.id;
    return {
      id: r.id,
      divider: r.frozen || !!r.decision,
      title: `Round ${r.roundNo}`,
      ended: r.decision ? (r.decision.outcome === 'approved' ? 'approved' : 'changes asked for') : 'closed',
      endedOn: r.decision ? formatDate(r.decision.decidedAt) : '',
      comments: [...r.comments].reverse().map((c) => {
        const who = c.authorKind === 'owner' ? props.ownerName : c.authorName || 'Your team';
        return {
          ...c,
          who,
          role: c.authorKind === 'owner' ? site.brandShortName : 'Client team',
          initials: initials(who),
          asked: r.decision?.outcome === 'changes_requested' && c.id === lastId,
        };
      }),
    };
  }).filter((g) => g.divider || g.comments.length),
);
</script>

<template>
  <div v-if="groups.length" class="thread" role="group" :aria-label="label">
    <template v-for="g in groups" :key="g.id">
      <p v-if="g.divider" class="round-divider"><span>{{ g.title }} · {{ g.ended }}<template v-if="g.endedOn"> on {{ g.endedOn }}</template></span></p>
      <ul v-if="g.comments.length" class="cards">
        <li v-for="c in g.comments" :key="c.id" class="entry" :class="c.authorKind === 'owner' ? 'from-owner' : 'from-client'">
          <span class="avatar" aria-hidden="true">{{ c.initials }}</span>
          <div class="card-body">
            <p class="entry-head">
              <span class="author"><strong>{{ c.who }}</strong>, {{ c.role }}</span>
              <span class="when">{{ formatDateTime(c.createdAt) }}</span>
            </p>
            <p class="text">{{ c.body }}</p>
            <span v-if="c.asked" class="tag tag-waiting asked">Changes asked for</span>
            <p v-if="removable && c.authorKind === 'client'" class="remove-row">
              <BaseButton type="button" variant="secondary" icon="trash" title="Remove from my view. The client still sees it." @click="emit('remove', c.id)">Delete<span class="sr-only"> this message from my view</span></BaseButton>
            </p>
          </div>
        </li>
      </ul>
    </template>
  </div>
</template>

<style scoped>
.thread { display: grid; gap: 10px; min-width: 0; margin-top: 12px; }
.cards { list-style: none; margin: 0; padding: 0; display: grid; gap: 10px; min-width: 0; }
.entry { display: grid; grid-template-columns: 40px minmax(0, 1fr); gap: 12px; align-items: start; }
.avatar {
  width: 40px; height: 40px; border-radius: 999px; display: grid; place-items: center; font-weight: 700;
  font-size: var(--text-ui); background: var(--sea); color: var(--navy-deep);
}
.from-owner .avatar { background: var(--navy); color: var(--white); }
.card-body { background: var(--ground); border-radius: 10px; padding: 10px 14px; min-width: 0; }
.entry-head { margin: 0; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 2px 12px; align-items: baseline; }
.author { color: var(--ink); }
.author strong { font-weight: 700; }
.when { color: var(--muted); font-size: var(--text-caption); }
.text { margin: 4px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; color: var(--ink); }
.remove-row { margin: 8px 0 0; }
.asked { display: block; width: fit-content; margin-top: 8px; }
.round-divider { display: flex; align-items: center; gap: 12px; margin: 6px 0 0; font-size: var(--text-caption); font-weight: 700; color: var(--muted); }
.round-divider::before, .round-divider::after { content: ''; flex: 1; border-top: 1px solid var(--line); }
</style>
