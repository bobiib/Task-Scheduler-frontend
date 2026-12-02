<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useLabelStore } from '../stores/labelStore'
import LabelCard from '../components/labels/LabelCard.vue'
import LabelModal from '../components/labels/LabelModal.vue'

const labelStore = useLabelStore()
const isModalOpen = ref(false)

onMounted(() => {
  labelStore.fetchLabels()
})
</script>

<template>
  <div class="labels-container">
    <div class="labels-header">
      <div>
        <h1 class="page-title">Labels</h1>
      </div>

      <button type="button" class="btn-primary" @click="isModalOpen = true">
        <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2.5">
          <line x1="12" y1="5" x2="12" y2="19"></line>
          <line x1="5" y1="12" x2="19" y2="12"></line>
        </svg>
        <span>Neues Label</span>
      </button>
    </div>

    <p v-if="labelStore.error" class="error-message">{{ labelStore.error }}</p>

    <p v-else-if="labelStore.loading" role="status">Labels werden geladen …</p>
    <p v-else-if="labelStore.labels.length === 0" class="empty-state">Noch keine Labels.</p>
    <ul v-if="labelStore.labels.length" class="labels-list">
      <LabelCard
        v-for="label in labelStore.labels"
        :key="label.id"
        :label="label"
        :task-count="label.taskCount"
        @delete="labelStore.deleteLabel"
      />
    </ul>

    <LabelModal
      :is-open="isModalOpen"
      @close="isModalOpen = false"
      @create="labelStore.addLabel"
    />
  </div>
</template>

<style scoped>
.labels-container {
  max-width: 860px;
  margin-inline: auto;
  display: flex;
  flex-direction: column;
  gap: 32px;
}

.labels-header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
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

.error-message {
  color: #E11D48;
  font-size: 0.9rem;
}

.labels-list {
  list-style: none;
  border: 1px solid var(--border-color);
  border-radius: 10px;
  background: var(--bg-card);
}
.labels-list > li + li { border-top: 1px solid var(--border-color); }
.empty-state { color: var(--text-secondary); }
</style>
