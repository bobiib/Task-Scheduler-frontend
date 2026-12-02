<script setup lang="ts">
import MainLayout from './components/layout/MainLayout.vue'
import { workspaceBackground } from './composables/useWorkspaceBackground'
</script>

<template>
  <div class="workspace" :data-background="workspaceBackground">
    <RouterView v-if="$route.meta.authPage" :key="$route.name" />
    <MainLayout v-else>
      <RouterView />
    </MainLayout>
  </div>
</template>
