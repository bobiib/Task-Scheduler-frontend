<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import type { Task } from '../types/task'
import { useTaskStore } from '../stores/taskStore'
import TaskDetailDrawer from '../components/tasks/TaskDetailDrawer.vue'
import TaskModal from '../components/tasks/TaskModal.vue'

const taskStore = useTaskStore()
const today = new Date()
const dateKey = today.toLocaleDateString('sv-SE')
const dateTitle = new Intl.DateTimeFormat('de-DE', { dateStyle: 'full' }).format(today)
const dueDateFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' })
const showCompleted = ref(false)
const savedBackground = sessionStorage.getItem('overview-background')
const backgroundStyle = ref(savedBackground === 'texture' || savedBackground === 'motion' ? savedBackground : 'combined')

function changeBackground(event: Event) {
  backgroundStyle.value = (event.target as HTMLSelectElement).value
  sessionStorage.setItem('overview-background', backgroundStyle.value)
}

function taskDate(task: Task) {
  return task.dueDate === 'Heute' ? dateKey : task.dueDate
}

function compareDeadlines(a: Task, b: Task) {
  return taskDate(a).localeCompare(taskDate(b)) ||
    (a.dueTime || '23:59').localeCompare(b.dueTime || '23:59')
}

function deadlineLabel(task: Task, group: string) {
  const time = task.dueTime?.slice(0, 5)
  if (group === 'today') return time || 'Heute'
  const date = new Date(`${taskDate(task)}T12:00:00`)
  const day = Number.isNaN(date.getTime()) ? task.dueDate : dueDateFormat.format(date)
  return time ? `${day}, ${time}` : day
}

const dailyPlan = computed(() => {
  const now = new Date().toTimeString().slice(0, 5)
  const overdue: Task[] = []
  const open: Task[] = []
  const completed: Task[] = []
  const upcoming: Task[] = []
  let totalToday = 0

  for (const task of [...taskStore.tasks].sort(compareDeadlines)) {
    const date = taskDate(task)
    if (!date) continue
    if (date === dateKey) totalToday++
    if (task.completed) {
      if (date === dateKey) completed.push(task)
    } else if (date < dateKey || (date === dateKey && task.dueTime && task.dueTime.slice(0, 5) < now)) {
      overdue.push(task)
    } else if (date === dateKey) {
      open.push(task)
    } else {
      upcoming.push(task)
    }
  }

  return {
    totalToday,
    completedToday: completed.length,
    groups: [
      { id: 'overdue', title: 'Überfällig', tasks: overdue },
      { id: 'today', title: 'Heute', tasks: open },
      { id: 'completed', title: 'Erledigt', tasks: completed },
      { id: 'upcoming', title: 'Als Nächstes', tasks: upcoming.slice(0, 3) },
    ],
  }
})
const isModalOpen = ref(false)
const isDrawerOpen = ref(false)
const selectedInstanceId = ref<number | null>(null)
const editingTask = ref<Task | null>(null)
const selectedTask = computed(() =>
  taskStore.tasks.find(task => task.instanceId === selectedInstanceId.value) ?? null
)

