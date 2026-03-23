import React, { useState, useCallback, useEffect, useRef } from 'react'
import { StatusBar } from 'expo-status-bar'
import {
  StyleSheet,
  Text,
  TextInput,
  View,
  FlatList,
  KeyboardAvoidingView,
  TouchableOpacity,
  Platform,
  Share,
  Pressable,
} from 'react-native'
import MaterialIcons from '@expo/vector-icons/MaterialIcons'
import { useDispatch, useSelector } from 'react-redux'

import { useBackend } from '../../component/BareProvider'
import uiEvent, { CONNECTIONS_UI, RECEIVE_MESSAGE_UI, PEER_EVENT_UI } from '../../lib/uiEvent'
import { addMessage, addSystemMessage, setPeersCount, setRoomTopic, setConnectionStatus, clearMessages } from '../../store/chatSlice'
import {
  selectDisplayMessages,
  selectPeersCount,
  selectRoomTopic,
  selectConnectionStatus,
} from '../../store/selectors'

// ─── Theme ────────────────────────────────────────────────────────────────────

const T = {
  bg:               '#0D1117',
  surface:          '#161B22',
  surfaceElevated:  '#1C2128',
  border:           '#30363D',
  accent:           '#58A6FF',
  accentDim:        '#1F3A5F',
  textPrimary:      '#E6EDF3',
  textSecondary:    '#8B949E',
  textMuted:        '#484F58',
  bubbleOwn:        '#1C4A9F',
  bubbleOwnBorder:  '#2563EB',
  bubbleOwnText:    '#E8F0FE',
  bubbleOther:      '#21262D',
  bubbleOtherText:  '#CDD9E5',
  systemText:       '#6E7681',
  dateSepText:      '#6E7681',
  sendActive:       '#58A6FF',
  sendDisabled:     '#21262D',
  inputBg:          '#0D1117',
  green:            '#3FB950',
  red:              '#F85149',
  warningBg:        '#2D1F14',
  warningBorder:    '#5A3A1A',
  warningText:      '#F2CC60',
}

// ─── Peer color mapping (consistent color per peer ID) ────────────────────────

const PEER_COLORS = ['#FF7B72', '#79C0FF', '#56D364', '#E3B341', '#D2A8FF', '#FFA657', '#39D353']
const getPeerColor = (memberId = '') => {
  let hash = 0
  for (let i = 0; i < memberId.length; i++) {
    hash = ((hash << 5) - hash) + memberId.charCodeAt(i)
    hash |= 0
  }
  return PEER_COLORS[Math.abs(hash) % PEER_COLORS.length]
}

// ─── Date Separator ───────────────────────────────────────────────────────────

const DateSeparator = React.memo(({ label }) => (
  <View style={styles.dateSepRow}>
    <View style={styles.dateSepLine} />
    <Text style={styles.dateSepText}>{label}</Text>
    <View style={styles.dateSepLine} />
  </View>
))

// ─── System Message ───────────────────────────────────────────────────────────

const SystemMessage = React.memo(({ text }) => (
  <View style={styles.systemRow}>
    <MaterialIcons name="info-outline" size={12} color={T.systemText} style={{ marginRight: 5 }} />
    <Text style={styles.systemText}>{text}</Text>
  </View>
))

// ─── Message Bubble ───────────────────────────────────────────────────────────

const MessageBubble = React.memo(({ item }) => {
  if (item.type === 'dateSeparator') return <DateSeparator label={item.label} />
  if (item.type === 'system') return <SystemMessage text={item.text} />

  const isLocal = item.local
  const isGrouped = item.isGrouped
  const peerColor = !isLocal ? getPeerColor(item.memberId) : T.accent
  const time = new Date(item.timestamp).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
  })

  return (
    <View style={[
      styles.bubbleRow,
      isLocal ? styles.bubbleRowRight : styles.bubbleRowLeft,
      isGrouped ? styles.bubbleRowGrouped : styles.bubbleRowFirst,
    ]}>
      {/* Sender label — only for remote messages, only when not grouped */}
      {!isLocal && !isGrouped && (
        <Text style={[styles.senderName, { color: peerColor }]}>
          {item.memberId ? item.memberId.slice(0, 8) : 'Peer'}
        </Text>
      )}

      <View style={[
        styles.bubble,
        isLocal ? styles.bubbleOwn : styles.bubbleOther,
      ]}>
        <Text style={[
          styles.bubbleText,
          isLocal ? styles.bubbleTextOwn : styles.bubbleTextOther,
        ]}>
          {item.message}
        </Text>
      </View>

      <Text style={[styles.timestamp, isLocal ? styles.timestampRight : styles.timestampLeft]}>
        {time}
      </Text>
    </View>
  )
})

