export type AppView = 'home' | 'chat'

export type KnownJewelryType = 'ring' | 'necklace' | 'earrings' | 'bracelet'
export type JewelryType = KnownJewelryType | string

export interface BaseJewelryParams {
  type: JewelryType
  metal: string
  finish?: string
  style: string
  gemstone?: string
  occasion?: string
  details?: string
}

export type JewelryParams = BaseJewelryParams

export type ImageOperation = 'generate' | 'edit' | 'masked-edit'

export interface GeneratedImage {
  id: string
  url: string
  prompt: string
  operation: ImageOperation
  createdAt: number
  parentImageId?: string
  revisedPrompt?: string
  variantLabel?: string
  params?: JewelryParams
}

export type ConversationMode = 'fast' | 'plan'

export interface PlanOption {
  id: string
  label: string
  description: string
  recommended?: boolean
}

export interface PlanQuestion {
  id: string
  question: string
  helpText?: string
  allowMultiple: boolean
  options: PlanOption[]
}

export type PlanAnswers = Record<string, string[]>

export interface PlanQuestionBatch {
  summary: string
  questions: PlanQuestion[]
  answers?: PlanAnswers
  status: 'open' | 'submitted'
}

export interface ChatMessage {
  id: string
  role: 'user' | 'assistant'
  content: string
  images?: GeneratedImage[]
  chips?: string[]
  plan?: PlanQuestionBatch
  isLoading?: boolean
  phase?: 'plan' | 'generation'
  timestamp: number
}

export interface Conversation {
  id: string
  title: string
  mode: ConversationMode
  createdAt: number
  updatedAt: number
  messages: ChatMessage[]
  activeImageId?: string
  currentParams?: JewelryParams
  sourceImage?: {
    id: string
    url: string
    prompt: string
    variantLabel?: string
  }
}

export interface GenerateResponse {
  text: string
  images: GeneratedImage[]
  params: JewelryParams
  chips: string[]
}

export interface EditResponse {
  text: string
  images: GeneratedImage[]
  chips: string[]
}
