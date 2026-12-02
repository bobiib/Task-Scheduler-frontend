<script setup lang="ts">
import { computed, ref, onMounted } from 'vue'
import type { InstanceDeadline } from '../api/taskApi'
import type { Task } from '../types/task'
import { workspaceBackground } from '../composables/useWorkspaceBackground'
import { useTaskStore } from '../stores/taskStore'
import TaskDetailDrawer from '../components/tasks/TaskDetailDrawer.vue'
import TaskModal from '../components/tasks/TaskModal.vue'

const taskStore = useTaskStore()
const today = new Date()
const dateKey = today.toLocaleDateString('sv-SE')
const dateTitle = new Intl.DateTimeFormat('de-DE', { dateStyle: 'full' }).format(today)
const dueDateFormat = new Intl.DateTimeFormat('de-DE', { day: 'numeric', month: 'short' })
const showCompleted = ref(false)
const display = ref<'tiles' | 'list'>('tiles')
const rescheduleDialog = ref<HTMLDialogElement | null>(null)
const rescheduleTask = ref<Task | null>(null)
type DeadlineGroup = 'overdue' | 'today' | 'upcoming'
const customDate = ref('')
const customTime = ref('')
const destination = ref<DeadlineGroup | null>(null)
const dragged = ref<{ task: Task; from: string } | null>(null)
const hoveredGroup = ref<DeadlineGroup | null>(null)
const destinationTitles: Record<DeadlineGroup, string> = {
  today: 'Heute',
  upcoming: 'Als Nächstes',
  overdue: 'Überfällig',
}
const moving = ref(false)
const moveError = ref('')
const lastMove = ref<{ instanceId: number; previous: InstanceDeadline; next: InstanceDeadline } | null>(null)

function canQuickMove(task: Task) {
  return !task.completed
}

function openReschedule(task: Task, group: DeadlineGroup | null = null) {
  if (moving.value) return
  if (!canQuickMove(task)) {
    editTask(task)
    return
  }

  rescheduleTask.value = task
  destination.value = group
  const existingDate = taskDate(task)
  customDate.value = group === 'today' ? dateKey
    : group === 'upcoming' && existingDate <= dateKey ? dateByOffset(1)
    : group === 'overdue' && existingDate >= dateKey ? dateByOffset(-1)
    : existingDate
  customTime.value = group ? '' : task.dueTime?.slice(0, 5) ?? ''
  moveError.value = ''
  rescheduleDialog.value?.showModal()
}

function dateByOffset(days: number) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toLocaleDateString('sv-SE')
}

function taskDeadline(task: Task): InstanceDeadline {
  return { dueDate: taskDate(task), dueTime: normalizedTime(task.dueTime || '23:59:00') }
}

function normalizedTime(time: string) {
  return time.length === 5 ? time + ':00' : time
}

function sameDeadline(a: InstanceDeadline, b: InstanceDeadline) {
  return a.dueDate === b.dueDate && a.dueTime === b.dueTime
}

function moveByDays(days: number) {
  const task = rescheduleTask.value
  if (task) return moveTask(dateByOffset(days), taskDeadline(task).dueTime)
}

async function moveTask(dueDate: string, dueTime: string) {
  const task = rescheduleTask.value
  if (!task || !canQuickMove(task) || !dueDate || moving.value) return

  const group = destination.value
  const now = new Date().toTimeString().slice(0, 5)
  if (group && !dueTime) {
    moveError.value = 'Gib eine Uhrzeit ein.'
    return
  }
  if ((group === 'today' && (dueDate !== dateKey || dueTime < now))
    || (group === 'upcoming' && dueDate <= dateKey)
    || (group === 'overdue' && dueDate >= dateKey)) {
    moveError.value = group === 'today' ? 'Wähle eine Uhrzeit ab jetzt.'
      : group === 'upcoming' ? 'Wähle ein Datum nach heute.' : 'Wähle ein Datum vor heute.'
    return
  }

  const previous = taskDeadline(task)
  const next = { dueDate, dueTime: normalizedTime(dueTime || previous.dueTime) }
  if (sameDeadline(previous, next)) {
    rescheduleDialog.value?.close()
    return
  }

  moving.value = true
  moveError.value = ''
  try {
    const result = await taskStore.rescheduleInstance(task.instanceId, next)
    lastMove.value = { instanceId: result.instanceId, previous: result.previous, next: result }
    rescheduleDialog.value?.close()
  } catch {
    moveError.value = 'Termin konnte nicht geändert werden. Versuche es erneut.'
  } finally {
    moving.value = false
  }
}

