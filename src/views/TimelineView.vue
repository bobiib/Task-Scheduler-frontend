<script setup lang="ts">
import { ref, computed, onMounted, onUnmounted, watch, nextTick } from 'vue'
import type { Task } from '../types/task'
import { useTaskStore } from '../stores/taskStore'
import { useLabelStore } from '../stores/labelStore'
import { useTeamStore } from '../stores/teamStore'
import { taskApi } from '../api/taskApi'
import TaskModal from '../components/tasks/TaskModal.vue'
import TaskDetailDrawer from '../components/tasks/TaskDetailDrawer.vue'

const taskStore = useTaskStore()
const labelStore = useLabelStore()
const teamStore = useTeamStore()

const isModalOpen = ref(false)
const isDrawerOpen = ref(false)
const selectedInstanceId = ref<number | null>(null)
const editingTask = ref<Task | null>(null)

const searchQuery = ref('')
const selectedUser = ref('Alle')
const selectedLabel = ref('Alle')

const currentDate = ref(new Date())
const narrowScreen = window.matchMedia('(max-width: 680px)')
const isNarrow = ref(narrowScreen.matches)
const chosenView = ref<'day' | 'week' | null>(null)
const isDayView = computed(() => (chosenView.value ?? (isNarrow.value ? 'day' : 'week')) === 'day')
const calendar = ref<HTMLElement | null>(null)

function updateViewport(event: MediaQueryListEvent) {
  isNarrow.value = event.matches
}
const weekTasks = ref<Task[]>([])
const selectedTask = computed(() =>
  weekTasks.value.find(task => task.instanceId === selectedInstanceId.value) ?? null
)

// Lokales Datum als YYYY-MM-DD, nicht UTC
function toIsoDate(d: Date): string {
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const timeSlots = [
  '08:00', '09:00', '10:00', '11:00', '12:00', 
  '13:00', '14:00', '15:00', '16:00', '17:00', '18:00'
]

const now = ref(new Date())
const todayIso = computed(() => toIsoDate(now.value))
const currentTime = computed(() => {
  const minutes = now.value.getMinutes()
  const slot = `${String(now.value.getHours()).padStart(2, '0')}:00`
  return { slot, position: `${minutes / 60 * 100}%`, label: `${slot.slice(0, 2)}:${String(minutes).padStart(2, '0')}` }
})
let clock: ReturnType<typeof setTimeout> | undefined

function updateClock() {
  now.value = new Date()
  clock = setTimeout(updateClock, 60_000 - now.value.getTime() % 60_000)
}

onMounted(() => {
  updateClock()
  narrowScreen.addEventListener('change', updateViewport)
  loadWeek()
  if (taskStore.tasks.length === 0) taskStore.fetchTasks()
  if (labelStore.labels.length === 0) labelStore.fetchLabels()
  if (teamStore.users.length === 0) teamStore.fetchTeams()
})

onUnmounted(() => {
  clearTimeout(clock)
  narrowScreen.removeEventListener('change', updateViewport)
})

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
      isToday: isoDate === todayIso.value
    })
  }
  return days
})

const visibleDays = computed(() =>
  isDayView.value ? weekDays.value.filter(day => day.isoDate === toIsoDate(currentDate.value)) : weekDays.value
)
const dayTitle = computed(() => currentDate.value.toLocaleDateString('de-CH', { dateStyle: 'long' }))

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
  try {
    weekTasks.value = await taskApi.getTasks({ from, to })
  } catch {
    weekTasks.value = []
  }
}

watch(() => weekDays.value[0]?.isoDate, loadWeek)
// Nach Anlegen, Bearbeiten, Löschen oder Abhaken neu laden
watch(() => taskStore.tasks, loadWeek, { deep: true })

// Navigation
function moveCalendar(direction: -1 | 1) {
  const date = new Date(currentDate.value)
  date.setDate(date.getDate() + direction * (isDayView.value ? 1 : 7))
  currentDate.value = date
}

