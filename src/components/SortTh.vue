<script setup lang="ts">
import BaseButton from '../ui/BaseButton.vue';
// One sortable column header, the same everywhere (reference: the Contacts list). The header text is the button;
// a small arrow shows the state (two arrows = not sorted by this column). The page owns the sort state: see useColumnSort.
//   <SortTh label="Name" :sorted="sort.ariaSort('name')" @sort="sort.click('name')" />
defineProps<{ label: string; sorted: 'none' | 'ascending' | 'descending' }>();
defineEmits<{ sort: [] }>();
</script>

<template>
  <th scope="col" :aria-sort="sorted">
    <BaseButton type="button" class="th-sort" @click="$emit('sort')">{{ label }}<span class="sort-arrows" aria-hidden="true">{{ sorted === 'none' ? '↕' : sorted === 'ascending' ? '↑' : '↓' }}</span></BaseButton>
  </th>
</template>
