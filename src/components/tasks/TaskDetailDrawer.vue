<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import type { Task, TaskReminder, ReminderUnit } from '../../types/task'
import { formatRecurrence } from '../../utils/taskSchedule'
import { taskApi } from '../../api/taskApi' 

const props = defineProps<{
  task: Task | null
  isOpen: boolean
}>()
const reminders = ref<TaskReminder[]>([])
const isLoadingReminders = ref(false)

const emit = defineEmits<{
  (e: 'close'): void
  (e: 'toggle', instanceId: number): void
  (e: 'edit', task: Task): void
  (e: 'delete', id: number): void
}>()

const primaryLabel = computed(() => props.task?.labels?.[0] || props.task?.label)

async function loadReminders(taskId: number) {
  isLoadingReminders.value = true
  try {
    reminders.value = await taskApi.getTaskReminders(taskId)
  } catch {
    reminders.value = []
  } finally {
    isLoadingReminders.value = false
  }
}

watch(
  () => [props.isOpen, props.task?.id],
  ([isOpen, taskId]) => {
    if (isOpen && typeof taskId === 'number') {
      loadReminders(taskId)
    } else {
      reminders.value = []
    }
  },
  { immediate: true }
)

function formatLeadTime(amount: number, unit: ReminderUnit): string {
  if (unit === 'minutes') return `${amount} Min. vorher`
  if (unit === 'hours') return amount === 1 ? '1 Std. vorher' : `${amount} Std. vorher`
  if (unit === 'days') return amount === 1 ? '1 Tag vorher' : `${amount} Tage vorher`
  if (unit === 'weeks') return amount === 1 ? '1 Woche vorher' : `${amount} Wochen vorher`
  return `${amount} ${unit} vorher`
}

function calculateReminderTime(dueDateStr: string, dueTimeStr: string | null | undefined, amount: number, unit: ReminderUnit): string {
  const timePart = dueTimeStr ? dueTimeStr.slice(0, 5) : '09:00'
  const target = new Date(`${dueDateStr}T${timePart}:00`)
  if (isNaN(target.getTime())) return ''

  const reminderDate = new Date(target)
  if (unit === 'minutes') {
    reminderDate.setMinutes(reminderDate.getMinutes() - amount)
  } else if (unit === 'hours') {
    reminderDate.setHours(reminderDate.getHours() - amount)
  } else if (unit === 'days') {
    reminderDate.setDate(reminderDate.getDate() - amount)
  } else if (unit === 'weeks') {
    reminderDate.setDate(reminderDate.getDate() - amount * 7)
  }

  const day = String(reminderDate.getDate()).padStart(2, '0')
  const month = String(reminderDate.getMonth() + 1).padStart(2, '0')
  const year = reminderDate.getFullYear()
  const hours = String(reminderDate.getHours()).padStart(2, '0')
  const minutes = String(reminderDate.getMinutes()).padStart(2, '0')

  return `${day}.${month}.${year}, ${hours}:${minutes} Uhr`
}
</script>

<template>
  <div v-if="isOpen" class="drawer-overlay" @click.self="emit('close')">
    <aside class="drawer" role="dialog" aria-labelledby="task-drawer-title" @keydown.esc.stop="emit('close')">
      <div class="drawer-header">
        <div>
          <span v-if="primaryLabel" class="label-badge">
            {{ primaryLabel.name }}
          </span>
          <h2 class="drawer-title" id="task-drawer-title">{{ task?.title }}</h2>
        </div>
        <button type="button" class="close-button" aria-label="Schließen" @click="emit('close')">
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="m4 4 8 8m0-8-8 8"/></svg>
        </button>
      </div>

      <div class="drawer-body" v-if="task">
        <p v-if="task.description" class="drawer-desc">{{ task.description }}</p>

        <div class="detail-grid">
          <div class="detail-item">
            <span class="detail-label">Fällig</span>
            <strong class="detail-value">
              {{ task.dueDate }}{{ task.dueTime ? ` · ${task.dueTime.slice(0, 5)}` : '' }}
            </strong>
          </div>

          <div class="detail-item">
            <span class="detail-label">Zugewiesen</span>
            <strong class="detail-value">{{ task.assignee?.name || 'Nicht zugewiesen' }}</strong>
          </div>

          <div class="detail-item">
            <span class="detail-label">Wiederholung</span>
            <strong class="detail-value">{{ task.recurrence ? formatRecurrence(task.recurrence) : 'Einmalig' }}</strong>
          </div>


          <div class="detail-item">
            <span class="detail-label">Status</span>
            <strong class="detail-value" :class="task.completed ? 'status-done' : 'status-open'">
              {{ task.completed ? 'Erledigt' : 'Offen' }}
            </strong>
          </div>

        </div>

        <div class="reminders-section">
          <span class="detail-label">Gespeicherte Erinnerungen</span>

          <div v-if="isLoadingReminders" class="reminders-loading">
            Erinnerungen werden geladen...
          </div>

          <div v-else-if="reminders.length > 0" class="reminders-list">
            <div v-for="item in reminders" :key="item.id" class="reminder-row">
              <div class="reminder-info">
                <strong class="reminder-lead">{{ formatLeadTime(item.amount, item.unit) }}</strong>
                <span v-if="task.dueDate" class="reminder-time">
                  Zeitpunkt: {{ calculateReminderTime(task.dueDate, task.dueTime, item.amount, item.unit) }}
                </span>
              </div>
              <span class="reminder-status-badge" :class="item.isActive ? 'badge-active' : 'badge-inactive'">
                {{ item.isActive ? 'Aktiv' : 'Inaktiv' }}
              </span>
            </div>
          </div>

          <div v-else-if="task.reminder" class="reminder-row">
            <div class="reminder-info">
              <strong class="reminder-lead">{{ task.reminder }}</strong>
            </div>
            <span class="reminder-status-badge badge-active">Aktiv</span>
          </div>

          <div v-else class="reminder-empty">
            Keine Erinnerungen hinterlegt
          </div>
        </div>

        <div v-if="task.recurrence" class="recurring-note">
          Beim Abschliessen wird nur diese einzelne Instanz als erledigt markiert. Zukünftige Instanzen bleiben offen.
        </div>
      </div>

      <div class="drawer-footer" v-if="task">
        <button type="button" class="secondary-button delete-button" @click="emit('delete', task.id)">Löschen</button>
        <button type="button" class="secondary-button" @click="emit('edit', task)">Bearbeiten</button>
        <button 
          type="button" 
          :class="task.completed ? 'secondary-button' : 'primary-button'"
          @click="emit('toggle', task.instanceId)"
        >
          {{ task.completed ? 'Wieder öffnen' : 'Als erledigt markieren' }}
        </button>
      </div>
    </aside>
  </div>