async function goToToday() {
  currentDate.value = new Date()
  await nextTick()

  const time = currentTime.value.slot
  const nearestSlot = timeSlots.find(slot => slot >= time) ?? timeSlots.at(-1)
  const anchor = calendar.value?.querySelector('.now-line')
    ?? calendar.value?.querySelector(`[data-slot="${nearestSlot}"] .today-col`)
  const behavior = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth'
  anchor?.scrollIntoView({ behavior, block: 'center', inline: 'center' })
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

// Tasks nach Tag und Uhrzeit zuordnen
function getTasksForSlot(dayIsoDate: string, slotTime: string): Task[] {
  const slotHour = slotTime.slice(0, 2)
  return filteredTasks.value.filter(task => {
    const isMatchingDay = task.dueDate === dayIsoDate || 
      (dayIsoDate === todayIso.value && task.dueDate === 'Heute')

    if (!isMatchingDay) return false

    const taskHour = task.dueTime ? task.dueTime.slice(0, 2) : '12'
    return taskHour === slotHour
  })
}

// Überfällige Tasks prüfen
function isTaskOverdue(task: Task): boolean {
  if (task.completed) return false
  const now = new Date()
  const todayIso = toIsoDate(now)

  if (task.dueDate === 'Heute') return false
  if (task.dueDate < todayIso) return true
  
  if (task.dueDate === todayIso && task.dueTime) {
    const currentHourMin = `${String(now.getHours()).padStart(2, '0')}:${String(now.getMinutes()).padStart(2, '0')}`
    return task.dueTime < currentHourMin
  }
  return false
}

function getLabelColor(task: Task): string {
  const color = task.labels?.[0]?.color || task.label?.color || 'development'
  return `label-${color}`
}
</script>

<template>
  <div class="timeline-page">
    <p v-if="taskStore.error" role="alert">{{ taskStore.error }}</p>
    <!-- Header -->
    <div class="page-header">
      <div>
        <h1 class="page-title">Timeline</h1>
      </div>

      <button type="button" class="btn-primary" @click="isModalOpen = true">
        <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5">
          <line x1="12" y1="5" x2="12" y2="19"></line>
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
        <span>Neuer Task</span>
      </button>
    </div>

    <!-- Toolbar: Suche & Filter -->
    <div class="toolbar">
      <div class="search-box">
        <svg class="search-icon" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2">
          <circle cx="11" cy="11" r="8"></circle>
          <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
        </svg>
        <input 
          v-model="searchQuery" 
          type="text" 
          placeholder="Tasks durchsuchen ..." aria-label="Tasks durchsuchen"
          class="search-input"
        />
      </div>

      <div class="filter-actions">
        <div class="select-wrapper">
          <select v-model="selectedUser" class="filter-select" aria-label="Person filtern">
            <option value="Alle">User: Alle</option>
            <option v-for="user in teamStore.users" :key="user.id" :value="user.name">
              {{ user.name }}
            </option>
          </select>
        </div>

        <div class="select-wrapper">
          <select v-model="selectedLabel" class="filter-select" aria-label="Label filtern">
            <option value="Alle">Label: Alle</option>
            <option v-for="label in labelStore.labels" :key="label.id" :value="label.name">
              {{ label.name }}
            </option>
          </select>
        </div>
      </div>
    </div>

    <!-- Datums-Navigation -->
    <div class="timeline-nav-bar">
      <div class="nav-left">
        <div class="nav-controls">
          <button type="button" class="nav-arrow-btn" @click="moveCalendar(-1)" :aria-label="isDayView ? 'Vorheriger Tag' : 'Vorherige Woche'">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5">
              <polyline points="15 18 9 12 15 6"></polyline>
            </svg>
          </button>
          <button type="button" class="today-btn" @click="goToToday">Heute</button>
          <button type="button" class="nav-arrow-btn" @click="moveCalendar(1)" :aria-label="isDayView ? 'Nächster Tag' : 'Nächste Woche'">
            <svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2.5">
              <polyline points="9 18 15 12 9 6"></polyline>
            </svg>
          </button>
        </div>
        <strong class="range-label" aria-live="polite">{{ isDayView ? dayTitle : weekRangeText }}</strong>
      </div>
      <div class="calendar-views" role="group" aria-label="Kalenderansicht">
        <button type="button" :aria-pressed="isDayView" @click="chosenView = 'day'">Tag</button>
        <button type="button" :aria-pressed="!isDayView" @click="chosenView = 'week'">Woche</button>
      </div>
    </div>

    <!-- Kalender-Raster -->
    <div ref="calendar" class="calendar-card" :class="{ 'day-view': isDayView }"
      tabindex="0" role="region" :aria-label="isDayView ? 'Tageskalender' : 'Wochenkalender'">
      <!-- Kopfzeile: Wochentage -->
      <div class="calendar-head">
        <div class="time-col-header">Zeit</div>
        <div 
          v-for="day in visibleDays"
          :key="day.isoDate"
          class="day-col-header"
          :class="{ 'is-today': day.isToday }"
        >
          <span class="day-name">{{ day.name }}</span>
          <span class="day-date">{{ day.formatted }}</span>
        </div>
      </div>

      <!-- Zeilen: 08:00 bis 18:00 -->
      <div class="calendar-body">
        <div 
          v-for="slot in timeSlots" 
          :key="slot" 
          class="calendar-row"
          :data-slot="slot"
        >
          <!-- Spalte links: Uhrzeit -->
          <div class="time-label-cell">{{ slot }}</div>

          <!-- 7 Spalten für Mo bis So -->
          <div 
            v-for="day in visibleDays"
            :key="day.isoDate"
            class="slot-cell"
            :class="{ 'today-col': day.isToday }"
          >
            <div v-if="day.isToday && slot === currentTime.slot" class="now-line" :style="{ top: currentTime.position }">
              <time class="now-time" :datetime="currentTime.label" :aria-label="'Aktuelle Uhrzeit: ' + currentTime.label">
                {{ currentTime.label }}
              </time>
            </div>

            <!-- Task-Karten in diesem Slot -->
            <div 
              v-for="task in getTasksForSlot(day.isoDate, slot)" 
              :key="task.instanceId"
              class="timeline-card"
              :class="[
                getLabelColor(task),
                { 'is-overdue': isTaskOverdue(task), 'is-completed': task.completed }
              ]"
              @click="openDetail(task)"
            >
              <div class="card-main">
                <span class="card-title">{{ task.title }}</span>
              </div>

              <div v-if="task.completed" class="completed-check">
                <svg aria-hidden="true" viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" stroke-width="2.5">
                  <path d="m5 12 4 4L19 6" />
                </svg>
                Erledigt
              </div>
              <div class="card-meta">
                <span class="time-badge">
                  <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" stroke-width="2">
                    <circle cx="12" cy="12" r="10"></circle>
                    <polyline points="12 6 12 12 16 14"></polyline>
                  </svg>
                  <span>{{ task.dueTime || '12:00' }}</span>
                </span>

                <span v-if="task.assignee" class="assignee-badge">
                  {{ task.assignee.initials || task.assignee.name.slice(0, 2).toUpperCase() }}
                </span>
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
  gap: 24px;
  max-width: 1400px;
  margin: 0 auto;
}

