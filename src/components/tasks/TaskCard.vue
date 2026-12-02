<script setup lang="ts">
import { computed } from 'vue'
import type { Task, TaskLabel } from '../../types/task'

const props = defineProps<{
  task: Task
}>()

const emit = defineEmits<{
  (e: 'toggle', instanceId: number): void
  (e: 'click', task: Task): void
}>()

const labels = computed<TaskLabel[]>(() => {
  if (props.task.labels?.length) return props.task.labels
  return props.task.label ? [props.task.label] : []
})

const recurrenceLabels: Record<string, string> = {
  daily: 'Täglich',
  weekly: 'Wöchentlich',
  monthly_day: 'Monatlich',
  monthly_weekday: 'Monatlich',
  yearly: 'Jährlich',
}

const recurrenceLabel = computed(() => {
  const recurrence = props.task.recurrence
  if (!recurrence) return ''
  const type = typeof recurrence === 'string' ? recurrence : recurrence.type
  return recurrenceLabels[type] ?? type
})

const isDueToday = computed(() => {
  const today = new Date().toLocaleDateString('sv-SE')
  return props.task.dueDate === today || props.task.dueDate === 'Heute'
})

const dueDateLabel = computed(() => {
  const date = props.task.dueDate
  const isoDate = date.match(/^(\d{4})-(\d{2})-(\d{2})$/)
  if (!isoDate) return date

  const [, year, month, day] = isoDate
  const formatted = `${day}.${month}.${year}`
  return isDueToday.value ? `Heute, ${formatted}` : formatted
})
</script>

<template>
  <div 
    class="task-card" 
    :class="{ 'is-completed': props.task.completed }"
    @click="emit('click', props.task)"
  >
    <div class="card-header">
      <div>
        <h3 class="task-title">{{ props.task.title }}</h3>
        <span v-if="props.task.completed" class="task-completion">Erledigt</span>
      </div>

      <button 
        type="button" 
        class="checkbox-btn" 
        :class="{ checked: props.task.completed }"
        @click.stop="emit('toggle', props.task.instanceId)"
        :aria-label="props.task.completed ? 'Wieder öffnen' : 'Als erledigt markieren'" :aria-pressed="props.task.completed"
      >
        <svg v-if="props.task.completed" viewBox="0 0 24 24" width="14" height="14" stroke="white" stroke-width="3" fill="none">
          <polyline points="20 6 9 17 4 12"></polyline>
        </svg>
      </button>
    </div>

    <div class="due-row" :class="{ 'due-today': isDueToday && !props.task.completed }">
      <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" stroke-width="2">
        <rect x="3" y="4" width="18" height="18" rx="2"></rect>
        <line x1="3" y1="10" x2="21" y2="10"></line>
      </svg>
      <span>{{ dueDateLabel }}{{ props.task.dueTime ? ` · ${props.task.dueTime.slice(0, 5)}` : '' }}</span>
    </div>

    <div v-if="labels.length" class="card-labels">
      <span v-for="label in labels" :key="label.id" class="label-badge" :class="`label-${label.color}`">
        {{ label.name }}
      </span>
    </div>

    <div v-if="recurrenceLabel || props.task.reminder" class="chips-row">
      <div v-if="recurrenceLabel" class="chip recurrence-chip">
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M17 2l4 4-4 4"></path>
          <path d="M3 11v-1a4 4 0 0 1 4-4h14"></path>
          <path d="M7 22l-4-4 4-4"></path>
          <path d="M21 13v1a4 4 0 0 1-4 4H3"></path>
        </svg>
        <span>Wiederholung: {{ recurrenceLabel }}</span>
      </div>

      <div v-if="props.task.reminder" class="chip">
        <svg viewBox="0 0 24 24" width="13" height="13" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M6 3h12l4 9-4 9H6l-4-9 4-9z"></path>
        </svg>
        <span>{{ props.task.reminder }}</span>
      </div>
    </div>

    <div class="card-footer">
      <div class="assignee-box">
        <div v-if="props.task.assignee" class="assignee-avatar" aria-hidden="true">
          {{ props.task.assignee.initials }}
        </div>
        <span class="assignee-name">{{ props.task.assignee?.name || 'Nicht zugewiesen' }}</span>
      </div>

      <button type="button" class="more-btn" aria-label="Taskdetails anzeigen" @click.stop="emit('click', props.task)">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
          <circle cx="5" cy="12" r="2"></circle>
          <circle cx="12" cy="12" r="2"></circle>
          <circle cx="19" cy="12" r="2"></circle>
        </svg>
      </button>
    </div>
  </div>
