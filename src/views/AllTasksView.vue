<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import type { Task } from '../types/task'
import { formatRecurrence } from '../utils/taskSchedule'
import { useTaskStore } from '../stores/taskStore'
import TaskCard from '../components/tasks/TaskCard.vue'
import TaskDetailDrawer from '../components/tasks/TaskDetailDrawer.vue'
import TaskModal from '../components/tasks/TaskModal.vue'
import FilterDropdown from '../components/tasks/FilterDropdown.vue'
import { useTaskFilters } from '../composables/useTaskFilters'

const taskStore = useTaskStore()
const {
  selectedStatus, searchQuery, selectedLabel, selectedAssignee, selectedTimeframe,
  labelOptions, assigneeGroups, timeframeOptions, hasActiveFilters,
  resetFilters, loadFilterOptions, filteredTasks,
} = useTaskFilters()
const quickTimeframes = ['Alle', 'Heute fällig', 'Überfällig']
const viewMode = ref<'grid' | 'table'>('table')

const isDrawerOpen = ref(false)
const isCreateModalOpen = ref(false)
const selectedInstanceId = ref<number | null>(null)
const editingTask = ref<Task | null>(null)
const selectedTask = computed(() =>
  taskStore.tasks.find(task => task.instanceId === selectedInstanceId.value) ?? null
)

onMounted(() => {
  taskStore.fetchTasks()
  loadFilterOptions()
})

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
</script>

<template>
  <div class="all-tasks-page">
    <div class="page-header">
      <div>
        <h1 class="page-title">Alle Tasks</h1>
      </div>
      <button type="button" class="primary-button" @click="isCreateModalOpen = true">
        <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M8 3v10M3 8h10"/></svg>
        Neuer Task
      </button>
    </div>

    <p v-if="taskStore.error" class="error-message" role="alert">{{ taskStore.error }}</p>

    <div class="list-heading">
      <div class="quick-views" role="group" aria-label="Zeitraum">
        <button
          v-for="timeframe in quickTimeframes"
          :key="timeframe"
          type="button"
          :aria-pressed="selectedTimeframe === timeframe"
          @click="selectedTimeframe = timeframe"
        >{{ timeframe === 'Heute fällig' ? 'Heute' : timeframe }}</button>
      </div>
      <span v-if="!taskStore.loading" class="result-count" aria-live="polite">
        {{ filteredTasks.length }} {{ filteredTasks.length === 1 ? 'Task' : 'Tasks' }}
      </span>
    </div>

    <div class="toolbar">
      <div class="search-box">
        <svg class="search-icon" aria-hidden="true" viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="2"><circle cx="10" cy="10" r="6" /><path d="m15 15 5 5" /></svg>
        <input 
          v-model="searchQuery" 
          type="text" 
          placeholder="Tasks durchsuchen ..." aria-label="Tasks durchsuchen"
        />
      </div>

      <FilterDropdown
        v-model="selectedStatus"
        prefix="Status"
        :options="['Alle', 'Offen', 'Erledigt']"
      />

      <FilterDropdown
        v-model="selectedLabel"
        prefix="Label"
        :options="labelOptions"
      />

      <FilterDropdown
        v-model="selectedAssignee"
        prefix="Zuweisung"
        :groups="assigneeGroups"
      />

      <FilterDropdown
        v-model="selectedTimeframe"
        prefix="Zeitraum"
        :options="timeframeOptions"
      />

      <button 
        v-if="hasActiveFilters" 
        type="button" 
        class="btn-reset-filters" 
        @click="resetFilters"
        title="Filter zurücksetzen"
      >
        Filter zurücksetzen
      </button>

      <div class="toolbar-spacer"></div>

      <div class="view-toggle">
        <button 
          type="button" 
          :class="{ active: viewMode === 'grid' }" 
          @click="viewMode = 'grid'"
          title="Kacheln" aria-label="Kacheln" :aria-pressed="viewMode === 'grid'"
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2.5 2.5h4v4h-4zM9.5 2.5h4v4h-4zM2.5 9.5h4v4h-4zM9.5 9.5h4v4h-4z"/></svg>
        </button>
        <button 
          type="button" 
          :class="{ active: viewMode === 'table' }" 
          @click="viewMode = 'table'"
          title="Tabelle" aria-label="Tabelle" :aria-pressed="viewMode === 'table'"
        >
          <svg aria-hidden="true" width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.3"><path d="M2.5 4h11M2.5 8h11M2.5 12h11"/></svg>
        </button>
      </div>
    </div>

    <p v-if="taskStore.loading" class="list-state" role="status">Tasks werden geladen...</p>
    <div v-else-if="filteredTasks.length === 0 && !taskStore.error" class="list-state">
      <p>{{ hasActiveFilters ? 'Keine Tasks für diese Auswahl.' : 'Noch keine Tasks.' }}</p>
      <button v-if="hasActiveFilters" type="button" @click="resetFilters">Filter zurücksetzen</button>
      <button v-else type="button" @click="isCreateModalOpen = true">Ersten Task erstellen</button>
    </div>
    <div v-else-if="viewMode === 'grid'" class="task-grid">
      <TaskCard 
        v-for="task in filteredTasks" 
        :key="task.instanceId"
        :task="task" 
        @toggle="taskStore.toggleTask" 
        @click="openDetail"
      />
    </div>

    <div v-else-if="filteredTasks.length" class="task-table-card" role="table" aria-label="Alle Tasks">
      <div class="task-table-head" role="row">
        <div role="columnheader">Task</div>
        <div role="columnheader">Termin</div>
        <div role="columnheader">Wiederholung</div>
        <div role="columnheader">Zugewiesen</div>
        <div role="columnheader">Status</div>
        <div role="columnheader" aria-label="Aktionen"></div>
      </div>

      <div class="task-table-body" role="rowgroup">
        <div 
          v-for="t in filteredTasks" 
          :key="t.instanceId"
          class="task-table-row" role="row"
          :class="{ 'is-completed': t.completed }"
          @click="openDetail(t)"
        >
          <div class="task-cell-main" role="cell">
            <button type="button" class="task-row-title" @click.stop="openDetail(t)">{{ t.title }}</button>
            <div v-if="t.labels?.length || t.label || t.reminder" class="task-row-sub">
              <span v-if="t.labels?.length || t.label" class="label-badge">
                {{ (t.labels?.[0] || t.label)?.name }}
              </span>
              <span v-if="t.reminder" class="row-meta">{{ t.reminder }}</span>
            </div>
          </div>

          <div role="cell">
            <div class="date-chip" :class="{ urgent: t.isDueToday && !t.completed }">
              <span>{{ t.dueDate }}{{ t.dueTime ? ` · ${t.dueTime.slice(0, 5)}` : '' }}</span>
            </div>
          </div>

          <div role="cell">
            <span v-if="t.recurrence" class="repeat-chip">{{ formatRecurrence(t.recurrence) }}</span>
            <span v-else class="repeat-chip once">Einmalig</span>
          </div>

          <div class="table-assignee" role="cell">
            <span v-if="t.assignee" class="avatar small" aria-hidden="true">{{ t.assignee.initials }}</span>
            <span>{{ t.assignee?.name || 'Nicht zugewiesen' }}</span>
          </div>

          <div role="cell">
            <span class="status-badge" :class="t.completed ? 'done' : 'open'">
              {{ t.completed ? 'Erledigt' : 'Offen' }}
            </span>
          </div>

          <div class="table-actions" role="cell">
            <button 
              type="button" 
              class="row-check-button" 
              :class="{ checked: t.completed }"
              @click.stop="taskStore.toggleTask(t.instanceId)"
              :aria-label="t.completed ? 'Wieder öffnen' : 'Als erledigt markieren'" :aria-pressed="t.completed"
            >
              <svg aria-hidden="true" width="14" height="14" viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.7"><path d="m3.5 8 3 3 6-6"/></svg>
            </button>
          </div>
        </div>
      </div>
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
      :is-open="isCreateModalOpen || editingTask !== null"
      :task="editingTask"
      @close="isCreateModalOpen = false; editingTask = null"
    />
  </div>