.page-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
}

.page-title {
  font-size: clamp(1.7rem, 4vw, 2.25rem);
  font-weight: 700;
  color: var(--text-primary);
  letter-spacing: -0.02em;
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
}

.btn-primary:hover {
  background-color: var(--primary-hover);
}

/* Toolbar */
.toolbar {
  background: #FFFFFF;
  border: 1px solid var(--border-color);
  border-radius: 16px;
  padding: 12px 18px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.02);
}

.search-box {
  display: flex;
  align-items: center;
  gap: 10px;
  flex: 1;
}

.search-icon {
  color: var(--text-muted);
  flex-shrink: 0;
}

.search-input {
  border: none;
  outline: none;
  width: 100%;
  font-size: 0.9rem;
  color: var(--text-primary);
  font-family: inherit;
  background: transparent;
}

.search-input::placeholder {
  color: var(--text-muted);
}

.filter-actions {
  display: flex;
  align-items: center;
  gap: 10px;
}

.select-wrapper {
  position: relative;
}

.filter-select {
  padding: 8px 14px;
  background: var(--bg-main);
  border: 1px solid var(--border-color);
  border-radius: 10px;
  font-size: 0.85rem;
  color: var(--text-secondary);
  font-family: inherit;
  outline: none;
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
  padding: 0 4px;
}

.nav-left {
  display: flex;
  align-items: center;
  gap: 16px;
}

.nav-controls {
  display: inline-flex;
  align-items: center;
  background: #FFFFFF;
  border: 1px solid var(--border-color);
  border-radius: 12px;
  padding: 3px;
  gap: 4px;
}

.nav-arrow-btn {
  width: 32px;
  height: 32px;
  border-radius: 8px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--text-secondary);
  transition: all 0.15s;
}

.nav-arrow-btn:hover {
  background: var(--bg-main);
  color: var(--text-primary);
}

.today-btn {
  padding: 6px 14px;
  font-size: 0.85rem;
  font-weight: 600;
  color: var(--text-primary);
  border-radius: 8px;
  transition: background 0.15s;
}

.today-btn:hover {
  background: var(--bg-main);
}

.range-label {
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--text-primary);
}

/* Kalender-Card */
.calendar-card {
  background: #FFFFFF;
  border: 1px solid var(--border-color);
  border-radius: 18px;
  overflow: hidden;
  box-shadow: 0 1px 4px rgba(0, 0, 0, 0.03);
}

.calendar-head {
  display: grid;
  grid-template-columns: 75px repeat(7, minmax(0, 1fr));
  border-bottom: 1px solid var(--border-color);
  background: #FFFFFF;
}

.time-col-header {
  padding: 16px 12px;
  font-size: 0.8rem;
  font-weight: 600;
  color: var(--text-muted);
  text-align: center;
  border-right: 1px solid var(--border-color);
  display: flex;
  align-items: center;
  justify-content: center;
}

.day-col-header {
  padding: 14px 12px;
  min-width: 0;
  text-align: center;
  display: flex;
  flex-direction: column;
  gap: 2px;
  border-right: 1px solid var(--border-color);
  transition: background 0.15s;
}

