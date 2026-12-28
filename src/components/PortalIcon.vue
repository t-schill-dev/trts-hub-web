<script setup lang="ts">
// Simple outline icons (24 px grid). Decoration only: the label next to each
// icon carries the meaning, so every icon is hidden from screen readers.
defineProps<{ name: keyof typeof PATHS }>();
</script>

<script lang="ts">
export const PATHS = {
  home: ['M3 10.5 12 3l9 7.5', 'M5 9.5V21h14V9.5', 'M10 21v-6h4v6'],
  flag: ['M5 21V4', 'M5 4h11l-2 4 2 4H5'],
  layers: ['m12 3 9 5-9 5-9-5 9-5z', 'm3 13 9 5 9-5'],
  bulb: ['M9 18h6', 'M10 21h4', 'M12 3a6 6 0 0 0-4 10.5c.8.8 1 1.5 1 2.5h6c0-1 .2-1.7 1-2.5A6 6 0 0 0 12 3z'],
  message: ['M21 12a8 8 0 0 1-11.6 7.1L4 20l1-4.6A8 8 0 1 1 21 12z'],
  folder: ['M3 6a1 1 0 0 1 1-1h5l2 2h9a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1z'],
  mail: ['M3 6h18v12H3z', 'm3 7 9 6 9-6'],
  chart: ['M4 20V10', 'M10 20V4', 'M16 20v-7', 'M3 20h18'],
  receipt: ['M5 3h14v18l-2.3-1.5L14.3 21 12 19.5 9.7 21l-2.4-1.5L5 21z', 'M9 8h6', 'M9 12h6'],
  bell: ['M6 9a6 6 0 0 1 12 0c0 6 2 8 2 8H4s2-2 2-8', 'M10 20a2 2 0 0 0 4 0'],
  help: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M9.5 9.5a2.5 2.5 0 0 1 4.8 1c0 1.7-2.3 2-2.3 3.5', 'M12 17h.01'],
  user: ['M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M4 21a8 8 0 0 1 16 0'],
  grip: ['M9 6h.01', 'M15 6h.01', 'M9 12h.01', 'M15 12h.01', 'M9 18h.01', 'M15 18h.01'],
  more: ['M5 12h.01', 'M12 12h.01', 'M19 12h.01'],
  external: ['M14 4h6v6', 'M20 4 11 13', 'M18 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1h5'],
  check: ['m5 12 5 5 9-10'],
  /** A file sent with an email. */
  paperclip: ['m21 11-8.5 8.5a5 5 0 0 1-7-7L14 4a3.5 3.5 0 0 1 5 5l-8.5 8.5a2 2 0 0 1-3-3L15 7'],
  /** A checklist: a task. */
  tasks: ['M4 5h6v6H4z', 'm5.5 8 1.5 1.5L9 7', 'M14 7h7', 'M4 15h6v6H4z', 'M14 18h7'],
  star: ['m12 3.5 2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.8-5.3 2.8 1-6-4.4-4.2 6-.9z'],
  chevron: ['m6 9 6 6 6-6'],
  plus: ['M12 5v14', 'M5 12h14'],
  /** Three lines: show or hide a side menu. */
  menu: ['M4 6h16', 'M4 12h16', 'M4 18h16'],
  list: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
  sun: ['M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8z', 'M12 2v2', 'M12 20v2', 'M4.9 4.9l1.4 1.4', 'M17.7 17.7l1.4 1.4', 'M2 12h2', 'M20 12h2', 'M4.9 19.1l1.4-1.4', 'M17.7 6.3l1.4-1.4'],
  gear: ['M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z', 'M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z'],
  calendar: ['M4 6h16v14H4z', 'M4 10h16', 'M8 3v4', 'M16 3v4'],
  board: ['M4 4h6v16H4z', 'M14 4h6v10h-6z'],
  users: ['M9 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6z', 'M3 20a6 6 0 0 1 12 0', 'M16 5.5a3 3 0 0 1 0 5.5', 'M18 14.5a6 6 0 0 1 3 5.5'],
  funnel: ['M3 5h18l-7 8v6l-4-2v-4z'],
  sliders: ['M4 7h9', 'M17 7h3', 'M13 5v4', 'M4 17h3', 'M11 17h9', 'M7 15v4'],
  eye: ['M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12z', 'M12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z'],
  signout: ['M9 21H5a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h4', 'm16 17 5-5-5-5', 'M21 12H9'],
  upload: ['M12 16V4', 'm7 9 5-5 5 5', 'M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3'],
  download: ['M12 4v12', 'm7 11 5 5 5-5', 'M4 16v3a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-3'],
  trash: ['M4 7h16', 'M9 7V4h6v3', 'M6 7l1 13h10l1-13', 'M10 11v6', 'M14 11v6'],
  pencil: ['m4 20 1-4L16.5 4.5a2.1 2.1 0 0 1 3 3L8 19z', 'm14.5 6.5 3 3'],
  send: ['M21 3 3 10.5l6.5 2.5L12 19.5z', 'M21 3 9.5 13'],
  close: ['M6 6l12 12', 'M18 6 6 18'],
  printer: ['M7 9V4h10v5', 'M7 17H4v-7h16v7h-3', 'M7 14h10v6H7z'],
  undo: ['M9 7 4 12l5 5', 'M4 12h10a6 6 0 0 1 0 12'],
  link: ['M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7L12 6.3', 'M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1'],
  archive: ['M3 5h18v4H3z', 'M5 9v10h14V9', 'M10 13h4'],
  arrowUp: ['M12 19V5', 'm6 11 6-6 6 6'],
  arrowDown: ['M12 5v14', 'm6 13 6 6 6-6'],
  arrowLeft: ['M19 12H5', 'm11 6-6 6 6 6'],
  arrowRight: ['M5 12h14', 'm13 6 6 6-6 6'],
  ban: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M5.6 5.6l12.8 12.8'],
  /** The click icon from the websites: a cursor with rays (decision D17; DESIGN.md: Shapes). */
  refresh: ['M20 11a8 8 0 0 0-14.5-3.5L4 9', 'M4 4v5h5', 'M4 13a8 8 0 0 0 14.5 3.5L20 15', 'M20 20v-5h-5'],
  /** An envelope; the dot at the top left is drawn in the template. */
  mailUnread: ['M4 9h16v11H4z', 'm4 10 8 5.5 8-5.5'],
  mailOpen: ['M3 9l9-6 9 6v11H3z', 'm3 9 9 6 9-6'],
  sparkles: ['M11 3l1.9 5.1L18 10l-5.1 1.9L11 17l-1.9-5.1L4 10l5.1-1.9z', 'M19 15l.8 2.2L22 18l-2.2.8L19 21l-.8-2.2L16 18l2.2-.8z'],
  smile: ['M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18z', 'M8.5 14a4 4 0 0 0 7 0', 'M9 9.5h.01', 'M15 9.5h.01'],
  briefcase: ['M4 8h16v11H4z', 'M9 8V5h6v3', 'M4 13h16'],
  shorten: ['M4 12h6', 'M20 12h-6', 'm7 9 3 3-3 3', 'm17 9-3 3 3 3'],
  lines: ['M4 6h10', 'M4 12h16', 'M4 18h7'],
  save: ['M5 4h11l3 3v13H5z', 'M8 4v5h7V4', 'M8 20v-6h8v6'],
  copy: ['M9 9h11v11H9z', 'M5 15V4h11'],
  click: ['M10 10l9.5 3.6-4.2 1.6-1.6 4.2z', 'M7 3.5v3', 'M3.5 7h3', 'M4.4 4.4l2.1 2.1', 'M10.5 4.8l-1 1.7', 'M4.8 10.5l1.7-1'],
} as const;
</script>

<template>
  <svg class="icon" viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor"
    stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">
    <path v-for="(d, i) in PATHS[name]" :key="i" :d="d" />
    <circle v-if="name === 'mailUnread'" cx="6" cy="5" r="2.6" fill="currentColor" stroke="none" />
  </svg>
</template>