</template>

<style scoped>
.all-tasks-page {
  max-width: 1200px;
  margin: 0 auto;
}

.page-header, .list-heading, .toolbar {
  display: flex;
  align-items: center;
  gap: 10px;
}

.page-header, .list-heading { justify-content: space-between; }
.page-header { margin-bottom: 26px; }
.page-title { font-size: clamp(1.7rem, 4vw, 2.25rem); letter-spacing: -.035em; line-height: 1.15; }

.primary-button {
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
  white-space: nowrap;
}

.primary-button:hover { background: var(--primary-hover); }
.error-message { margin-bottom: 16px; color: #a13e32; }

.list-heading { border-bottom: 1px solid var(--border-color); }
.quick-views { display: flex; gap: 18px; }
.quick-views button {
  min-height: 42px;
  border-bottom: 2px solid transparent;
  color: var(--text-secondary);
  font-size: .875rem;
}
.quick-views button[aria-pressed="true"] {
  border-color: var(--primary);
  color: var(--primary);
  font-weight: 650;
}

.result-count { color: var(--text-secondary); font-size: .8rem; white-space: nowrap; }
.toolbar { flex-wrap: wrap; padding: 14px 0; gap: 8px; }
.toolbar-spacer { margin-left: auto; }

.search-box {
  min-width: min(100%, 170px);
  max-width: 280px;
  flex: 1;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 0 10px;
  height: 38px;
  background: var(--bg-card);
  border: 1px solid var(--border-color);
  border-radius: 6px;
  color: var(--text-secondary);
}
.search-box:focus-within { outline: 2px solid var(--primary); outline-offset: 1px; }
.search-box input {
  width: 100%;
  min-width: 0;
  border: 0;
  outline: 0;
  background: transparent;
  color: var(--text-primary);
  font: inherit;
  font-size: .84rem;
}
.search-icon { flex-shrink: 0; }
.view-toggle { display: flex; padding: 2px; border: 1px solid var(--border-color); border-radius: 6px; }
.view-toggle button { display: grid; place-items: center; width: 32px; height: 32px; color: var(--text-secondary); }
.view-toggle button.active { background: var(--primary-light); color: var(--primary); border-radius: 4px; }
.btn-reset-filters, .list-state button { color: var(--primary); font-size: .84rem; font-weight: 600; text-decoration: underline; text-underline-offset: 3px; }

.task-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 248px), 1fr)); gap: 14px; }
.task-table-card, .list-state { border: 1px solid var(--border-color); border-radius: 10px; background: var(--bg-card); }
.list-state { padding: 36px 18px; text-align: center; color: var(--text-secondary); }
.list-state button { margin-top: 8px; }