.day-col-header:last-child {
  border-right: none;
}

.day-col-header.is-today {
  background: #F8FAFF;
  border-bottom: 3px solid var(--primary);
}

.day-col-header.is-today .day-name {
  color: var(--primary);
}

.day-name {
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--text-primary);
}

.day-date {
  font-size: 0.78rem;
  color: var(--text-muted);
}

/* Calendar Body */
.calendar-body {
  display: flex;
  flex-direction: column;
}

.calendar-row {
  display: grid;
  grid-template-columns: 75px repeat(7, minmax(0, 1fr));
  min-height: 84px;
  border-bottom: 1px solid var(--bg-main);
}

.calendar-row:last-child {
  border-bottom: none;
}

.time-label-cell {
  padding: 12px 8px;
  font-size: 0.78rem;
  font-weight: 600;
  color: var(--text-muted);
  border-right: 1px solid var(--border-color);
  text-align: center;
  background: #FAFBFD;
}

.slot-cell {
  position: relative;
  border-right: 1px solid var(--bg-main);
  padding: 6px;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 6px;
  min-height: 84px;
  transition: background 0.15s;
}

.slot-cell:last-child {
  border-right: none;
}

.slot-cell.today-col {
  background: #FDFDFF;
}

.now-line {
  position: absolute;
  z-index: 2;
  inset-inline: 0;
  height: 2px;
  background: var(--primary);
  pointer-events: none;
}
.now-time {
  position: absolute;
  inset-inline-end: 5px;
  top: 50%;
  transform: translateY(-50%);
  padding: 1px 5px;
  border-radius: 4px;
  background: var(--primary);
  color: #fff;
  font-size: .68rem;
  font-weight: 650;
  font-variant-numeric: tabular-nums;
}

/* Task Kacheln */
.timeline-card {
  border-radius: 10px;
  padding: 8px 10px;
  cursor: pointer;
  transition: all 0.15s ease;
  border-left-width: 4px;
  border-left-style: solid;
  background: #FFFFFF;
  border-top: 1px solid var(--border-color);
  border-right: 1px solid var(--border-color);
  border-bottom: 1px solid var(--border-color);
  box-shadow: 0 1px 3px rgba(0, 0, 0, 0.04);
}

.timeline-card:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.08);
}

.timeline-card.is-completed {
  background: var(--primary-light);
}

.timeline-card.is-completed .card-title {
  color: var(--text-secondary);
}

/* Pflichtenheft F015: Rote Fälligkeitsdarstellung bei Überfälligkeit */
.timeline-card.is-overdue {
  border-left-color: #EF4444 !important;
  background: #FEF2F2 !important;
}

.timeline-card.is-overdue .card-title {
  color: #B91C1C !important;
  font-weight: 700;
}

.timeline-card.is-overdue .time-badge {
  color: #DC2626 !important;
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

.card-main {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 6px;
  margin-bottom: 4px;
}

.card-title {
  font-size: 0.82rem;
  font-weight: 600;
  color: var(--text-primary);
  line-height: 1.3;
  overflow: hidden;
  text-overflow: ellipsis;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}

.completed-check {
  display: flex;
  align-items: center;
  gap: 3px;
  margin-top: 2px;
  color: var(--primary-hover);
  font-size: .7rem;
  font-weight: 650;
}

.card-meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  font-size: 0.72rem;
  color: var(--text-secondary);
  margin-top: 4px;
}

.time-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  font-weight: 500;
}

.assignee-badge {
  background: var(--bg-main);
  color: var(--text-secondary);
  padding: 2px 5px;
  border-radius: 6px;
  font-size: 0.68rem;
  font-weight: 700;
}
.calendar-card { overflow-x: auto; box-shadow: none; }
.calendar-head, .calendar-row { min-width: 760px; }
.day-view :is(.calendar-head, .calendar-row) {
  min-width: 0;
  grid-template-columns: 64px minmax(0, 1fr);
}
.calendar-views {
  display: flex;
  gap: 2px;
  padding: 2px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: var(--bg-card);
}
.calendar-views button {
  min-height: 32px;
  padding-inline: 9px;
  border-radius: 4px;
  color: var(--text-secondary);
  font-size: .82rem;
}
.calendar-views button[aria-pressed="true"] {
  color: var(--primary-hover);
  background: var(--primary-light);
  font-weight: 650;
}
.timeline-nav-bar { flex-wrap: wrap; gap: 10px; }
.slot-cell.today-col, .day-header.is-today { background: var(--primary-light); }
.timeline-card, .timeline-card:hover { box-shadow: none; }
.toolbar { box-shadow: none; }
@media (max-width: 680px) {
  .page-header, .toolbar, .nav-left { flex-wrap: wrap; }
  .search-box { flex-basis: 100%; min-width: 0; }
}
</style>
