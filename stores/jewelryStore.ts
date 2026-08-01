import { create } from 'zustand'
import {
  deleteConversation as deleteConversationFromDB,
  getAllConversations,
  saveConversation,
} from '@/lib/db'
import type {
  AppView,
  ChatMessage,
  Conversation,
  ConversationMode,
  GeneratedImage,
  JewelryParams,
} from '@/types'

interface JewelryStore {
  view: AppView
  conversations: Conversation[]
  activeConversationId: string | null
  isGenerating: boolean
  error: string | null
  drawerOpen: boolean
  drawerTab: 'chats' | 'images'
  pendingBranchImage: { url: string; variantLabel?: string } | null
  setView: (view: AppView) => void
  setError: (error: string | null) => void
  setDrawerOpen: (open: boolean) => void
  setDrawerTab: (tab: 'chats' | 'images') => void
  setIsGenerating: (value: boolean) => void
  hydrate: () => Promise<void>
  startNewConversation: (firstPrompt: string, mode: ConversationMode) => string
  startBranchedConversation: (
    imageUrl: string,
    variantLabel?: string,
    mode?: ConversationMode,
    initialPrompt?: string,
  ) => string
  loadConversation: (id: string) => void
  deleteConversation: (id: string) => Promise<void>
  openBranchModal: (url: string, variantLabel?: string) => void
  closeBranchModal: () => void
  addMessage: (message: ChatMessage) => void
  updateLastAssistantMessage: (update: Partial<ChatMessage>) => void
  setCurrentParams: (params: JewelryParams) => void
  setActiveImage: (imageId: string) => void
  persistActiveConversation: () => Promise<void>
  reset: () => void
}

function generateId(): string {
  return crypto.randomUUID()
}

function titleFromPrompt(prompt: string): string {
  const clean = prompt.replace(/\s+/g, ' ').trim()
  return clean.length > 60 ? `${clean.slice(0, 57)}...` : clean
}

function findImage(conversations: Conversation[], imageUrl: string): GeneratedImage | undefined {
  for (const conversation of conversations) {
    for (const message of conversation.messages) {
      const image = message.images?.find((candidate) => candidate.url === imageUrl)
      if (image) return image
    }
  }
  return undefined
}

function migrateConversation(conversation: Conversation): Conversation {
  const messages: ChatMessage[] = conversation.messages.map((message) => {
    const legacyPhase = (message as unknown as { phase?: string }).phase
    const migrated: ChatMessage = {
      ...message,
      ...(legacyPhase ? { phase: legacyPhase === 'qa' ? 'plan' : 'generation' } : {}),
    }
    if (message.images) {
      migrated.images = message.images.map((image) => ({
        ...image,
        id: image.id || generateId(),
        prompt: image.prompt || image.revisedPrompt || conversation.title,
        operation: image.operation || ('generate' as const),
        createdAt: image.createdAt || message.timestamp,
      }))
    }
    return migrated
  })
  const legacyMode = (conversation as unknown as { mode?: string }).mode
  return {
    ...conversation,
    mode: legacyMode === 'design' ? 'plan' : legacyMode === 'plan' ? 'plan' : 'fast',
    messages,
  }
}

