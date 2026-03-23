import { createSelector } from '@reduxjs/toolkit'

// ─── Primitive selectors ───────────────────────────────────────────────────────

export const selectMessages = state => state.chat.messages
export const selectPeersCount = state => state.chat.peersCount
export const selectRoomTopic = state => state.chat.roomTopic
export const selectConnectionStatus = state => state.chat.connectionStatus

// ─── Helpers ──────────────────────────────────────────────────────────────────

const isSameDay = (a, b) =>
  new Date(a).toDateString() === new Date(b).toDateString()

const getDateLabel = (isoString) => {
  const today = new Date()
  const date = new Date(isoString)
  const todayMidnight = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const dateMidnight = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  const diffDays = Math.round((todayMidnight - dateMidnight) / 86400000)
  if (diffDays === 0) return 'Today'
  if (diffDays === 1) return 'Yesterday'
  return date.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' })
}

// ─── Display list selector ─────────────────────────────────────────────────────
//
// Builds a display-ordered list for an *inverted* FlatList (data[0] = bottom).
//
// Algorithm:
//   1. Iterate messages in chronological order (oldest first, as stored).
//   2. Insert a date separator whenever the day changes.
//   3. Annotate each text message with `isGrouped = true` when the previous
//      message (chronologically) is from the same sender AND within 5 minutes.
//      Date separators and system messages both reset grouping.
//   4. Reverse the entire list so that index 0 = newest = rendered at the bottom
//      by the inverted FlatList.
//
// Why this reversal keeps `isGrouped` correct:
//   In the reversed array, item[i+1] is rendered just *above* item[i].
//   `isGrouped[i] = true` means "same sender as item[i+1]" which is exactly
//   "same sender as the message visually above" — so we suppress the sender label.

export const selectDisplayMessages = createSelector(
  [selectMessages],
  (messages) => {
    const result = []
    let lastDateStr = null
    let lastSenderKey = null
    let lastTimestamp = null

    for (const msg of messages) {
      if (msg.type === 'system') {
        // System messages break visual grouping
        result.push(msg)
        lastSenderKey = null
        lastTimestamp = null
        continue
      }

      // ── Date separator ──────────────────────────────────────────────────────
      const dateStr = msg.timestamp.slice(0, 10) // 'YYYY-MM-DD'
      if (dateStr !== lastDateStr) {
        result.push({
          id: `sep-${dateStr}`,
          type: 'dateSeparator',
          label: getDateLabel(msg.timestamp),
          timestamp: msg.timestamp,
        })
        lastDateStr = dateStr
        // Reset grouping across day boundary
        lastSenderKey = null
        lastTimestamp = null
      }

      // ── Grouping ────────────────────────────────────────────────────────────
      const senderKey = msg.local ? '__local__' : (msg.memberId || '__unknown__')
      const timeDiffMs = lastTimestamp
        ? new Date(msg.timestamp) - new Date(lastTimestamp)
        : Infinity
      const isGrouped = senderKey === lastSenderKey && timeDiffMs < 5 * 60 * 1000

      result.push({ ...msg, isGrouped })

      lastSenderKey = senderKey
      lastTimestamp = msg.timestamp
    }

    // Reverse for inverted FlatList: newest at index 0 (rendered at bottom)
    return result.slice().reverse()
  }
)
