<script setup lang="ts">
// One favorite client in the staff sidebar (plan option A), a bullet in a plain list under All clients: the name (cut short
// with the full name on hover), the unread count and a "..." button. Right-click or a long press opens the same menu.
// The unread number is messages plus comments for this client (D5); pressing it opens that client's Messages tab.
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import {
  ContextMenuContent, ContextMenuItem, ContextMenuPortal, ContextMenuRoot, ContextMenuSeparator, ContextMenuTrigger,
  DropdownMenuContent, DropdownMenuItem, DropdownMenuPortal, DropdownMenuRoot, DropdownMenuSeparator, DropdownMenuTrigger,
} from 'reka-ui';
import BaseTooltip from '../ui/BaseTooltip.vue';
import PortalIcon, { PATHS } from './PortalIcon.vue';
import { useFavorites } from '../stores/favorites';

const props = defineProps<{ id: string; name: string; unread: number; first: boolean; last: boolean }>();
const route = useRoute();
const router = useRouter();
const favorites = useFavorites();

const current = computed(() => ['admin-client', 'admin-contact'].includes(String(route.name)) && String(route.params.id) === props.id);
const messagesTo = computed(() => ({ name: 'admin-client', params: { id: props.id }, query: { tab: 'messages' } }));

type Action = { key: string; label: string; icon: keyof typeof PATHS; run: () => void; disabled?: boolean; after?: boolean };
const actions = computed<Action[]>(() => [
  { key: 'open', label: 'Open', icon: 'arrowRight', run: () => router.push({ name: 'admin-client', params: { id: props.id } }) },
  { key: 'messages', label: 'Open messages', icon: 'message', run: () => router.push(messagesTo.value) },
  { key: 'preview', label: 'Preview as client', icon: 'eye', run: () => router.push({ name: 'admin-preview-client', query: { client: props.id } }) },
  { key: 'up', label: 'Move up', icon: 'arrowUp', run: () => favorites.move(props.id, -1), disabled: props.first, after: true },
  { key: 'down', label: 'Move down', icon: 'arrowDown', run: () => favorites.move(props.id, 1), disabled: props.last },
  { key: 'remove', label: 'Remove from favorites', icon: 'star', run: () => favorites.remove(props.id), after: true },
]);
</script>

<template>
  <li class="fav-item">
    <ContextMenuRoot>
      <ContextMenuTrigger as-child>
        <div class="fav-row" :class="{ current }">
          <BaseTooltip :text="name" side="right">
            <router-link class="nav-item fav-link" :to="{ name: 'admin-client', params: { id } }" :aria-current="current ? 'page' : undefined">
              <span class="fav-name">{{ name }}</span>
            </router-link>
          </BaseTooltip>
          <BaseTooltip v-if="unread" :text="`${unread} unread from this client`" side="right">
            <router-link class="nav-badge fav-badge" :to="messagesTo">{{ unread }}<span class="sr-only"> unread from {{ name }}</span></router-link>
          </BaseTooltip>
          <DropdownMenuRoot>
            <DropdownMenuTrigger class="fav-more" :aria-label="`Actions for ${name}`"><PortalIcon name="more" /></DropdownMenuTrigger>
            <DropdownMenuPortal>
              <DropdownMenuContent class="ui-menu" align="start" :side-offset="4">
                <template v-for="a in actions" :key="a.key">
                  <DropdownMenuSeparator v-if="a.after" class="ui-menu-sep" />
                  <DropdownMenuItem class="ui-menu-item" :disabled="a.disabled" @select="a.run()"><PortalIcon :name="a.icon" />{{ a.label }}</DropdownMenuItem>
                </template>
              </DropdownMenuContent>
            </DropdownMenuPortal>
          </DropdownMenuRoot>
        </div>
      </ContextMenuTrigger>
      <ContextMenuPortal>
        <ContextMenuContent class="ui-menu">
          <template v-for="a in actions" :key="a.key">
            <ContextMenuSeparator v-if="a.after" class="ui-menu-sep" />
            <ContextMenuItem class="ui-menu-item" :disabled="a.disabled" @select="a.run()"><PortalIcon :name="a.icon" />{{ a.label }}</ContextMenuItem>
          </template>
        </ContextMenuContent>
      </ContextMenuPortal>
    </ContextMenuRoot>
  </li>
</template>

<style scoped>
.fav-item { list-style: disc; margin-left: 2.125rem; padding-left: 0; }
.fav-item::marker { color: var(--on-navy-muted); }
.fav-row { display: flex; align-items: center; border-radius: var(--radius-nav); }
.fav-row:hover { background: var(--navy-hover); }
.fav-row.current { background: var(--linen); }
.fav-link { flex: 1; min-width: 0; background: none !important; padding: 0 4px 0 8px; min-height: 36px; }
.fav-row.current .fav-link { color: var(--navy) !important; font-weight: 700; }
.fav-name { min-width: 0; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.fav-badge { flex: none; margin-left: 4px; text-decoration: none; }
.fav-more {
  all: unset; box-sizing: border-box; flex: none; display: inline-grid; place-content: center; width: 32px; height: 32px; margin-right: 4px;
  border-radius: 8px; color: var(--linen); cursor: pointer; opacity: 0;
}
.fav-row.current .fav-more { color: var(--navy); }
.fav-row:hover .fav-more, .fav-row:focus-within .fav-more, .fav-more[data-state='open'] { opacity: 1; }
.fav-more:hover { background: var(--navy-line); }
.fav-row.current .fav-more:hover { background: var(--sea-soft); }
.fav-more:focus-visible { outline: 3px solid var(--linen); outline-offset: -2px; }
.fav-row.current .fav-more:focus-visible { outline-color: var(--navy); }
.fav-more :deep(.icon) { width: 18px; height: 18px; }
@media (hover: none) { .fav-more { opacity: 1; } }
</style>
