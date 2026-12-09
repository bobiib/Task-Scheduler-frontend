import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { apiClient } from '../api/client'
import type { User } from '../types/team'

const TOKEN_KEY = 'task-scheduler-token'

interface AuthResponse {
  token: string
  user: User
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(sessionStorage.getItem(TOKEN_KEY))
  const user = ref<User | null>(null)
  const initialized = ref(false)

  const isAuthenticated = computed(() => Boolean(token.value && user.value))

  function setSession(data: AuthResponse) {
    token.value = data.token
    user.value = data.user
    initialized.value = true
    sessionStorage.setItem(TOKEN_KEY, data.token)
  }

  function clearSession() {
    token.value = null
    user.value = null
    initialized.value = true
    sessionStorage.removeItem(TOKEN_KEY)
  }

  async function login(email: string, password: string): Promise<User> {
    const result = await apiClient.post<AuthResponse>('/auth/login', { email, password })
    setSession(result)
    return result.user
  }

  async function register(name: string, email: string, password: string): Promise<User> {
    const result = await apiClient.post<AuthResponse>('/auth/register', { name, email, password })
    setSession(result)
    return result.user
  }

  async function fetchMe(): Promise<User | null> {
    if (!token.value) {
      clearSession()
      return null
    }

    try {
      const currentUser = await apiClient.get<User>('/auth/me')
      user.value = currentUser
      initialized.value = true
      return currentUser
    } catch {
      clearSession()
      return null
    }
  }

  async function ensureAuth(): Promise<boolean> {
    if (!initialized.value && token.value) {
      await fetchMe()
    } else {
      initialized.value = true
    }
    return isAuthenticated.value
  }

  async function logout(): Promise<void> {
    try {
      if (token.value) {
        await apiClient.post('/auth/logout', {})
      }
    } catch {
        
    } finally {
      clearSession()
    }
  }

  return {
    token,
    user,
    initialized,
    isAuthenticated,
    clearSession,
    login,
    register,
    fetchMe,
    ensureAuth,
    logout
  }
})