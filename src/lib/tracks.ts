import type { Track } from '../types'

/**
 * The six defaults. Users can create custom tracks, so nothing anywhere may switch on
 * track name — always read `base` / `tint` / `text` / `icon` off the record.
 */
export const DEFAULT_TRACKS: Track[] = [
  { id: 'body', name: 'Body', base: '#FF5A2B', tint: '#FFF0EA', text: '#993C1D', icon: 'barbell' },
  { id: 'mind', name: 'Mind', base: '#7B5CFF', tint: '#EFEDFE', text: '#534AB7', icon: 'brain' },
  { id: 'wealth', name: 'Wealth', base: '#10B981', tint: '#E2F6EF', text: '#0F6E56', icon: 'wallet' },
  { id: 'spirit', name: 'Spirit', base: '#F2A93B', tint: '#FCF0DA', text: '#854F0B', icon: 'flame' },
  { id: 'craft', name: 'Craft', base: '#3B8EF0', tint: '#E7F1FC', text: '#185FA5', icon: 'tool' },
  { id: 'bonds', name: 'Bonds', base: '#EE4C8B', tint: '#FCEAF1', text: '#993556', icon: 'heart' },
]

export const FALLBACK_TRACK: Track = {
  id: 'unknown',
  name: 'Other',
  base: '#8C8079',
  tint: '#F3EFEC',
  text: '#5C534D',
  icon: 'target',
}
