import { ref, watch } from 'vue'

const key = 'overview-background'
const saved = sessionStorage.getItem(key)
export const workspaceBackground = ref(saved === 'texture' || saved === 'motion' ? saved : 'combined')

watch(workspaceBackground, value => sessionStorage.setItem(key, value))
