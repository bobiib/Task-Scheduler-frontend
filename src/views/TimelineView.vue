<script setup lang="ts">
import { ref, computed, onMounted, watch } from 'vue'
import type { Task } from '../types/task'
import { useTaskStore } from '../stores/taskStore'
import { useLabelStore } from '../stores/labelStore'
import { useTeamStore } from '../stores/teamStore'
import { taskApi } from '../api/taskApi'
import { isTaskOverdue } from '../composables/useTaskFilters'
import TaskModal from '../components/tasks/TaskModal.vue'
import TaskDetailDrawer from '../components/tasks/TaskDetailDrawer.vue'

interface TimeSlot {
  key: string
  label: string
}

const taskStore = useTaskStore()
const labelStore = useLabelStore()
const teamStore = useTeamStore()

onMounted(() => {
  loadWeek()
  if (taskStore.tasks.length === 0) taskStore.fetchTasks()
  if (labelStore.labels.length === 0) labelStore.fetchLabels()
  if (teamStore.users.length === 0) teamStore.fetchTeams()
})

const isModalOpen = ref(false)
const isDrawerOpen = ref(false)
const selectedInstanceId = ref<number | null>(null)
const editingTask = ref<Task | null>(null)

const searchQuery = ref('')
const selectedUser = ref('Alle')
const selectedLabel = ref('Alle')

const currentDate = ref(new Date())
const weekTasks = ref<Task[]>([])
const isLoadingWeek = ref(false)
const weekError = ref<string | null>(null)

const selectedTask = computed(() =>
  weekTasks.value.find(task => task.instanceId === selectedInstanceId.value) ?? null
)

// Lokales Datum als YYYY-MM-DD, nicht UTC
function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const baseHours = [
  '08', '09', '10', '11', '12',
  '13', '14', '15', '16', '17', '18'
]

// Montag der aktuellen Woche
const startOfWeek = computed(() => {
  const d = new Date(currentDate.value)
  const day = d.getDay()
  const diff = d.getDate() - day + (day === 0 ? -6 : 1)
  return new Date(d.setDate(diff))
})

// Wochentage Mo-So berechnen
const weekDays = computed(() => {
  const days: Array<{
    isoDate: string
    name: string
    formatted: string
    isToday: boolean
  }> = []

  const monday = new Date(startOfWeek.value)
  const todayIso = toIsoDate(new Date())
  const weekdayNames = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So']

  for (let i = 0; i < 7; i++) {
    const d = new Date(monday)
    d.setDate(monday.getDate() + i)
    const isoDate = toIsoDate(d)

    const formatted = d.toLocaleDateString('de-CH', {
      day: '2-digit',
      month: 'short'
    })

    days.push({
      isoDate,
      name: weekdayNames[i] ?? '',
      formatted,
      isToday: isoDate === todayIso
    })
  }
  return days
})

const isCurrentWeek = computed(() => weekDays.value.some(day => day.isToday))

const weekRangeText = computed(() => {
  const first = weekDays.value[0]?.formatted
  const last = weekDays.value[weekDays.value.length - 1]?.formatted
  if (!first || !last) return ''
  const year = startOfWeek.value.getFullYear()
  return `${first} – ${last} ${year}`
})

// Nur die angezeigte Woche aus der API laden
async function loadWeek() {
  const from = weekDays.value[0]?.isoDate
  const to = weekDays.value[weekDays.value.length - 1]?.isoDate
  if (!from || !to) return

  isLoadingWeek.value = true
  weekError.value = null
  try {
    weekTasks.value = await taskApi.getTasks({ from, to })
  } catch (err: unknown) {
    weekTasks.value = []
    weekError.value = err instanceof Error ? err.message : 'Wochendaten konnten nicht geladen werden.'
  } finally {
    isLoadingWeek.value = false
  }
}

watch(() => weekDays.value[0]?.isoDate, loadWeek)
// Nach Anlegen, Bearbeiten, Löschen oder Abhaken neu laden
watch(() => taskStore.tasks, loadWeek, { deep: true })

// Navigation
function prevWeek() {
  const d = new Date(currentDate.value)
  d.setDate(d.getDate() - 7)
  currentDate.value = d
}