export const useJewelryStore = create<JewelryStore>((set, get) => ({
  view: 'home',
  conversations: [],
  activeConversationId: null,
  isGenerating: false,
  error: null,
  drawerOpen: false,
  drawerTab: 'chats',
  pendingBranchImage: null,

  setView: (view) => set({ view }),
  setError: (error) => set({ error }),
  setDrawerOpen: (drawerOpen) => set({ drawerOpen }),
  setDrawerTab: (drawerTab) => set({ drawerTab }),
  setIsGenerating: (isGenerating) => set({ isGenerating }),

  hydrate: async () => {
    try {
      const conversations = (await getAllConversations()).map(migrateConversation)
      set({ conversations })
    } catch (error: unknown) {
      console.error('Failed to hydrate from IndexedDB:', error)
    }
  },

  startNewConversation: (firstPrompt, mode) => {
    const id = generateId()
    const now = Date.now()
    const conversation: Conversation = {
      id,
      title: titleFromPrompt(firstPrompt),
      mode,
      createdAt: now,
      updatedAt: now,
      messages: [{ id: generateId(), role: 'user', content: firstPrompt, timestamp: now }],
    }
    set((state) => ({
      conversations: [conversation, ...state.conversations],
      activeConversationId: id,
      view: 'chat',
      error: null,
    }))
    return id
  },

  startBranchedConversation: (imageUrl, variantLabel, mode = 'fast', initialPrompt) => {
    const id = generateId()
    const now = Date.now()
    const existing = findImage(get().conversations, imageUrl)
    const sourceImage = {
      id: existing?.id ?? generateId(),
      url: imageUrl,
      prompt: existing?.prompt ?? 'Preserve the selected jewelry design',
      ...(variantLabel ? { variantLabel } : {}),
    }
    const conversation: Conversation = {
      id,
      title: initialPrompt ? titleFromPrompt(initialPrompt) : `Branch: ${variantLabel ?? 'design'}`,
      mode,
      sourceImage,
      activeImageId: sourceImage.id,
      createdAt: now,
      updatedAt: now,
      messages: initialPrompt
        ? [{ id: generateId(), role: 'user', content: initialPrompt, timestamp: now }]
        : [],
    }
    set((state) => ({
      conversations: [conversation, ...state.conversations],
      activeConversationId: id,
      view: 'chat',
      error: null,
      drawerOpen: false,
      pendingBranchImage: null,
    }))
    return id
  },

  loadConversation: (id) =>
    set({ activeConversationId: id, view: 'chat', error: null, drawerOpen: false }),

  deleteConversation: async (id) => {
    await deleteConversationFromDB(id)
    set((state) => {
      const conversations = state.conversations.filter((conversation) => conversation.id !== id)
      const activeConversationId =
        state.activeConversationId === id ? null : state.activeConversationId
      return {
        conversations,
        activeConversationId,
        view: activeConversationId ? state.view : 'home',
      }
    })
  },

  openBranchModal: (url, variantLabel) =>
    set({ pendingBranchImage: { url, ...(variantLabel ? { variantLabel } : {}) } }),
  closeBranchModal: () => set({ pendingBranchImage: null }),

  addMessage: (message) =>
    set((state) => ({
      conversations: state.conversations.map((conversation) =>
        conversation.id === state.activeConversationId
          ? {
              ...conversation,
              messages: [...conversation.messages, message],
              updatedAt: Date.now(),
            }
          : conversation,
      ),
    })),

  updateLastAssistantMessage: (update) =>
    set((state) => ({
      conversations: state.conversations.map((conversation) => {
        if (conversation.id !== state.activeConversationId) return conversation
        const messages = [...conversation.messages]
        for (let index = messages.length - 1; index >= 0; index--) {
          const message = messages[index]
          if (message?.role === 'assistant') {
            messages[index] = { ...message, ...update }
            break
          }
        }
        return { ...conversation, messages, updatedAt: Date.now() }
      }),
    })),

  setCurrentParams: (currentParams) =>
    set((state) => ({
      conversations: state.conversations.map((conversation) =>
        conversation.id === state.activeConversationId
          ? { ...conversation, currentParams, updatedAt: Date.now() }
          : conversation,
      ),
    })),

  setActiveImage: (activeImageId) =>
    set((state) => ({
      conversations: state.conversations.map((conversation) =>
        conversation.id === state.activeConversationId
          ? { ...conversation, activeImageId, updatedAt: Date.now() }
          : conversation,
      ),
    })),

  persistActiveConversation: async () => {
    const state = get()
    const conversation = state.conversations.find(
      (candidate) => candidate.id === state.activeConversationId,
    )
    if (conversation) await saveConversation(conversation)
  },

  reset: () =>
    set({
      view: 'home',
      activeConversationId: null,
      isGenerating: false,
      error: null,
      drawerOpen: false,
    }),
}))

export function getActiveConversation(state: JewelryStore): Conversation | undefined {
  return state.conversations.find((conversation) => conversation.id === state.activeConversationId)
}

export function getConversationImage(
  conversation: Conversation | undefined,
  imageId: string | undefined,
): GeneratedImage | undefined {
  if (!conversation || !imageId) return undefined
  for (const message of conversation.messages) {
    const image = message.images?.find((candidate) => candidate.id === imageId)
    if (image) return image
  }
  if (conversation.sourceImage?.id === imageId) {
    return {
      ...conversation.sourceImage,
      operation: 'edit',
      createdAt: conversation.createdAt,
    }
  }
  return undefined
}
