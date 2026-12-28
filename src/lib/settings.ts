import { storage } from 'wxt/utils/storage'
import type { FillOptions } from './fill'
import type { TimeFields } from './schedule'

export type Settings = TimeFields & FillOptions

export const defaultSettings: Settings = {
  mode: 'same',
  clockIn: '09:00',
  clockOut: '18:00',
  breakTime: '01:00',
  range: '10',
  keepExisting: true,
  skipHolidays: true,
}

export const savedSettings = storage.defineItem<Settings>('local:settings', { fallback: defaultSettings })
