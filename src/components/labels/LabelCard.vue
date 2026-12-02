<script setup lang="ts">
import type { LabelItem } from '../../stores/labelStore'

const props = defineProps<{
  label: LabelItem
  taskCount: number
}>()

const emit = defineEmits<{
  (e: 'delete', id: number): void
}>()
</script>

<template>
  <li class="label-row">
    <span class="label-color" :class="`label-${props.label.color}`" aria-hidden="true"></span>
    <span class="label-name">{{ props.label.name }}</span>
    <span class="task-count">{{ props.taskCount }} {{ props.taskCount === 1 ? 'Task' : 'Tasks' }}</span>
    <button type="button" class="delete-btn"
      :aria-label="`Label ${props.label.name} löschen`" @click="emit('delete', props.label.id)">
      <svg aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.7">
        <path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7" />
      </svg>
    </button>
  </li>
</template>

<style scoped>
.label-row {
  display: grid;
  grid-template-columns: auto minmax(0, 1fr) auto auto;
  gap: 12px;
  align-items: center;
  min-height: 54px;
  padding: 8px 12px;
}
.label-color { width: 9px; height: 9px; border-radius: 50%; }
.label-name { overflow-wrap: anywhere; font-weight: 600; }
.label-development { background: #4f46e5; }
.label-schule { background: #9333ea; }
.label-it { background: #0284c7; }
.label-design { background: #ef4444; }
.label-organisation { background: #b45309; }
.task-count { color: var(--text-secondary); font-size: .82rem; white-space: nowrap; }
.delete-btn { display: grid; place-items: center; width: 34px; height: 34px; color: var(--text-secondary); border-radius: 5px; }
.delete-btn:hover { background: #fdf0ee; color: #a13e32; }
</style>