// ─── Empty Chat Placeholder ───────────────────────────────────────────────────

const EmptyChat = React.memo(({ peersCount }) => (
  <View style={styles.emptyContainer}>
    {peersCount === 0 ? (
      <>
        <MaterialIcons name="wifi-tethering" size={36} color={T.textMuted} />
        <Text style={styles.emptyTitle}>Waiting for peers…</Text>
        <Text style={styles.emptySubtitle}>Share the room topic to invite others</Text>
      </>
    ) : (
      <>
        <MaterialIcons name="chat-bubble-outline" size={36} color={T.textMuted} />
        <Text style={styles.emptyTitle}>No messages yet</Text>
        <Text style={styles.emptySubtitle}>Send the first message!</Text>
      </>
    )}
  </View>
))

// ─── Room Setup Screen ────────────────────────────────────────────────────────

const RoomSetup = ({ onCreate, onJoin, isConnecting, backendAvailable }) => {
  const [topicInput, setTopicInput] = useState('')
  const actionsDisabled = isConnecting || !backendAvailable

  const handleJoin = useCallback(() => {
    const topic = topicInput.replace('Topic: ', '').trim()
    if (topic) onJoin(topic)
  }, [topicInput, onJoin])

  return (
    <View style={styles.setupContainer}>
      <StatusBar style="light" />
      <View style={styles.setupCard}>
        <View style={styles.setupIconWrap}>
          <MaterialIcons name="hub" size={32} color={T.accent} />
        </View>
        <Text style={styles.setupTitle}>PearBareChat</Text>
        <Text style={styles.setupSubtitle}>Serverless peer-to-peer messaging</Text>

        <TouchableOpacity
          style={[styles.createButton, actionsDisabled && styles.buttonDisabled]}
          onPress={onCreate}
          disabled={actionsDisabled}
        >
          <MaterialIcons name="add" size={18} color="#fff" />
          <Text style={styles.createButtonText}>
            {isConnecting ? 'Creating…' : 'Create Room'}
          </Text>
        </TouchableOpacity>

        <View style={styles.dividerRow}>
          <View style={styles.divider} />
          <Text style={styles.dividerText}>or join existing</Text>
          <View style={styles.divider} />
        </View>

        <View style={styles.joinRow}>
          <TextInput
            style={styles.topicInput}
            placeholder="Paste topic hash…"
            placeholderTextColor={T.textMuted}
            value={topicInput}
            onChangeText={setTopicInput}
            autoCapitalize="none"
            autoCorrect={false}
            returnKeyType="join"
            onSubmitEditing={handleJoin}
          />
          <TouchableOpacity
            style={[styles.joinButton, (!topicInput.trim() || actionsDisabled) && styles.buttonDisabled]}
            onPress={handleJoin}
            disabled={!topicInput.trim() || actionsDisabled}
          >
            <MaterialIcons name="login" size={18} color="#fff" />
          </TouchableOpacity>
        </View>
        {!backendAvailable && (
          <View style={styles.warningCard}>
            <MaterialIcons name="warning-amber" size={16} color={T.warningText} />
            <Text style={styles.warningText}>
              Expo Go cannot load the BareKit backend. Use `expo run:android` or a dev client build.
            </Text>
          </View>
        )}
      </View>
    </View>
  )
}

// ─── Home Screen ──────────────────────────────────────────────────────────────