function openDetail(task: Task) {
  selectedInstanceId.value = task.instanceId
  isDrawerOpen.value = true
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

onMounted(() => {
  taskStore.fetchTasks()
})
</script>

<template>
  <div class="overview-container" :data-overview-background="backgroundStyle">
    <div class="overview-header">
      <div>
        <h1 class="page-title"><time :datetime="dateKey">{{ dateTitle }}</time></h1>
      </div>

      <div class="overview-actions">
        <select class="background-picker" aria-label="Hintergrund" :value="backgroundStyle" @change="changeBackground">
          <option value="combined">Textur + Bewegung</option>
          <option value="texture">Textur</option>
          <option value="motion">Bewegung</option>
        </select>
        <button type="button" class="btn-primary" @click="isModalOpen = true">
          <svg aria-hidden="true" viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>Neuer Task</span>
        </button>
      </div>
    </div>

    <div v-if="taskStore.error" class="error-banner">
      <span>{{ taskStore.error }}</span>
      <button type="button" class="retry-btn" @click="taskStore.fetchTasks">Wiederholen</button>
    </div>

    <p v-if="taskStore.loading" class="state" role="status">Tasks werden geladen …</p>

    <div v-else-if="!taskStore.error || taskStore.tasks.length" class="agenda">
      <template v-for="group in dailyPlan.groups" :key="group.id">
        <section v-if="group.id !== 'overdue' || group.tasks.length" :aria-labelledby="`agenda-${group.id}`">
          <header class="group-header" :class="[group.id, { collapsed: group.id === 'completed' && (!showCompleted || !group.tasks.length) }]">
            <h2 :id="`agenda-${group.id}`">
              <button v-if="group.id === 'completed'" type="button" class="disclosure"
                :disabled="!group.tasks.length" :aria-expanded="showCompleted && !!group.tasks.length"
                aria-controls="agenda-completed-list" @click="showCompleted = !showCompleted">
                <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
                  <path :d="showCompleted && group.tasks.length ? 'm4 6 4 4 4-4' : 'm6 4 4 4-4 4'" />
                </svg>
                Erledigt <span class="count">{{ group.tasks.length }}</span>
              </button>
              <template v-else>{{ group.title }}</template>
            </h2>
            <span v-if="group.id === 'today' && dailyPlan.totalToday" class="progress" aria-live="polite">
              {{ dailyPlan.completedToday }} von {{ dailyPlan.totalToday }} erledigt
            </span>
            <span v-else-if="group.id === 'overdue'" class="count">{{ group.tasks.length }}</span>
            <RouterLink v-else-if="group.id === 'upcoming'" class="all-link" :to="{ name: 'all-tasks' }">Alle Tasks</RouterLink>
          </header>

          <ul v-if="group.tasks.length || group.id === 'completed'"
            :id="group.id === 'completed' ? 'agenda-completed-list' : undefined"
            v-show="group.id !== 'completed' || showCompleted"
            class="task-list">
            <li v-for="task in group.tasks" :key="task.instanceId" class="task-row" :class="{ complete: task.completed }">
              <button type="button" class="check" :aria-pressed="task.completed"
                :aria-label="task.completed ? 'Wieder öffnen' : 'Als erledigt markieren'"
                @click="taskStore.toggleTask(task.instanceId)">
                <svg v-if="task.completed" aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7">
                  <path d="m3.5 8 3 3 6-6" />
                </svg>
              </button>
              <button type="button" class="task-name" @click="openDetail(task)">{{ task.title }}</button>
              <span v-if="task.assignee" class="assignee" :title="task.assignee.name">{{ task.assignee.name }}</span>
              <span class="deadline">{{ deadlineLabel(task, group.id) }}</span>
            </li>
          </ul>
          <p v-else-if="group.id === 'today'" class="state">
            {{ dailyPlan.totalToday && dailyPlan.completedToday === dailyPlan.totalToday
              ? 'Alle heutigen Tasks sind erledigt.'
              : 'Keine weiteren Tasks für heute.' }}
          </p>
          <p v-else-if="group.id === 'upcoming'" class="state">Keine weiteren Termine geplant.</p>
        </section>
      </template>
    </div>

    <TaskDetailDrawer 
      :is-open="isDrawerOpen" 
      :task="selectedTask" 
      @close="closeDrawer"
      @toggle="taskStore.toggleTask"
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
.overview-container { max-width: 1000px; margin: 0 auto; }
.overview-header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px; margin-bottom: 30px; }
.page-title { font-size: clamp(1.65rem, 4vw, 2.5rem); line-height: 1.18; letter-spacing: -.035em; }
.overview-actions { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; }
.background-picker {
  min-height: 39px;
  max-width: 100%;
  padding: 0 8px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  background: var(--bg-card);
  color: var(--text-secondary);
  font: inherit;
  font-size: .82rem;
}
.btn-primary {
  display: inline-flex;
  align-items: center;
  gap: 7px;
  padding: 0 14px;
  min-height: 39px;
  border-radius: 6px;
  background: var(--primary);
  color: white;
  font-size: .875rem;
  font-weight: 600;
}
.btn-primary:hover { background: var(--primary-hover); }
.error-banner { display: flex; flex-wrap: wrap; gap: 8px 16px; margin-bottom: 16px; color: #a13e32; font-size: .875rem; }
.retry-btn, .all-link { color: var(--primary); text-underline-offset: 3px; text-decoration: underline; font-weight: 600; }
.agenda { display: grid; gap: 18px; }
.group-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  min-height: 38px;
  gap: 8px;
  padding: 0 12px;
  background: #edf2ef;
  border: 1px solid var(--border-color);
  border-radius: 7px 7px 0 0;
}
.group-header h2 { font-size: .875rem; font-weight: 700; }
.group-header.collapsed { border-radius: 7px; }
.group-header.overdue h2, .overdue .count { color: #8e4130; }
.progress, .count, .all-link { font-size: .78rem; }
.progress, .count { color: var(--text-secondary); font-variant-numeric: tabular-nums; }
.disclosure { display: flex; align-items: center; gap: 7px; min-height: 36px; color: inherit; font: inherit; }
.disclosure:disabled { cursor: default; }

.task-list, .agenda .state {
  list-style: none;
  border: solid var(--border-color);
  border-width: 0 1px 1px;
  border-radius: 0 0 7px 7px;
  background: var(--bg-card);
  overflow: hidden;
}
.task-row {
  display: grid;
  grid-template-columns: 26px minmax(0, 1fr) minmax(0, 130px) minmax(100px, auto);
  align-items: center;
  gap: 10px;
  min-height: 46px;
  padding: 6px 12px;
  font-size: .84rem;
}
.task-row + .task-row { border-top: 1px solid var(--border-color); }
.task-row:hover, .task-row:focus-within { background: var(--bg-main); }
.task-row.complete { background: var(--primary-light); }
.check {
  display: grid;
  place-items: center;
  width: 24px;
  height: 24px;
  border: 1px solid #a8b5ae;
  color: white;
  border-radius: 5px;
}
.check:hover { border-color: var(--primary); }
.check[aria-pressed="true"] { background: var(--primary); border-color: var(--primary); }
.task-name { justify-self: start; color: var(--text-primary); text-align: left; font: inherit; font-weight: 600; overflow-wrap: anywhere; }
.task-name:hover { text-decoration: underline; text-underline-offset: 3px; }
.assignee { grid-column: 3; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.deadline { grid-column: 4; text-align: right; font-variant-numeric: tabular-nums; }
.assignee, .deadline, .state { color: var(--text-secondary); }
.state { padding: 12px; font-size: .84rem; }

@media (max-width: 620px) {
  .overview-header { margin-bottom: 22px; }
  .task-row { grid-template-columns: 26px minmax(0, 1fr) auto; gap: 4px 8px; }
  .check { grid-row: 1 / span 2; }
  .task-name { grid-column: 2; }
  .assignee { grid-column: 2; grid-row: 2; }
  .deadline { grid-column: 3; grid-row: 1 / span 2; }
}
</style>