async function undoMove() {
  const move = lastMove.value
  if (!move || moving.value) return
  const task = taskStore.tasks.find(task => task.instanceId === move.instanceId)
  if (!task || !canQuickMove(task) || !sameDeadline(taskDeadline(task), move.next)) {
    lastMove.value = null
    return
  }

  moving.value = true
  try {
    await taskStore.rescheduleInstance(task.instanceId, move.previous)
    lastMove.value = null
  } catch {
    // Keep the undo action available after the task store reports the API error.
  } finally {
    moving.value = false
  }
}

function startDrag(event: DragEvent, task: Task, from: string) {
  if (!event.dataTransfer || moving.value || !canQuickMove(task)) {
    event.preventDefault()
    return
  }
  event.dataTransfer.effectAllowed = 'move'
  event.dataTransfer.setData('text/plain', String(task.instanceId))
  dragged.value = { task, from }
}

function endDrag() {
  dragged.value = null
  hoveredGroup.value = null
}

function dropTarget(group: string): DeadlineGroup | null {
  if (!dragged.value || dragged.value.from === group) return null
  return group === 'today' || group === 'upcoming' || group === 'overdue' ? group : null
}

function overGroup(event: DragEvent, group: string) {
  const target = dropTarget(group)
  if (!target) return
  event.preventDefault()
  if (event.dataTransfer) event.dataTransfer.dropEffect = 'move'
  hoveredGroup.value = target
}

function leaveGroup(event: DragEvent) {
  if (event.relatedTarget instanceof Node && (event.currentTarget as HTMLElement).contains(event.relatedTarget)) return
  hoveredGroup.value = null
}

