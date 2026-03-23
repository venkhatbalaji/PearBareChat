import { TinyEmitter } from "tiny-emitter"

export const RECEIVE_MESSAGE_UI = 'receive_message_ui'
export const CONNECTIONS_UI = 'connections_ui'
export const PEER_EVENT_UI = 'peer_event_ui'  // payload: { type: 'join' | 'leave' }

const uiEvent = new TinyEmitter()
export default uiEvent
