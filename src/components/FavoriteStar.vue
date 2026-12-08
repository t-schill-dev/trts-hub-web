<script setup lang="ts">
// A little star beside a client's name: filled when the client is one of my favorites, outline when not. It has no
// button box of its own. A sixth favorite is refused with a short note and the star stays outline (decision D4: at
// most 5). Per company, never per person (D3).
import { ref } from 'vue';
import BaseButton from '../ui/BaseButton.vue';
import BaseTooltip from '../ui/BaseTooltip.vue';
import PortalIcon from './PortalIcon.vue';
import { useFavorites } from '../stores/favorites';

const props = defineProps<{ organizationId: string; name: string }>();
const favorites = useFavorites();
const note = ref('');
function press() {
  const r = favorites.toggle(props.organizationId, props.name);
  note.value = r.ok ? '' : r.note;
}
</script>

<template>
  <span class="fav-star-wrap">
    <BaseTooltip :text="favorites.isFavorite(organizationId) ? 'Remove from favorites' : 'Add to favorites'">
      <BaseButton type="button" variant="link" icon="star" icon-only class="fav-star" :aria-pressed="favorites.isFavorite(organizationId)" @click="press" @blur="note = ''">
        {{ favorites.isFavorite(organizationId) ? `Remove ${name} from favorites` : `Add ${name} to favorites` }}
      </BaseButton>
    </BaseTooltip>
    <span v-if="note" class="fav-note" role="status">{{ note }}</span>
  </span>
</template>

<style scoped>
.fav-star-wrap { display: inline-flex; align-items: center; gap: .5rem; vertical-align: middle; }
.fav-note { font-size: var(--text-caption); font-weight: 400; color: var(--waiting-fg); font-family: var(--font-sans, inherit); }
</style>