function dropOnGroup(event: DragEvent, group: string) {
  const target = dropTarget(group)
  const task = dragged.value?.task
  if (!target || !task) return
  event.preventDefault()
  endDrag()
  openReschedule(task, target)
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
    openToday: open.length,
    overdueCount: overdue.length,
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
  <div class="overview-container">
    <div class="overview-header">
      <div>
        <h1 class="page-title"><time :datetime="dateKey">{{ dateTitle }}</time></h1>
      </div>

      <div class="overview-actions">
        <div class="view-toggle" role="group" aria-label="Aufgabenansicht">
          <button type="button" :aria-pressed="display === 'tiles'" @click="display = 'tiles'">Kacheln</button>
          <button type="button" :aria-pressed="display === 'list'" @click="display = 'list'">Liste</button>
        </div>
        <select class="background-picker" aria-label="Hintergrund" v-model="workspaceBackground">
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

    <dl v-if="!taskStore.loading && (!taskStore.error || taskStore.tasks.length)" class="overview-summary" aria-label="Aufgabenübersicht">
      <div><dt>Heute offen</dt><dd>{{ dailyPlan.openToday }}</dd></div>
      <div :class="{ 'has-overdue': dailyPlan.overdueCount }"><dt>Überfällig</dt><dd>{{ dailyPlan.overdueCount }}</dd></div>
      <div><dt>Gesamt</dt><dd>{{ taskStore.tasks.length }}</dd></div>
    </dl>

    <div v-if="taskStore.error" class="error-banner">
      <span>{{ taskStore.error }}</span>
      <button type="button" class="retry-btn" @click="taskStore.fetchTasks">Wiederholen</button>
    </div>

    <div v-if="lastMove" class="move-feedback">
      <span role="status">Termin geändert.</span>
      <button type="button" :disabled="moving" @click="undoMove">Rückgängig</button>
      <button type="button" aria-label="Hinweis schließen" :disabled="moving" @click="lastMove = null">
        <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5">
          <path d="m4 4 8 8m0-8-8 8" />
        </svg>
      </button>
    </div>

    <p v-if="taskStore.loading" class="state" role="status">Tasks werden geladen …</p>

    <div v-else-if="!taskStore.error || taskStore.tasks.length" class="agenda">
      <template v-for="group in dailyPlan.groups" :key="group.id">
        <section v-if="group.id !== 'overdue' || group.tasks.length"
          :aria-labelledby="`agenda-${group.id}`"
          :class="{ 'drop-target': dropTarget(group.id), 'drop-active': hoveredGroup === group.id }"
          @dragover="overGroup($event, group.id)" @dragleave="leaveGroup" @drop="dropOnGroup($event, group.id)">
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
            class="task-list" :class="{ tiles: display === 'tiles' }">
            <li v-for="task in group.tasks" :key="task.instanceId" class="task-row" :class="{ complete: task.completed, dragging: dragged?.task.instanceId === task.instanceId }"
              :draggable="canQuickMove(task) && !moving"
              @dragstart="startDrag($event, task, group.id)" @dragend="endDrag">
              <button type="button" class="check" :aria-pressed="task.completed"
                :aria-label="task.completed ? 'Wieder öffnen' : 'Als erledigt markieren'"
                @click="taskStore.toggleTask(task.instanceId)">
                <svg v-if="task.completed" aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7">
                  <path d="m3.5 8 3 3 6-6" />
                </svg>
              </button>
              <button type="button" class="task-name" @click="openDetail(task)">{{ task.title }}</button>
              <span v-if="task.labels?.length || task.label" class="task-labels">
                <span v-for="label in task.labels?.length ? task.labels : task.label ? [task.label] : []"
                  :key="label.id" class="task-label" :class="'label-' + label.color">{{ label.name }}</span>
              </span>
              <span v-if="task.assignee" class="assignee" :title="task.assignee.name">{{ task.assignee.name }}</span>
              <button v-if="!task.completed" type="button" class="deadline deadline-button"
                :aria-label="'Termin ändern: ' + task.title"
                :title="canQuickMove(task) ? 'Termin ändern' : 'Termin im Task bearbeiten'"
                :disabled="moving" @click="openReschedule(task)">
                {{ deadlineLabel(task, group.id) }}
              </button>
              <span v-else class="deadline">{{ deadlineLabel(task, group.id) }}</span>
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
      <section v-if="dragged && !dailyPlan.overdueCount" class="drop-target state"
        aria-label="Überfällig" :class="{ 'drop-active': hoveredGroup === 'overdue' }"
        @dragover="overGroup($event, 'overdue')" @dragleave="leaveGroup" @drop="dropOnGroup($event, 'overdue')">
        Überfällig · Task hier ablegen
      </section>
    </div>

    <dialog ref="rescheduleDialog" class="reschedule-dialog" aria-labelledby="reschedule-heading"
      @cancel="moving && $event.preventDefault()">
      <h2 id="reschedule-heading">{{ destination ? 'Verschieben: ' + destinationTitles[destination] : 'Termin ändern' }}</h2>
      <p class="reschedule-title">{{ rescheduleTask?.title }}</p>
      <div v-if="!destination" class="presets">
        <button type="button" :disabled="moving" @click="moveByDays(0)">Heute</button>
        <button type="button" :disabled="moving" @click="moveByDays(1)">Morgen</button>
      </div>
      <form class="date-form" @submit.prevent="moveTask(customDate, customTime)">
        <template v-if="destination !== 'today'">
          <label for="quick-task-date">Datum auswählen</label>
          <input id="quick-task-date" v-model="customDate" type="date" required :disabled="moving"
            :min="destination === 'upcoming' ? dateByOffset(1) : undefined"
            :max="destination === 'overdue' ? dateByOffset(-1) : undefined" />
        </template>
        <label for="quick-task-time">Uhrzeit</label>
        <input id="quick-task-time" v-model="customTime" type="time" :required="!!destination" :disabled="moving" />
        <p v-if="moveError" class="move-error" role="alert">{{ moveError }}</p>
        <div class="dialog-actions">
          <button type="button" :disabled="moving" @click="rescheduleDialog?.close()">Abbrechen</button>
          <button type="submit" class="btn-primary" :disabled="moving">Verschieben</button>
        </div>
      </form>
    </dialog>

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
.overview-header { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 14px; margin-bottom: 16px; }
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
.overview-summary { display: flex; flex-wrap: wrap; gap: 9px 20px; margin-bottom: 22px; }
.overview-summary > div { display: flex; align-items: baseline; gap: 6px; }
.overview-summary dt { color: var(--text-secondary); font-size: .82rem; }
.overview-summary dd { order: -1; font-size: .9rem; font-weight: 700; font-variant-numeric: tabular-nums; }
.overview-summary .has-overdue dd { color: #8e4130; }
.agenda { display: grid; gap: 18px; }
.drop-target { outline: 1px dashed #8ea597; outline-offset: 3px; border-radius: 7px; }
.drop-active { outline: 2px solid var(--primary); }
.drop-active .group-header { background: var(--primary-light); }
.task-row[draggable="true"] { cursor: grab; }
.task-row.dragging { opacity: .52; }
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
  grid-template-columns: 26px minmax(0, 1fr) minmax(0, 142px) minmax(0, 120px) minmax(100px, auto);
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
.assignee { grid-column: 4; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.deadline { grid-column: 5; text-align: right; font-variant-numeric: tabular-nums; }
.assignee, .deadline, .state { color: var(--text-secondary); }
.state { padding: 12px; font-size: .84rem; }

.view-toggle { display: flex; gap: 2px; padding: 2px; border: 1px solid var(--border-color); border-radius: 6px; background: var(--bg-card); }
.view-toggle button { min-height: 33px; padding-inline: 8px; border-radius: 4px; font-size: .8rem; color: var(--text-secondary); }
.view-toggle button[aria-pressed="true"] { background: var(--primary-light); color: var(--primary-hover); font-weight: 650; }
.deadline-button { min-height: 28px; justify-self: end; text-decoration: underline; text-decoration-color: #9bac9f; text-underline-offset: 3px; }
.deadline-button:hover { color: var(--primary-hover); }
.task-list.tiles {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(100%, 260px), 1fr));
  gap: 10px;
  padding-block: 10px 0;
  background: transparent;
  border: 0;
  overflow: visible;
}
.tiles .task-row {
  display: grid;
  grid-template-columns: 24px minmax(0, 1fr) auto;
  align-content: start;
  min-height: 80px;
  gap: 7px 9px;
  padding: 12px;
  border: 1px solid var(--border-color);
  border-radius: 8px;
  background: var(--bg-card);
}
.tiles .task-row.complete { background: var(--primary-light); }
.tiles .check { grid-row: 1 / span 2; align-self: start; }
.tiles .task-name { grid-column: 2 / -1; overflow-wrap: anywhere; }
.tiles .task-labels { grid-column: 2 / -1; grid-row: 2; }
.tiles .assignee { grid-column: 2; grid-row: 3; }
.tiles .deadline { grid-column: 3; grid-row: 3; }
.task-labels { grid-column: 3; display: flex; flex-wrap: wrap; gap: 4px; min-width: 0; }
.task-label { border-radius: 4px; padding: 2px 6px; font-size: .7rem; line-height: 1.4; font-weight: 650; overflow-wrap: anywhere; color: var(--text-secondary); background: var(--bg-main); }
.label-development { background: #eaeaff; color: #4943a7; }
.label-schule { background: #f3e8ff; color: #7534a3; }
.label-it { background: #e0f2fe; color: #075985; }
.label-design { background: #fee2e2; color: #a32020; }
.label-organisation { background: #fef3c7; color: #85450c; }
.reschedule-dialog {
  inset: 0;
  margin: auto;
  width: min(360px, calc(100% - 32px));
  padding: 18px;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: var(--bg-card);
  color: var(--text-primary);
}
.reschedule-dialog::backdrop { background: #192f2660; }
.reschedule-dialog h2 { font-size: 1.15rem; }
.reschedule-title { margin: 5px 0 14px; color: var(--text-secondary); overflow-wrap: anywhere; }
.presets, .dialog-actions { display: flex; gap: 8px; }
.presets button, .dialog-actions button:first-child {
  min-height: 36px;
  padding-inline: 10px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-primary);
}
.presets button:hover { background: var(--primary-light); }
.date-form { display: grid; gap: 7px; margin-top: 14px; }
.date-form label { font-size: .82rem; font-weight: 650; }
.date-form input {
  min-width: 0;
  min-height: 38px;
  padding-inline: 8px;
  border: 1px solid var(--border-color);
  border-radius: 6px;
  font: inherit;
}
.dialog-actions { justify-content: flex-end; margin-top: 6px; }
.move-error { color: #a13e32; font-size: .82rem; }
.move-feedback {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: 14px;
  padding: 10px 12px;
  border: 1px solid var(--border-color);
  border-radius: 7px;
  background: var(--bg-card);
  font-size: .84rem;
}
.move-feedback button { color: var(--primary); font-weight: 650; }

@media (max-width: 620px) {
  .overview-header { margin-bottom: 22px; }
  .task-row { grid-template-columns: 26px minmax(0, 1fr) auto; gap: 4px 8px; }
  .check { grid-row: 1 / span 2; }
  .task-name { grid-column: 2; }
  .task-labels { grid-column: 2; grid-row: 2; }
  .assignee { grid-column: 2; grid-row: 3; }
  .deadline { grid-column: 3; grid-row: 1 / span 2; }
}
</style>