function nextWeek() {
  const d = new Date(currentDate.value)
  d.setDate(d.getDate() + 7)
  currentDate.value = d
}

function goToToday() {
  currentDate.value = new Date()
}

// Drawer & Aktionen
function openDetail(task: Task) {
  selectedInstanceId.value = task.instanceId
  isDrawerOpen.value = true
}

async function toggleWeekTask(instanceId: number) {
  const task = weekTasks.value.find(item => item.instanceId === instanceId)
  if (!task) return

  const completed = await taskStore.toggleTask(instanceId, task)
  const currentTask = weekTasks.value.find(item => item.instanceId === instanceId)
  if (currentTask && completed !== undefined) currentTask.completed = completed
}

function closeDrawer() {
  isDrawerOpen.value = false
  selectedInstanceId.value = null
}

function editTask(task: Task) {
  closeDrawer()
  editingTask.value = task
}

function deleteTask(id: number) {
  if (!confirm('Task wirklich löschen?')) return
  closeDrawer()
  taskStore.deleteTask(id)
}

// Filter
const hasActiveFilters = computed(() =>
  searchQuery.value.trim() !== '' || selectedUser.value !== 'Alle' || selectedLabel.value !== 'Alle'
)

function resetFilters() {
  searchQuery.value = ''
  selectedUser.value = 'Alle'
  selectedLabel.value = 'Alle'
}

const filteredTasks = computed(() => {
  return weekTasks.value.filter(task => {
    if (searchQuery.value.trim()) {
      const q = searchQuery.value.toLowerCase()
      const matchTitle = task.title.toLowerCase().includes(q)
      const matchDesc = task.description?.toLowerCase().includes(q) || false
      if (!matchTitle && !matchDesc) return false
    }

    if (selectedUser.value !== 'Alle') {
      if (task.assignee?.name !== selectedUser.value) return false
    }

    if (selectedLabel.value !== 'Alle') {
      const labelName = task.labels?.[0]?.name || task.label?.name
      if (labelName !== selectedLabel.value) return false
    }

    return true
  })
})

function getTaskSlotKey(task: Task): string {
  const hour = task.dueTime ? task.dueTime.slice(0, 2) : '12'
  if (hour < '08') return 'before'
  if (hour > '18') return 'after'
  return hour
}

// Zusatzzeilen vor 08:00 / nach 18:00 nur anzeigen, wenn dort Tasks liegen
const visibleSlots = computed<TimeSlot[]>(() => {
  const hasEarly = filteredTasks.value.some(task => getTaskSlotKey(task) === 'before')
  const hasLate = filteredTasks.value.some(task => getTaskSlotKey(task) === 'after')

  const slots: TimeSlot[] = []
  if (hasEarly) slots.push({ key: 'before', label: 'Vor 08:00' })
  for (const hour of baseHours) {
    slots.push({ key: hour, label: `${hour}:00` })
  }
  if (hasLate) slots.push({ key: 'after', label: 'Nach 18:00' })
  return slots
})

function matchesDay(task: Task, dayIsoDate: string): boolean {
  const todayIso = toIsoDate(new Date())
  return task.dueDate === dayIsoDate || (dayIsoDate === todayIso && task.dueDate === 'Heute')
}

function getDayTaskCount(dayIsoDate: string): number {
  return filteredTasks.value.filter(task => matchesDay(task, dayIsoDate)).length
}

// Tasks nach Tag und Uhrzeit zuordnen und innerhalb des Slots sortieren
function getTasksForSlot(dayIsoDate: string, slotKey: string): Task[] {
  return filteredTasks.value
    .filter(task => matchesDay(task, dayIsoDate) && getTaskSlotKey(task) === slotKey)
    .sort((a, b) => (a.dueTime || '12:00').localeCompare(b.dueTime || '12:00'))
}

const weekSummary = computed(() => {
  const total = filteredTasks.value.length
  const open = filteredTasks.value.filter(task => !task.completed).length
  const overdue = filteredTasks.value.filter(task => isTaskOverdue(task)).length
  return { total, open, overdue }
})

function getLabelColor(task: Task): string {
  const color = task.labels?.[0]?.color || task.label?.color || 'development'
  return `label-${color}`
}