</template>

<style scoped>
.task-card {
  min-width: 0;
  overflow-wrap: anywhere;
  background: #fff;
  transition: background-color 140ms ease;
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 20px;
  display: flex;
  flex-direction: column;
  cursor: pointer;
}

.task-card:hover {
  border-color: #CBD5E1;
}

.task-card.is-completed {
  background-color: var(--primary-light);
}

.task-card.is-completed .task-title {
  color: var(--text-secondary);
}

.task-completion { color: var(--primary-hover); font-size: .75rem; font-weight: 650; }

.card-header {
  gap: 8px;
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  margin-bottom: 12px;
}

.card-labels {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-bottom: 12px;
}

.label-badge {
  max-width: 100%;
  font-size: 0.72rem;
  font-weight: 600;
  padding: 4px 10px;
  border-radius: 6px;
}

.label-development {
  background-color: #EEF2FF;
  color: #4F46E5;
}

.label-schule {
  background-color: #F3E8FF;
  color: #9333EA;
}

.label-it {
  background-color: #E0F2FE;
  color: #075985;
}

.label-design {
  background-color: #FEE2E2;
  color: #B91C1C;
}

.label-organisation {
  background-color: #FEF3C7;
  color: #92400E;
}

.checkbox-btn {
  flex-shrink: 0;
  width: 22px;
  height: 22px;
  border: 2px solid #CBD5E1;
  border-radius: 7px;
  display: flex;
  align-items: center;
  justify-content: center;
  background: #fff;
}

.checkbox-btn:hover {
  border-color: var(--primary);
}

.checkbox-btn.checked {
  background: var(--primary);
  border-color: var(--primary);
}

.task-title {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.35;
}

.due-row {
  display: flex;
  align-items: center;
  gap: 6px;
  font-size: 0.8rem;
  color: var(--text-secondary);
  font-weight: 500;
  margin-bottom: 12px;
}

.due-row.due-today {
  color: #92400E;
}

.chips-row {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
  margin-bottom: 12px;
}

.chip {
  max-width: 100%;
  min-width: 0;
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 4px 9px;
  background-color: var(--bg-main);
  border: 1px solid var(--border-color);
  border-radius: 8px;
  font-size: 0.75rem;
  color: var(--text-secondary);
  font-weight: 500;
}

.due-row svg, .chip svg {
  flex-shrink: 0;
}

.recurrence-chip {
  background-color: #EEF2FF;
  border-color: #E0E7FF;
  color: #4338CA;
}

.card-footer {
  gap: 12px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  margin-top: auto;
  padding-top: 14px;
  border-top: 1px solid var(--bg-main);
}

.assignee-box {
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}

.assignee-avatar {
  flex-shrink: 0;
  width: 26px;
  height: 26px;
  background: #245e48;
  color: #fff;
  font-size: 0.7rem;
  font-weight: 700;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
}

.assignee-name {
  font-size: 0.8rem;
  font-weight: 500;
  color: var(--text-secondary);
}

.more-btn {
  flex-shrink: 0;
  color: #66756d;
  padding: 4px;
  border-radius: 6px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.more-btn:hover {
  color: var(--text-primary);
  background-color: var(--bg-main);
}
@media (prefers-reduced-motion: reduce) {
  .task-card { transition: none; }
}
</style>
