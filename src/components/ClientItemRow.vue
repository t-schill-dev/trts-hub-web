<script setup lang="ts">
// One notification, one row: the whole row opens the place the client wrote. Quiet icons on the right (mark read
// or unread, delete) show on hover and focus. A dot marks what is new. Used by the bell and the Notifications page.
import { useRouter } from 'vue-router';
import BaseButton from '../ui/BaseButton.vue';
import PortalIcon from './PortalIcon.vue';
import { areaLabel, itemHeading, itemLink } from '../lib/clientItems';
import { formatDateTime } from '../lib/format';
import type { ClientItem } from '../contract';

const props = defineProps<{ item: ClientItem; busy?: boolean; selectable?: boolean; picked?: boolean; project?: string }>();
const emit = defineEmits<{ open: [ClientItem]; toggleRead: [ClientItem]; remove: [ClientItem]; pick: [ClientItem, boolean] }>();
const router = useRouter() as ReturnType<typeof useRouter> | undefined;
const href = () => router?.resolve(itemLink(props.item)).href ?? '#';
</script>

<template>
  <div class="item-row" :class="{ unread: !item.read }">
    <input v-if="selectable" type="checkbox" class="item-pick" :checked="picked" :aria-label="`Select: ${itemHeading(item)}`" @change="emit('pick', item, ($event.target as HTMLInputElement).checked)" />
    <span class="dot" :class="{ new: !item.read }" aria-hidden="true"></span>
    <a :href="href()" class="item-main" @click.prevent="emit('open', item)">
      <strong class="item-who">{{ itemHeading(item) }}</strong>
      <span v-if="project" class="item-area item-project">{{ project }}</span>
      <span class="item-area">{{ areaLabel(item) }}<template v-if="item.context"> · {{ item.context }}</template></span>
      <span class="item-text">{{ item.preview }}</span>
    </a>
    <time class="item-time" :datetime="item.createdAt">{{ formatDateTime(item.createdAt) }}</time>
    <span class="item-actions">
      <BaseButton type="button" variant="secondary" class="icon-btn" :disabled="busy" :title="item.read ? 'Mark as unread' : 'Mark as read'" @click="emit('toggleRead', item)">
        <PortalIcon :name="item.read ? 'bell' : 'check'" /><span class="sr-only">{{ item.read ? 'Mark as unread' : 'Mark as read' }}</span>
      </BaseButton>
      <BaseButton type="button" variant="secondary" class="icon-btn" :disabled="busy" title="Delete this notification. The message stays." @click="emit('remove', item)">
        <PortalIcon name="trash" /><span class="sr-only">Delete</span>
      </BaseButton>
    </span>
  </div>
</template>

<style scoped>
.item-row { position: relative; display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-bottom: 1px solid var(--row-line); }
.item-row:hover, .item-row:focus-within { background: var(--sea-soft); }
.item-row.unread { background: var(--sea-soft); }
.dot { flex: none; width: 8px; height: 8px; border-radius: 50%; background: transparent; }
.dot.new { background: var(--accent); }
.item-pick { position: relative; z-index: 2; flex: none; }
/* The link covers the whole row, so any click opens it; the checkbox and icons sit above it. */
.item-main { flex: 1; min-width: 0; display: flex; align-items: baseline; gap: 8px; color: inherit; text-decoration: none; }
.item-main::after { content: ''; position: absolute; inset: 0; }
.item-who { flex: none; max-width: 40%; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.item-row:not(.unread) .item-who { font-weight: 500; }
.item-area { flex: none; font-size: var(--text-caption); padding: 1px 8px; border-radius: 999px; background: var(--white); border: 1px solid var(--line); white-space: nowrap; max-width: 30%; overflow: hidden; text-overflow: ellipsis; }
.item-project { font-weight: 700; }
.item-text { flex: 1; min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; color: var(--ink-soft, inherit); }
.item-time { flex: none; font-size: var(--text-caption); white-space: nowrap; }
.item-actions { position: relative; z-index: 2; flex: none; display: inline-flex; gap: 2px; opacity: 0; }
.item-row:hover .item-actions, .item-row:focus-within .item-actions { opacity: 1; }
@media (hover: none) { .item-actions { opacity: 1; } }
.icon-btn { width: 36px; min-width: 36px; min-height: 36px; padding: 0; justify-content: center; gap: 0; }
@media (max-width: 720px) {
  .item-main { flex-wrap: wrap; }
  .item-who, .item-area { max-width: 100%; }
  .item-text { flex-basis: 100%; }
  .item-time { display: none; }
}
</style>