function getTaskAriaLabel(task: Task): string {
  const time = task.dueTime ? task.dueTime.slice(0, 5) : '12:00'
  const status = task.completed ? 'erledigt' : isTaskOverdue(task) ? 'überfällig' : 'offen'
  const assignee = task.assignee ? `, zugewiesen an ${task.assignee.name}` : ''
  return `${task.title}, ${time} Uhr, ${status}${assignee}`
}
</script>

<template>
  <div class="timeline-page">
    <div v-if="taskStore.error || weekError" class="error-banner" role="alert">
      <span>{{ weekError || taskStore.error }}</span>
      <button type="button" class="retry-btn" @click="loadWeek">Erneut laden</button>
    </div>

    <!-- Header -->
    <div class="page-header">
      <div>
        <h1 class="page-title">Timeline</h1>
        <p class="page-subtitle">Behalte alle Tasks auf einer Zeitachse im Blick.</p>
      </div>

      <button type="button" class="btn-primary" @click="isModalOpen = true">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
          <line x1="12" y1="5" x2="12" y2="19"></line>
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
        <span>Neuer Task</span>
      </button>
    </div>

    <!-- Toolbar: Suche & Filter -->
    <div class="toolbar">
      <div class="search-box">
        <svg class="search-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input
          v-model="searchQuery"
          type="text"
          placeholder="Tasks durchsuchen ..."
          aria-label="Tasks in der Timeline durchsuchen"
          class="search-input"
        />
      </div>

      <div class="filter-actions">
        <div class="select-wrapper">
          <select v-model="selectedUser" class="filter-select" aria-label="Nach Person oder Team filtern">
            <option value="Alle">User: Alle</option>
            <option v-for="user in teamStore.users" :key="user.id" :value="user.name">
              {{ user.name }}
            </option>
          </select>
        </div>

        <div class="select-wrapper">
          <select v-model="selectedLabel" class="filter-select" aria-label="Nach Label filtern">
            <option value="Alle">Label: Alle</option>
            <option v-for="label in labelStore.labels" :key="label.id" :value="label.name">
              {{ label.name }}
            </option>
          </select>
        </div>

        <button
          v-if="hasActiveFilters"
          type="button"
          class="reset-filters-btn"
          @click="resetFilters"
        >
          Zurücksetzen
        </button>
      </div>
    </div>

    <!-- Datums-Navigation & Wochenstatus -->
    <div class="timeline-nav-bar">
      <div class="nav-left">
        <div class="nav-controls">
          <button
            type="button"
            class="nav-arrow-btn"
            aria-label="Vorherige Woche"
            title="Vorherige Woche"
            @click="prevWeek"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
          </button>
          <button
            type="button"
            class="today-btn"
            :class="{ 'is-current': isCurrentWeek }"
            :disabled="isCurrentWeek"
            @click="goToToday"
          >
            Heute
          </button>
          <button
            type="button"
            class="nav-arrow-btn"
            aria-label="Nächste Woche"
            title="Nächste Woche"
            @click="nextWeek"
          >
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </button>
        </div>
        <strong class="range-label">{{ weekRangeText }}</strong>
      </div>

      <div class="week-stats">
        <span class="week-stat-pill">
          <strong>{{ weekSummary.total }}</strong> {{ weekSummary.total === 1 ? 'Task' : 'Tasks' }}
        </span>
        <span class="week-stat-pill">
          <strong>{{ weekSummary.open }}</strong> offen
        </span>
        <span v-if="weekSummary.overdue > 0" class="week-stat-pill is-overdue">
          <strong>{{ weekSummary.overdue }}</strong> überfällig
        </span>
      </div>
    </div>

    <div v-if="isLoadingWeek" class="status-banner">
      Woche wird geladen ...
    </div>

    <div v-else-if="filteredTasks.length === 0" class="empty-banner">
      <span>
        {{ hasActiveFilters ? 'Keine Tasks passen zu den aktuellen Filtern in dieser Woche.' : 'Keine Tasks in dieser Woche geplant.' }}
      </span>
      <button v-if="hasActiveFilters" type="button" class="retry-btn" @click="resetFilters">
        Filter zurücksetzen
      </button>
    </div>

    <!-- Kalender-Raster -->
    <div class="calendar-card">
      <div class="calendar-scroll">
        <div class="calendar-grid">
          <!-- Kopfzeile: Wochentage -->
          <div class="calendar-head">
            <div class="time-col-header">Zeit</div>
            <div
              v-for="day in weekDays"
              :key="day.isoDate"
              class="day-col-header"
              :class="{ 'is-today': day.isToday }"
            >
              <div class="day-header-top">
                <span class="day-name">{{ day.name }}</span>
                <span v-if="getDayTaskCount(day.isoDate) > 0" class="day-count-badge">
                  {{ getDayTaskCount(day.isoDate) }}
                </span>
              </div>
              <span class="day-date">{{ day.formatted }}</span>
            </div>
          </div>

          <!-- Zeilen: dynamische Zusatzslots + 08:00 bis 18:00 -->
          <div class="calendar-body">
            <div
              v-for="slot in visibleSlots"
              :key="slot.key"
              class="calendar-row"
              :class="{ 'is-edge-row': slot.key === 'before' || slot.key === 'after' }"
            >
              <!-- Spalte links: Uhrzeit -->
              <div class="time-label-cell">{{ slot.label }}</div>

              <!-- 7 Spalten für Mo bis So -->
              <div
                v-for="day in weekDays"
                :key="day.isoDate"
                class="slot-cell"
                :class="{ 'today-col': day.isToday }"
              >
                <!-- Task-Karten in diesem Slot -->
                <button
                  v-for="task in getTasksForSlot(day.isoDate, slot.key)"
                  :key="task.instanceId"
                  type="button"
                  class="timeline-card"
                  :class="[
                    getLabelColor(task),
                    { 'is-overdue': isTaskOverdue(task), 'is-completed': task.completed }
                  ]"
                  :aria-label="getTaskAriaLabel(task)"
                  @click="openDetail(task)"
                >
                  <div class="card-main">
                    <span class="card-title">{{ task.title }}</span>
                    <span v-if="task.completed" class="completed-check" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="3">
                        <polyline points="20 6 9 17 4 12"></polyline>
                      </svg>
                    </span>
                  </div>

                  <div class="card-meta">
                    <span class="time-badge">
                      <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true">
                        <circle cx="12" cy="12" r="10"></circle>
                        <polyline points="12 6 12 12 16 14"></polyline>
                      </svg>
                      <span>{{ (task.dueTime || '12:00').slice(0, 5) }}</span>
                    </span>

                    <span v-if="task.assignee" class="assignee-badge" :title="task.assignee.name">
                      {{ task.assignee.initials || task.assignee.name.slice(0, 2).toUpperCase() }}
                    </span>
                  </div>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>

    <!-- Modals & Drawer -->
    <TaskDetailDrawer
      :is-open="isDrawerOpen"
      :task="selectedTask"
      @close="closeDrawer"
      @toggle="toggleWeekTask"
      @edit="editTask"
      @delete="deleteTask"
    />

    <TaskModal
      :is-open="isModalOpen || editingTask !== null"
      :task="editingTask"
      @close="isModalOpen = false; editingTask = null"
    />
  </div>
