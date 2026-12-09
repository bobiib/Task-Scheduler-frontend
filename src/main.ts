import { createApp } from 'vue'
import { createPinia } from 'pinia'
import App from './App.vue'
import router from './router'
import { setUnauthorizedHandler } from './api/client'
import { useAuthStore } from './stores/authStore'
import './assets/main.css'

const app = createApp(App)
const pinia = createPinia()

app.use(pinia)
app.use(router)

const authStore = useAuthStore(pinia)
setUnauthorizedHandler(() => {
    authStore.clearSession()
    const currentRoute = router.currentRoute.value
    if (!currentRoute.meta.authPage) {
        router.push({
            name: 'login',
            query: currentRoute.fullPath !== '/' ? { redirect: currentRoute.fullPath } : undefined,
        })
    }
})

app.mount('#app')
