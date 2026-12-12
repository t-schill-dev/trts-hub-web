<script setup lang="ts">
// The daily brief on Today: what is waiting on you, what is waiting on clients, what is due soon. Plain lists built
// by the API from the portal's own data (no AI). It reads only; each line is a name and a title, never a client's words.
import { computed } from 'vue';
import type { DailyBrief } from '../contract';
import { formatCalendarDate } from '../lib/format';

const props = defineProps<{ brief: DailyBrief; emailOn: boolean }>();
type List = DailyBrief['waitingOnYou']['tasks'];
const groups = computed(() => [
  { id: 'you', heading: 'Waiting on you', lists: [
    { label: 'Tasks', list: props.brief.waitingOnYou.tasks },
    { label: 'Steps for you to move', list: props.brief.waitingOnYou.steps },
    { label: 'Follow-ups due', list: props.brief.waitingOnYou.followUps },
    { label: 'Client messages to answer', list: props.brief.waitingOnYou.messages },
  ] },
  { id: 'clients', heading: 'Waiting on clients', lists: [
    { label: 'Steps with clients', list: props.brief.waitingOnClients.steps },
    { label: 'Work with clients to review', list: props.brief.waitingOnClients.reviews },
  ] },
  { id: 'soon', heading: 'Coming up this week', lists: [
    { label: 'Steps with a date coming up', list: props.brief.dueSoon.steps },
    { label: 'Calls', list: props.brief.dueSoon.calls },
  ] },
].map((g) => ({ ...g, lists: g.lists.filter((l) => l.list.count > 0) })));
const more = (l: List) => l.count - l.items.length;
const dateOf = (at: string | null) => (at ? formatCalendarDate(at.slice(0, 10)) : '');
</script>

<template>
  <section class="panel daily-brief" aria-labelledby="brief-h">
    <h2 id="brief-h">Daily brief</h2>
    <p class="hint">
      {{ emailOn ? 'This also arrives by email on weekday mornings.' : 'The morning email is off.' }}
      <router-link :to="{ name: 'admin-automations' }">Change this in Automations</router-link>.
    </p>
    <div class="brief-grid">
      <section v-for="g in groups" :key="g.id" :aria-labelledby="`brief-${g.id}`">
        <h3 :id="`brief-${g.id}`">{{ g.heading }}</h3>
        <p v-if="!g.lists.length" class="note">Nothing here.</p>
        <template v-for="l in g.lists" :key="l.label">
          <h4>{{ l.label }} <span class="tag tag-later">{{ l.list.count }}</span></h4>
          <ul class="row-list brief-list">
            <li v-for="(i, n) in l.list.items" :key="n">
              <span class="row-main"><strong>{{ i.title }}</strong><span v-if="i.organization || i.at" class="row-sub">{{ [i.organization, dateOf(i.at)].filter(Boolean).join(' · ') }}</span></span>
            </li>
            <li v-if="more(l.list) > 0" class="row-sub">and {{ more(l.list) }} more</li>
          </ul>
        </template>
      </section>
    </div>
  </section>
</template>

<style scoped>
.brief-grid { display: grid; gap: 1.25rem 2rem; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); }
.brief-grid h3 { margin: 0 0 .5rem; }
.brief-grid h4 { margin: .75rem 0 .25rem; font-size: var(--text-ui); }
.brief-list > li { padding: .35rem 0; }
</style>