</template>

<style scoped>
.timeline-page {
  display: flex;
  flex-direction: column;
  gap: 20px;
  max-width: 1400px;
  margin: 0 auto;
}

.error-banner,
.empty-banner,
.status-banner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 16px;
  border-radius: 12px;
  font-size: 0.875rem;
}

.error-banner {
  background: #FEF2F2;
  border: 1px solid #FECACA;
  color: #B91C1C;
}

.empty-banner,
.status-banner {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  color: #64748B;
}

.retry-btn,
.reset-filters-btn {
  padding: 7px 12px;
  border-radius: 8px;
  font-size: 0.82rem;
  font-weight: 600;
  background: #F8FAFC;
  border: 1px solid #CBD5E1;
  color: #334155;
  white-space: nowrap;
  transition: background 0.15s, border-color 0.15s;
}

.retry-btn:hover,
.reset-filters-btn:hover {
  background: #F1F5F9;
  border-color: #94A3B8;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.page-title {
  font-size: 1.85rem;
  font-weight: 700;
  color: #1E293B;
  letter-spacing: -0.02em;
}

.page-subtitle {
  color: #64748B;
  margin-top: 4px;
  font-size: 0.95rem;
}

.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  background-color: var(--primary);
  color: #FFFFFF;
  font-weight: 600;
  font-size: 0.9rem;
  padding: 10px 20px;
  border-radius: 12px;
  transition: all 0.2s;
  box-shadow: 0 4px 14px rgba(82, 67, 224, 0.3);
}