.task-table-head, .task-table-row {
  display: grid;
  grid-template-columns: minmax(0, 2.4fr) minmax(0, 1.15fr) minmax(0, .95fr) minmax(0, 1.25fr) 66px 34px;
  align-items: center;
  column-gap: 12px;
  padding: 0 15px;
  overflow-wrap: anywhere;
}

.task-table-head {
  min-height: 39px;
  border-radius: 9px 9px 0 0;
  background: var(--bg-main);
  color: var(--text-secondary);
  font-size: .78rem;
  font-weight: 600;
}

.task-table-row {
  min-height: 60px;
  padding-block: 8px;
  border-top: 1px solid var(--border-color);
  color: var(--text-secondary);
  font-size: .83rem;
  cursor: pointer;
  transition: background-color 140ms ease;
}
.task-table-row:last-child { border-radius: 0 0 9px 9px; }
.task-table-row:hover, .task-table-row:focus-within { background: #f4f7f5; }
.task-table-row.is-completed { background: var(--primary-light); }
.task-table-row.is-completed .task-row-title { color: var(--text-secondary); }

.task-row-title {
  color: var(--text-primary);
  font-size: .88rem;
  font-weight: 650;
  text-align: left;
  overflow-wrap: anywhere;
}
.task-row-sub { display: flex; flex-wrap: wrap; gap: 4px 10px; margin-top: 3px; font-size: .74rem; }
.date-chip { font-variant-numeric: tabular-nums; }
.date-chip.urgent { color: #8d4b20; font-weight: 650; }
.repeat-chip.once, .status-badge.open { color: var(--text-secondary); }
.table-assignee { display: flex; align-items: center; gap: 7px; }
.avatar {
  display: grid;
  place-items: center;
  width: 23px;
  height: 23px;
  flex-shrink: 0;
  border-radius: 50%;
  background: var(--primary-light);
  color: var(--primary);
  font-size: .63rem;
  font-weight: 700;
}
.status-badge.done { color: var(--primary-hover); font-weight: 650; }
.row-check-button {
  display: grid;
  place-items: center;
  width: 30px;
  height: 30px;
  border: 1px solid #a9b5ae;
  border-radius: 5px;
  color: transparent;
}
.row-check-button:hover { color: var(--primary); border-color: var(--primary); }
.row-check-button.checked { color: #fff; background: var(--primary); border-color: var(--primary); }

@media (max-width: 1060px) {
  .task-table-head, .task-table-row { column-gap: 8px; padding-inline: 10px; }
}

@media (max-width: 850px) {
  .task-table-head { display: none; }
  .task-table-row {
    grid-template-columns: minmax(0, 1fr) auto 34px;
    gap: 5px 10px;
    padding: 11px;
  }
  .task-table-row:first-child { border-top: 0; border-radius: 9px 9px 0 0; }
  .task-cell-main { grid-column: 1 / 3; }
  .task-table-row > :nth-child(2) { grid-column: 1; grid-row: 2; }
  .task-table-row > :nth-child(3) { grid-column: 2; grid-row: 2; }
  .table-assignee { grid-column: 1; grid-row: 3; }
  .task-table-row > :nth-child(5) { grid-column: 2; grid-row: 3; }
  .table-actions { grid-column: 3; grid-row: 1 / 4; }
}

@media (max-width: 520px) {
  .page-header { margin-bottom: 16px; }
  .search-box { flex-basis: 100%; max-width: none; }
  .quick-views { gap: 12px; }
}
@media (prefers-reduced-motion: reduce) {
  .task-table-row { transition: none; }
}
</style>