export const HomeScreen = () => {
  const dispatch = useDispatch()
  const displayMessages = useSelector(selectDisplayMessages)
  const peersCount     = useSelector(selectPeersCount)
  const roomTopic      = useSelector(selectRoomTopic)
  const connectionStatus = useSelector(selectConnectionStatus)

  const [inputText, setInputText] = useState('')
  const [isConnecting, setIsConnecting] = useState(false)
  const backend = useBackend()
  const backendAvailable = Boolean(backend)

  // ── Event listeners (worklet → Redux) ──────────────────────────────────────
  useEffect(() => {
    const msgListener = uiEvent.on(RECEIVE_MESSAGE_UI, ({ memberId, message }) => {
      dispatch(addMessage({
        id: `remote-${Date.now()}-${Math.random().toString(36).slice(2)}`,
        message: message.message,
        local: false,
        timestamp: new Date().toISOString(),
        memberId,
        type: 'text',
      }))
    })

    const connListener = uiEvent.on(CONNECTIONS_UI, (count) => {
      dispatch(setPeersCount(count))
      dispatch(setConnectionStatus(count > 0 ? 'connected' : 'disconnected'))
    })

    const peerListener = uiEvent.on(PEER_EVENT_UI, ({ type }) => {
      dispatch(addSystemMessage(
        type === 'join' ? 'A peer joined the room' : 'A peer left the room'
      ))
    })

    return () => {
      msgListener.off()
      connListener.off()
      peerListener.off()
    }
  }, [dispatch])

  // ── Room actions ───────────────────────────────────────────────────────────
  const handleTopic = useCallback(
    (topic) => {
      dispatch(setRoomTopic(topic))
      setIsConnecting(false)
    },
    [dispatch]
  )

  const handleCreate = useCallback(() => {
    if (!backend || isConnecting) return
    setIsConnecting(true)
    backend.createRoom(handleTopic)
  }, [backend, isConnecting, handleTopic])

  const handleJoin = useCallback((topic) => {
    if (!backend || isConnecting) return
    setIsConnecting(true)
    dispatch(setRoomTopic(topic))
    backend.joinRoom(topic, handleTopic)
  }, [backend, isConnecting, dispatch, handleTopic])

  // ── Send message ───────────────────────────────────────────────────────────
  const handleSend = useCallback(() => {
    const text = inputText.trim()
    if (!text || !backend) return

    dispatch(addMessage({
      id: `local-${Date.now()}-${Math.random().toString(36).slice(2)}`,
      message: text,
      local: true,
      timestamp: new Date().toISOString(),
      type: 'text',
    }))
    backend.sendMessage(text, () => {})
    setInputText('')
  }, [inputText, backend, dispatch])

  // ── Leave room ─────────────────────────────────────────────────────────────
  const handleLeaveRoom = useCallback(() => {
    backend?.leaveRoom(() => {})
    dispatch(clearMessages())
    dispatch(setPeersCount(0))
    dispatch(setConnectionStatus('disconnected'))
    dispatch(setRoomTopic(''))
  }, [backend, dispatch])

  // ── Share topic ────────────────────────────────────────────────────────────
  const handleShareTopic = useCallback(() => {
    if (!roomTopic) return
    Share.share({
      message: roomTopic,
      title: 'PearBareChat Room Topic',
    })
  }, [roomTopic])

  // ── FlatList helpers ───────────────────────────────────────────────────────
  const renderItem = useCallback(({ item }) => <MessageBubble item={item} />, [])
  const keyExtractor = useCallback((item) => item.id, [])

  // ── Room setup screen ──────────────────────────────────────────────────────
  if (!roomTopic) {
    return (
      <RoomSetup
        onCreate={handleCreate}
        onJoin={handleJoin}
        isConnecting={isConnecting}
        backendAvailable={backendAvailable}
      />
    )
  }

  const shortTopic = `${roomTopic.slice(0, 8)}…${roomTopic.slice(-8)}`
  const isOnline = peersCount > 0

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={Platform.OS === 'ios' ? 60 : 0}
    >
      <StatusBar style="light" />

      {/* ── Header ─────────────────────────────────────────────────────────── */}
      <View style={styles.header}>
        <View style={styles.headerLeft}>
          <Pressable
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
            onPress={handleLeaveRoom}
            hitSlop={8}
          >
            <MaterialIcons name="arrow-back" size={20} color={T.textSecondary} />
          </Pressable>
          <View style={[styles.statusDot, isOnline ? styles.dotOnline : styles.dotOffline]} />
          <MaterialIcons name="lock" size={13} color={T.textSecondary} />
          <Text style={styles.headerTopic} numberOfLines={1}>{shortTopic}</Text>
        </View>

        <View style={styles.headerRight}>
          {/* Share topic button */}
          <Pressable
            style={({ pressed }) => [styles.iconBtn, pressed && styles.iconBtnPressed]}
            onPress={handleShareTopic}
            hitSlop={8}
          >
            <MaterialIcons name="share" size={18} color={T.textSecondary} />
          </Pressable>

          {/* Peer count badge */}
          <View style={styles.peersBadge}>
            <MaterialIcons name="people" size={13} color={T.textSecondary} />
            <Text style={styles.peersText}>{peersCount}</Text>
          </View>
        </View>
      </View>

      {/* ── Message list ───────────────────────────────────────────────────── */}
      <FlatList
        data={displayMessages}
        keyExtractor={keyExtractor}
        renderItem={renderItem}
        inverted
        contentContainerStyle={[
          styles.messageList,
          displayMessages.length === 0 && styles.messageListEmpty,
        ]}
        ListEmptyComponent={<EmptyChat peersCount={peersCount} />}
        keyboardShouldPersistTaps="handled"
        // Performance tuning for large message lists
        removeClippedSubviews
        initialNumToRender={20}
        maxToRenderPerBatch={15}
        updateCellsBatchingPeriod={50}
        windowSize={7}
      />

      {/* ── Input bar ──────────────────────────────────────────────────────── */}
      <View style={styles.inputContainer}>
        <TextInput
          style={styles.msgInput}
          placeholder="Message"
          placeholderTextColor={T.textMuted}
          value={inputText}
          onChangeText={setInputText}
          onSubmitEditing={handleSend}
          returnKeyType="send"
          multiline={false}
        />
        <TouchableOpacity
          style={[styles.sendButton, (!inputText.trim() || !backendAvailable) && styles.sendButtonDisabled]}
          onPress={handleSend}
          disabled={!inputText.trim() || !backendAvailable}
          activeOpacity={0.75}
        >
          <MaterialIcons name="send" size={17} color="#fff" />
        </TouchableOpacity>
      </View>
    </KeyboardAvoidingView>
  )
}