.btn-primary:hover {
  background-color: var(--primary-hover);
  box-shadow: 0 6px 20px rgba(82, 67, 224, 0.4);
}

/* Toolbar */
.toolbar {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 16px;
  padding: 12px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
}

.search-box {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1 1 240px;
  min-inline-size: 0;
}

.search-icon {
  color: #94A3B8;
  flex-shrink: 0;
}

.search-input {
  border: none;
  outline: none;
  width: 100%;
  font-size: 0.9rem;
  color: #1E293B;
  font-family: inherit;
  background: transparent;
}

.search-input::placeholder {
  color: #94A3B8;
}

.filter-actions {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 10px;
}

.select-wrapper {
  position: relative;
}

.filter-select {
  padding: 8px 14px;
  background: #F8FAFC;
  border: 1px solid #E2E8F0;
  border-radius: 10px;
  font-size: 0.85rem;
  color: #475569;
  font-family: inherit;
  cursor: pointer;
  transition: border-color 0.15s;
}

.filter-select:hover {
  border-color: #CBD5E1;
}

/* Navigation Bar */
.timeline-nav-bar {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
  padding: 0 4px;
}

.nav-left {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 16px;
}

.nav-controls {
  display: inline-flex;
  align-items: center;
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 12px;
  padding: 3px;
  gap: 4px;
}

.nav-arrow-btn {
  min-inline-size: 32px;
  min-block-size: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: #64748B;
  transition: all 0.15s;
}

.nav-arrow-btn:hover {
  background: #F1F5F9;
  color: #1E293B;
}

.today-btn {
  min-block-size: 32px;
  padding: 6px 14px;
  font-size: 0.85rem;
  font-weight: 600;
  color: #1E293B;
  border-radius: 8px;
  transition: background 0.15s, color 0.15s;
}

.today-btn:hover:not(:disabled) {
  background: #F8FAFC;
}

.today-btn.is-current,
.today-btn:disabled {
  background: var(--primary-light);
  color: var(--primary);
  cursor: default;
}

.range-label {
  font-size: 1.05rem;
  font-weight: 700;
  color: #1E293B;
}

.week-stats {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 8px;
}

.week-stat-pill {
  padding: 5px 11px;
  border-radius: 999px;
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  font-size: 0.8rem;
  color: #475569;
}

.week-stat-pill.is-overdue {
  background: #FEF2F2;
  border-color: #FECACA;
  color: #B91C1C;
}

/* Kalender-Card */
.calendar-card {
  background: #FFFFFF;
  border: 1px solid #E2E8F0;
  border-radius: 18px;
  overflow: clip;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.03);
}

.calendar-scroll {
  overflow-x: auto;
}

.calendar-grid {
  min-inline-size: 920px;
}

.calendar-head {
  position: sticky;
  top: 0;
  z-index: 2;
  display: grid;
  grid-template-columns: 82px repeat(7, minmax(0, 1fr));
  border-bottom: 1px solid #E2E8F0;
  background: #FFFFFF;
}

.time-col-header {
  padding: 14px 10px;
  font-size: 0.78rem;
  font-weight: 600;
  color: #94A3B8;
  text-align: center;
  border-right: 1px solid #E2E8F0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.day-col-header {
  padding: 12px 10px;
  min-inline-size: 0;
  text-align: center;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 2px;
  border-right: 1px solid #E2E8F0;
  transition: background 0.15s;
}

.day-col-header:last-child {
  border-right: none;
}

.day-col-header.is-today {
  background: #F5F7FF;
  border-bottom: 3px solid var(--primary);
}

.day-col-header.is-today .day-name {
  color: var(--primary);
}

.day-header-top {
  display: inline-flex;
  align-items: center;
  gap: 6px;
}

.day-name {
  font-size: 0.92rem;
  font-weight: 700;
  color: #1E293B;
}