</template>

<style scoped>
.drawer-overlay {
  position: fixed;
  inset: 0;
  background: rgba(23, 42, 34, .22);
  z-index: 1200;
  display: flex;
  justify-content: flex-end;
}

.drawer {
  width: 100%;
  max-width: 480px;
  background: #fff;
  height: 100%;
  display: flex;
  flex-direction: column;
  box-shadow: -10px 0 30px rgba(0, 0, 0, 0.08);
  animation: slideIn 0.25s ease-out;
}

@keyframes slideIn {
  from { transform: translateX(100%); }
  to { transform: translateX(0); }
}

.drawer-header {
  padding: 24px 28px;
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  border-bottom: 1px solid var(--bg-main);
}

.drawer-title {
  font-size: 1.5rem;
  overflow-wrap: anywhere;
  font-weight: 700;
  color: var(--text-primary);
  line-height: 1.3;
}

.close-button {
  width: 32px;
  height: 32px;
  flex-shrink: 0;
  border-radius: 8px;
  background: var(--bg-main);
  border: 1px solid var(--border-color);
  color: var(--text-secondary);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 0.9rem;
}

.close-button:hover {
  background: var(--bg-main);
  color: var(--text-primary);
}

.drawer-body {
  padding: 28px;
  flex: 1;
  overflow-y: auto;
}

.drawer-desc {
  color: var(--text-secondary);
  font-size: 0.95rem;
  line-height: 1.5;
  margin-bottom: 24px;
}

.detail-grid {
  margin-bottom: 24px;
  border-top: 1px solid var(--border-color);
}

.detail-item {
  display: grid;
  grid-template-columns: minmax(0, 120px) minmax(0, 1fr);
  gap: 10px;
  align-items: baseline;
  padding: 12px 0;
  border-bottom: 1px solid var(--border-color);
  overflow-wrap: anywhere;
}

.detail-label {
  font-size: 0.75rem;
  color: #66756d;
  font-weight: 600;
}

.detail-value {
  font-size: 0.9rem;
  color: var(--text-primary);
  font-weight: 600;
}

.status-open {
  color: #D97706;
}

.status-done {
  color: #16A34A;
}

.recurring-note {
  background: #FFFBEB;
  border: 1px solid #FDE68A;
  color: #B45309;
  border-radius: 12px;
  padding: 12px 14px;
  font-size: 0.82rem;
  line-height: 1.4;
}

.drawer-footer {
  padding: 20px 28px;
  border-top: 1px solid var(--bg-main);
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  flex-wrap: wrap;
}

.delete-button { margin-right: auto; }

.secondary-button {
  padding: 10px 16px;
  border-radius: 10px;
  background: var(--bg-main);
  border: 1px solid var(--border-color);
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-secondary);
}

.primary-button {
  padding: 10px 18px;
  border-radius: 10px;
  background: var(--primary);
  color: #fff;
  font-size: 0.85rem;
  font-weight: 600;
}

.label-badge {
  display: block;
  margin-bottom: 6px;
  color: var(--text-secondary);
  font-size: .78rem;
}

.reminders-section {
  background: var(--bg-main);
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 14px 16px;
  margin-bottom: 20px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}

.reminders-list {
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.reminder-row {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: #fff;
  border: 1px solid var(--border-color);
  border-radius: 8px;
}

.reminder-info {
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.reminder-lead {
  font-size: 0.88rem;
  color: var(--text-primary);
  font-weight: 600;
}

.reminder-time {
  font-size: 0.78rem;
  color: var(--text-secondary);
}

.reminder-status-badge {
  font-size: 0.72rem;
  font-weight: 600;
  padding: 3px 8px;
  border-radius: 12px;
}

.badge-active {
  background-color: #DCFCE7;
  color: #16A34A;
}

.badge-inactive {
  background-color: var(--bg-main);
  color: var(--text-secondary);
}

.reminders-loading,
.reminder-empty {
  font-size: 0.82rem;
  color: #66756d;
  font-style: italic;
  padding: 4px 0;
}
@media (prefers-reduced-motion: reduce) {
  .drawer { animation: none; }
}

@media (max-width: 480px) {
  .drawer-header, .drawer-body, .drawer-footer { padding-inline: 16px; }
}
</style>
