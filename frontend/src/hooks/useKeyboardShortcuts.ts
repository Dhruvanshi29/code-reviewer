import { useEffect } from 'react'

/** Global keyboard shortcut hook. Ignores events fired while the user is
 *  typing in inputs/textareas/contenteditable to avoid stomping natural
 *  editing behaviour. Chord format: 'mod+k', 'shift+?', 'g h', etc. */
export type Shortcut = {
  keys: string
  handler: (event: KeyboardEvent) => void
  /** Fire even when focus is inside an input. Off by default. */
  allowInInput?: boolean
  description?: string
}

const IS_MAC = typeof navigator !== 'undefined' && /Mac|iPod|iPhone|iPad/.test(navigator.platform)

function matches(event: KeyboardEvent, chord: string): boolean {
  const parts = chord.toLowerCase().split('+').map((p) => p.trim())
  const mainKey = parts[parts.length - 1]
  const need = new Set(parts.slice(0, -1))
  const modOk = need.has('mod') ? (IS_MAC ? event.metaKey : event.ctrlKey) : true
  const ctrlOk = need.has('ctrl') ? event.ctrlKey : true
  const metaOk = need.has('meta') ? event.metaKey : true
  const shiftOk = need.has('shift') ? event.shiftKey : !event.shiftKey || mainKey === '?' || need.has('shift')
  const altOk = need.has('alt') ? event.altKey : true
  return (
    modOk &&
    ctrlOk &&
    metaOk &&
    shiftOk &&
    altOk &&
    event.key.toLowerCase() === mainKey
  )
}

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  if (target.isContentEditable) return true
  const tag = target.tagName
  return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT'
}

export function useKeyboardShortcuts(shortcuts: Shortcut[]): void {
  useEffect(() => {
    function onKey(event: KeyboardEvent) {
      for (const s of shortcuts) {
        if (!s.allowInInput && isTypingTarget(event.target)) continue
        if (matches(event, s.keys)) {
          event.preventDefault()
          s.handler(event)
          return
        }
      }
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [shortcuts])
}