.day-count-badge {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-inline-size: 18px;
  height: 18px;
  padding: 0 5px;
  border-radius: 999px;
  background: #EEF2FF;
  color: var(--primary);
  font-size: 0.7rem;
  font-weight: 700;
}

.day-date {
  font-size: 0.76rem;
  color: #94A3B8;
}

/* Calendar Body */
.calendar-body {
  display: flex;
  flex-direction: column;
}

.calendar-row {
  display: grid;
  grid-template-columns: 82px repeat(7, minmax(0, 1fr));
  min-block-size: 80px;
  border-bottom: 1px solid #F1F5F9;
}

.calendar-row.is-edge-row {
  background: #FCFDFF;
}

.calendar-row:last-child {
  border-bottom: none;
}

.time-label-cell {
  padding: 12px 8px;
  font-size: 0.76rem;
  font-weight: 600;
  color: #94A3B8;
  border-right: 1px solid #E2E8F0;
  text-align: center;
  background: #FAFBFD;
}

.slot-cell {
  border-right: 1px solid #F1F5F9;
  padding: 6px;
  min-inline-size: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-block-size: 80px;
  transition: background 0.15s;
}

.slot-cell:last-child {
  border-right: none;
}

.slot-cell.today-col {
  background: #F9FAFF;
}

/* Task Kacheln */
.timeline-card {
  width: 100%;
  text-align: left;
  border-radius: 10px;
  padding: 7px 9px;
  cursor: pointer;
  flex-shrink: 0;
  transition: transform 0.15s ease, box-shadow 0.15s ease;
  border-left: 4px solid #6366F1;
  background: #FFFFFF;
  border-top: 1px solid #E2E8F0;
  border-right: 1px solid #E2E8F0;
  border-bottom: 1px solid #E2E8F0;
  box-shadow: 0 1px 2px rgba(0, 0, 0, 0.04);
}

.timeline-card:hover {
  transform: translateY(-1px);
  box-shadow: 0 4px 10px rgba(0, 0, 0, 0.08);
}

:where(.btn-primary, .nav-arrow-btn, .today-btn, .retry-btn, .reset-filters-btn, .filter-select, .timeline-card):focus-visible {
  outline: 2px solid var(--primary);
  outline-offset: 2px;
}

.timeline-card.is-completed {
  opacity: 0.68;
  background: #F8FAFC;
}

.timeline-card.is-completed .card-title {
  text-decoration: line-through;
  color: #64748B;
}

/* Pflichtenheft F015: Rote Fälligkeitsdarstellung bei Überfälligkeit */
.timeline-card.is-overdue {
  border-left-color: #EF4444;
  background: #FEF2F2;
  border-top-color: #FECACA;
  border-right-color: #FECACA;
  border-bottom-color: #FECACA;
}

.timeline-card.is-overdue .card-title {
  color: #B91C1C;
  font-weight: 700;
}

.timeline-card.is-overdue .time-badge {
  color: #DC2626;
  font-weight: 700;
}

/* Label Farben */
.timeline-card.label-development {
  border-left-color: #6366F1;
}

.timeline-card.label-schule {
  border-left-color: #9333EA;
}

.timeline-card.label-it {
  border-left-color: #0284C7;
}

.timeline-card.label-design {
  border-left-color: #EC4899;
}

.timeline-card.label-organisation {
  border-left-color: #F59E0B;
}

.timeline-card.is-overdue.label-development,
.timeline-card.is-overdue.label-schule,
.timeline-card.is-overdue.label-it,
.timeline-card.is-overdue.label-design,
.timeline-card.is-overdue.label-organisation {
  border-left-color: #EF4444;
}

.card-main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 4px;
}

.card-title {
  font-size: 0.8rem;
  font-weight: 600;
  color: #1E293B;
  line-height: 1.3;
  overflow: clip;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  -webkit-box-orient: vertical;
  word-break: break-word;
}

.completed-check {
  color: #10B981;
  flex-shrink: 0;
}

.card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 6px;
  font-size: 0.71rem;
  color: #64748B;
  margin-top: 4px;
}

.time-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-weight: 500;
}

.assignee-badge {
  background: #F1F5F9;
  color: #475569;
  padding: 2px 5px;
  border-radius: 6px;
  font-size: 0.67rem;
  font-weight: 700;
  flex-shrink: 0;
}
</style>
