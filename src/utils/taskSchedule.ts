import type { Task } from '../types/task'

export function formatRecurrence(recurrence: NonNullable<Task['recurrence']>) {
  const labels: Record<string, string> = {
    daily: 'Täglich',
    weekly: 'Wöchentlich',
    monthly_day: 'Monatlich',
    monthly_weekday: 'Monatlich',
    yearly: 'Jährlich',
  }
  const type = typeof recurrence === 'string' ? recurrence : recurrence.type
  return labels[type] ?? type
}
