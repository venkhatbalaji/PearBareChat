import { createSlice } from '@reduxjs/toolkit'

const MAX_MESSAGES = 1000

const chatSlice = createSlice({
  name: 'chat',
  initialState: {
    messages: [],
    peersCount: 0,
    roomTopic: '',
    connectionStatus: 'disconnected', // 'disconnected' | 'connecting' | 'connected'
  },
  reducers: {
    addMessage: (state, action) => {
      // Deduplicate by id to handle P2P reconnect re-delivery
      if (state.messages.some(m => m.id === action.payload.id)) return
      state.messages.push(action.payload)
      // Cap to MAX_MESSAGES — drop oldest entries (front of array) first
      if (state.messages.length > MAX_MESSAGES) {
        state.messages.splice(0, state.messages.length - MAX_MESSAGES)
      }
    },
    addSystemMessage: (state, action) => {
      state.messages.push({
        id: `system-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
        type: 'system',
        text: action.payload,
        timestamp: new Date().toISOString(),
      })
    },
    setPeersCount: (state, action) => {
      state.peersCount = action.payload
    },
    setRoomTopic: (state, action) => {
      state.roomTopic = action.payload
      state.connectionStatus = 'connected'
    },
    setConnectionStatus: (state, action) => {
      state.connectionStatus = action.payload
    },
    clearMessages: (state) => {
      state.messages = []
    },
  },
})

export const {
  addMessage,
  addSystemMessage,
  setPeersCount,
  setRoomTopic,
  setConnectionStatus,
  clearMessages,
} = chatSlice.actions

export default chatSlice.reducer