// ─── Styles ───────────────────────────────────────────────────────────────────

const styles = StyleSheet.create({
  // ── Layout
  container: {
    flex: 1,
    backgroundColor: T.bg,
  },

  // ── Header
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 16,
    paddingTop: Platform.OS === 'ios' ? 56 : 20,
    paddingBottom: 12,
    backgroundColor: T.surface,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: T.border,
  },
  headerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    flex: 1,
    minWidth: 0,
  },
  headerTopic: {
    fontSize: 13,
    fontWeight: '500',
    color: T.textSecondary,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
    flexShrink: 1,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginLeft: 8,
  },
  statusDot: {
    width: 7,
    height: 7,
    borderRadius: 4,
  },
  dotOnline: {
    backgroundColor: T.green,
  },
  dotOffline: {
    backgroundColor: T.textMuted,
  },
  iconBtn: {
    padding: 4,
    borderRadius: 6,
  },
  iconBtnPressed: {
    backgroundColor: T.surfaceElevated,
  },
  peersBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: T.surfaceElevated,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 10,
  },
  peersText: {
    fontSize: 12,
    color: T.textSecondary,
    fontWeight: '600',
  },

  // ── Message list
  messageList: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    flexGrow: 1,
  },
  messageListEmpty: {
    flex: 1,
    justifyContent: 'center',
  },

  // ── Empty state
  emptyContainer: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 40,
    gap: 8,
    transform: [{ scaleY: -1 }, { scaleX: -1 }],
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: '600',
    color: T.textSecondary,
    marginTop: 8,
  },
  emptySubtitle: {
    fontSize: 13,
    color: T.textMuted,
  },

  // ── Bubbles
  bubbleRow: {
    maxWidth: '80%',
  },
  bubbleRowLeft: {
    alignSelf: 'flex-start',
    alignItems: 'flex-start',
  },
  bubbleRowRight: {
    alignSelf: 'flex-end',
    alignItems: 'flex-end',
  },
  bubbleRowFirst: {
    marginTop: 10,
  },
  bubbleRowGrouped: {
    marginTop: 2,
  },
  senderName: {
    fontSize: 11,
    fontWeight: '600',
    marginBottom: 3,
    marginLeft: 10,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  bubble: {
    paddingHorizontal: 13,
    paddingVertical: 8,
    borderRadius: 16,
  },
  bubbleOwn: {
    backgroundColor: T.bubbleOwn,
    borderBottomRightRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: T.bubbleOwnBorder,
  },
  bubbleOther: {
    backgroundColor: T.bubbleOther,
    borderBottomLeftRadius: 4,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: T.border,
  },
  bubbleText: {
    fontSize: 15,
    lineHeight: 21,
  },
  bubbleTextOwn: {
    color: T.bubbleOwnText,
  },
  bubbleTextOther: {
    color: T.bubbleOtherText,
  },
  timestamp: {
    fontSize: 10,
    color: T.textMuted,
    marginTop: 3,
  },
  timestampLeft: {
    marginLeft: 10,
  },
  timestampRight: {
    marginRight: 10,
  },

  // ── Date separator
  dateSepRow: {
    flexDirection: 'row',
    alignItems: 'center',
    marginVertical: 14,
    gap: 10,
  },
  dateSepLine: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: T.border,
  },
  dateSepText: {
    fontSize: 11,
    color: T.dateSepText,
    fontWeight: '500',
  },

  // ── System message
  systemRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    marginVertical: 6,
    paddingHorizontal: 12,
  },
  systemText: {
    fontSize: 12,
    color: T.systemText,
    fontStyle: 'italic',
  },

  // ── Input bar
  inputContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 8,
    paddingBottom: Platform.OS === 'ios' ? 28 : 8,
    backgroundColor: T.surface,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: T.border,
    gap: 8,
  },
  msgInput: {
    flex: 1,
    minHeight: 38,
    maxHeight: 100,
    borderColor: T.border,
    borderWidth: 1,
    borderRadius: 19,
    paddingHorizontal: 14,
    paddingVertical: 8,
    fontSize: 15,
    backgroundColor: T.inputBg,
    color: T.textPrimary,
  },
  sendButton: {
    width: 38,
    height: 38,
    borderRadius: 19,
    backgroundColor: T.sendActive,
    alignItems: 'center',
    justifyContent: 'center',
  },
  sendButtonDisabled: {
    backgroundColor: T.sendDisabled,
  },

  // ── Room setup
  setupContainer: {
    flex: 1,
    backgroundColor: T.bg,
    justifyContent: 'center',
    padding: 24,
  },
  setupCard: {
    backgroundColor: T.surface,
    borderRadius: 20,
    padding: 28,
    alignItems: 'center',
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: T.border,
  },
  setupIconWrap: {
    width: 64,
    height: 64,
    borderRadius: 20,
    backgroundColor: T.accentDim,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 16,
  },
  setupTitle: {
    fontSize: 22,
    fontWeight: '700',
    color: T.textPrimary,
    marginBottom: 6,
  },
  setupSubtitle: {
    fontSize: 13,
    color: T.textSecondary,
    marginBottom: 28,
    textAlign: 'center',
  },
  createButton: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: T.accent,
    paddingVertical: 13,
    paddingHorizontal: 28,
    borderRadius: 12,
    width: '100%',
    justifyContent: 'center',
    marginBottom: 20,
  },
  createButtonText: {
    color: '#fff',
    fontSize: 15,
    fontWeight: '600',
  },
  buttonDisabled: {
    opacity: 0.45,
  },
  dividerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    width: '100%',
    marginBottom: 20,
    gap: 10,
  },
  divider: {
    flex: 1,
    height: StyleSheet.hairlineWidth,
    backgroundColor: T.border,
  },
  dividerText: {
    fontSize: 12,
    color: T.textMuted,
  },
  joinRow: {
    flexDirection: 'row',
    width: '100%',
    gap: 8,
  },
  warningCard: {
    marginTop: 16,
    width: '100%',
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 8,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 12,
    backgroundColor: T.warningBg,
    borderWidth: 1,
    borderColor: T.warningBorder,
  },
  warningText: {
    flex: 1,
    color: T.warningText,
    fontSize: 13,
    lineHeight: 18,
  },
  topicInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderColor: T.border,
    borderRadius: 10,
    paddingHorizontal: 13,
    fontSize: 13,
    backgroundColor: T.inputBg,
    color: T.textPrimary,
    fontFamily: Platform.OS === 'ios' ? 'Menlo' : 'monospace',
  },
  joinButton: {
    width: 44,
    height: 44,
    borderRadius: 10,
    backgroundColor: T.accent,
    alignItems: 'center',
    justifyContent: 'center',
  },
})

export default HomeScreen
