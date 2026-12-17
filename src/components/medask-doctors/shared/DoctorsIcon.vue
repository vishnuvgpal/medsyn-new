<script setup lang="ts">
import { computed } from 'vue'

const props = withDefaults(
  defineProps<{
    name:
      | 'arrow-right'
      | 'bookmark'
      | 'check'
      | 'chevron-down'
      | 'chevron-left'
      | 'close'
      | 'copy'
      | 'document'
      | 'download'
      | 'gift'
      | 'info'
      | 'alert'
      | 'list'
      | 'menu'
      | 'more-vertical'
      | 'paperclip'
      | 'plus'
      | 'refresh'
      | 'search'
      | 'sidebar'
      | 'send'
      | 'star'
      | 'upload'
      | 'user'
      | 'users'
    size?: number
    strokeWidth?: number
  }>(),
  {
    size: 16,
    strokeWidth: 2,
  },
)

interface IconLine {
  type: 'path' | 'line' | 'polyline' | 'circle'
  attrs: Record<string, string | number>
}

const linesByName: Record<string, IconLine[]> = {
  'arrow-right': [
    { type: 'line', attrs: { x1: 5, y1: 12, x2: 19, y2: 12 } },
    { type: 'polyline', attrs: { points: '12 5 19 12 12 19' } },
  ],
  sidebar: [
    { type: 'path', attrs: { d: 'M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z' } },
    { type: 'line', attrs: { x1: 9, y1: 3, x2: 9, y2: 21 } },
  ],
  users: [
    { type: 'path', attrs: { d: 'M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2' } },
    { type: 'circle', attrs: { cx: 9, cy: 7, r: 4 } },
    { type: 'path', attrs: { d: 'M22 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75' } },
  ],
  bookmark: [{ type: 'path', attrs: { d: 'M6 4h12v16l-6-4-6 4z' } }],
  check: [{ type: 'polyline', attrs: { points: '20 6 9 17 4 12' } }],
  'chevron-down': [{ type: 'polyline', attrs: { points: '6 9 12 15 18 9' } }],
  'chevron-left': [{ type: 'polyline', attrs: { points: '15 18 9 12 15 6' } }],
  close: [
    { type: 'line', attrs: { x1: 18, y1: 6, x2: 6, y2: 18 } },
    { type: 'line', attrs: { x1: 6, y1: 6, x2: 18, y2: 18 } },
  ],
  copy: [
    { type: 'path', attrs: { d: 'M9 9h10v10H9z' } },
    { type: 'path', attrs: { d: 'M5 15H4a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v1' } },
  ],
  document: [
    { type: 'path', attrs: { d: 'M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z' } },
    { type: 'polyline', attrs: { points: '14 2 14 8 20 8' } },
  ],
  download: [
    { type: 'path', attrs: { d: 'M12 4v12' } },
    { type: 'polyline', attrs: { points: '7 11 12 16 17 11' } },
    { type: 'path', attrs: { d: 'M4 18v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2' } },
  ],
  refresh: [
    { type: 'path', attrs: { d: 'M20 11a8 8 0 0 0-13.7-5.3L4 8' } },
    { type: 'polyline', attrs: { points: '4 3 4 8 9 8' } },
    { type: 'path', attrs: { d: 'M4 13a8 8 0 0 0 13.7 5.3L20 16' } },
    { type: 'polyline', attrs: { points: '20 21 20 16 15 16' } },
  ],
  alert: [
    { type: 'path', attrs: { d: 'M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z' } },
    { type: 'line', attrs: { x1: 12, y1: 9, x2: 12, y2: 13 } },
    { type: 'line', attrs: { x1: 12, y1: 17, x2: 12.01, y2: 17 } },
  ],
  gift: [
    { type: 'path', attrs: { d: 'M20 12v8a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-8' } },
    { type: 'line', attrs: { x1: 12, y1: 12, x2: 12, y2: 22 } },
    { type: 'line', attrs: { x1: 4, y1: 12, x2: 20, y2: 12 } },
    { type: 'path', attrs: { d: 'M12 12H7a2 2 0 0 1 0-4c1.3 0 2-.7 3-2 .8-1 1.4-2 2-2 1 0 2 1 2 2 0 1.5-1 3-2 4z' } },
    { type: 'path', attrs: { d: 'M12 12h5a2 2 0 0 0 0-4c-1.3 0-2-.7-3-2-.8-1-1.4-2-2-2-1 0-2 1-2 2 0 1.5 1 3 2 4z' } },
  ],
  info: [
    { type: 'circle', attrs: { cx: 12, cy: 12, r: 10 } },
    { type: 'line', attrs: { x1: 12, y1: 16, x2: 12, y2: 12 } },
    { type: 'line', attrs: { x1: 12, y1: 8, x2: 12.01, y2: 8 } },
  ],
  list: [
    { type: 'line', attrs: { x1: 8, y1: 6, x2: 21, y2: 6 } },
    { type: 'line', attrs: { x1: 8, y1: 12, x2: 21, y2: 12 } },
    { type: 'line', attrs: { x1: 8, y1: 18, x2: 21, y2: 18 } },
    { type: 'circle', attrs: { cx: 4, cy: 6, r: 1 } },
    { type: 'circle', attrs: { cx: 4, cy: 12, r: 1 } },
    { type: 'circle', attrs: { cx: 4, cy: 18, r: 1 } },
  ],
  menu: [
    { type: 'line', attrs: { x1: 3, y1: 12, x2: 21, y2: 12 } },
    { type: 'line', attrs: { x1: 3, y1: 6, x2: 21, y2: 6 } },
    { type: 'line', attrs: { x1: 3, y1: 18, x2: 21, y2: 18 } },
  ],
  'more-vertical': [
    { type: 'circle', attrs: { cx: 12, cy: 5, r: 1.2 } },
    { type: 'circle', attrs: { cx: 12, cy: 12, r: 1.2 } },
    { type: 'circle', attrs: { cx: 12, cy: 19, r: 1.2 } },
  ],
  paperclip: [{ type: 'path', attrs: { d: 'M21.44 11.05 12 20.5a5.5 5.5 0 1 1-7.78-7.78l9.2-9.19a3.5 3.5 0 1 1 4.95 4.95L9.17 17.67a1.5 1.5 0 0 1-2.12-2.12l8.49-8.48' } }],
  plus: [
    { type: 'line', attrs: { x1: 12, y1: 5, x2: 12, y2: 19 } },
    { type: 'line', attrs: { x1: 5, y1: 12, x2: 19, y2: 12 } },
  ],
  search: [
    { type: 'circle', attrs: { cx: 11, cy: 11, r: 8 } },
    { type: 'line', attrs: { x1: 21, y1: 21, x2: 16.65, y2: 16.65 } },
  ],
  send: [
    { type: 'line', attrs: { x1: 22, y1: 2, x2: 11, y2: 13 } },
    { type: 'polyline', attrs: { points: '22 2 15 22 11 13 2 9 22 2' } },
  ],
  star: [{ type: 'path', attrs: { d: 'm12 3 2.9 5.88 6.5.95-4.7 4.58 1.11 6.47L12 17.77 6.19 20.88 7.3 14.41 2.6 9.83l6.5-.95z' } }],
  upload: [
    { type: 'path', attrs: { d: 'M12 16V4' } },
    { type: 'polyline', attrs: { points: '7 9 12 4 17 9' } },
    { type: 'path', attrs: { d: 'M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2' } },
  ],
  user: [
    { type: 'path', attrs: { d: 'M20 21a8 8 0 0 0-16 0' } },
    { type: 'circle', attrs: { cx: 12, cy: 7, r: 4 } },
  ],
}

const svgLines = computed<IconLine[]>(() => {
  return linesByName[props.name] ?? []
})
</script>

<template>
  <svg
    :width="props.size"
    :height="props.size"
    viewBox="0 0 24 24"
    fill="none"
    xmlns="http://www.w3.org/2000/svg"
    stroke="currentColor"
    :stroke-width="props.strokeWidth"
    stroke-linecap="round"
    stroke-linejoin="round"
    aria-hidden="true"
  >
    <template v-for="(line, index) in svgLines" :key="`${props.name}-${index}`">
      <path v-if="line.type === 'path'" v-bind="line.attrs" />
      <line v-else-if="line.type === 'line'" v-bind="line.attrs" />
      <polyline v-else-if="line.type === 'polyline'" v-bind="line.attrs" />
      <circle v-else-if="line.type === 'circle'" v-bind="line.attrs" />
    </template>
  </svg>
</template>
