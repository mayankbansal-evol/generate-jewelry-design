import 'server-only'

import { InMemoryCredentialStore, type ImageContent } from '@earendil-works/pi-ai'
import {
  createAgentSession,
  DefaultResourceLoader,
  defineTool,
  ModelRuntime,
  SessionManager,
  SettingsManager,
} from '@earendil-works/pi-coding-agent'
import { Type } from 'typebox'
import type { JewelryParams, PlanQuestion } from '@/types'

const PROVIDER = 'opencode-go'
const MODEL = 'minimax-m3'

const BASE_SYSTEM_PROMPT = `
You are Evol's jewelry design agent. Evol creates refined, manufacturable jewelry featuring lab-grown diamonds.

Rules:
- Handle only the current operation. There is no prior conversation.
- Preserve explicit user constraints. Never invent sentimental details or unsupported claims.
- Allowed metals are White Gold, Yellow Gold, Rose Gold, and Silver. Default to White Gold only when unspecified.
- Prefer precise visual and construction language over marketing language.
- Call the one available tool exactly once. Do not answer with prose before or after the tool call.
`.trim()

function requireKey(): string {
  const key = process.env.OPENCODE_API_KEY
  if (!key) throw new Error('OPENCODE_API_KEY is not configured')
  return key
}

async function createJewelrySession(
  systemPrompt: string,
  toolName: string,
  customTool: ReturnType<typeof defineTool>,
) {
  const credentials = new InMemoryCredentialStore()
  const modelRuntime = await ModelRuntime.create({ credentials, modelsPath: null })
  await modelRuntime.setRuntimeApiKey(PROVIDER, requireKey())

  const model = modelRuntime.getModel(PROVIDER, MODEL)
  if (!model) throw new Error(`Pi model ${PROVIDER}/${MODEL} is unavailable`)

  const settingsManager = SettingsManager.inMemory({
    compaction: { enabled: false },
    retry: { enabled: true, maxRetries: 1 },
  })
  const loader = new DefaultResourceLoader({
    cwd: process.cwd(),
    agentDir: process.cwd(),
    settingsManager,
    noExtensions: true,
    noSkills: true,
    noPromptTemplates: true,
    noThemes: true,
    noContextFiles: true,
    systemPrompt,
  })
  await loader.reload()

  return createAgentSession({
    cwd: process.cwd(),
    agentDir: process.cwd(),
    modelRuntime,
    model,
    thinkingLevel: 'low',
    tools: [toolName],
    customTools: [customTool],
    resourceLoader: loader,
    sessionManager: SessionManager.inMemory(),
    settingsManager,
  })
}

const optionSchema = Type.Object({
  id: Type.String({ description: 'Stable kebab-case option id' }),
  label: Type.String({ description: 'Short option label, at most five words' }),
  description: Type.String({ description: 'One short sentence describing the visual impact' }),
  recommended: Type.Boolean({ description: 'True for exactly one option per question' }),
})

const questionSchema = Type.Object({
  id: Type.String({ description: 'Stable kebab-case question id' }),
  question: Type.String({ description: 'A concise question phrased for the customer' }),
  helpText: Type.String({ description: 'Why this choice matters, in one short sentence' }),
  allowMultiple: Type.Boolean({
    description: 'Whether more than one listed option can be selected',
  }),
  options: Type.Array(optionSchema, { minItems: 2, maxItems: 4 }),
})

export interface PlanResult {
  summary: string
  questions: PlanQuestion[]
}

export async function createPlanQuestions(userPrompt: string): Promise<PlanResult> {
  let captured: PlanResult | undefined
  const tool = defineTool({
    name: 'submit_plan_questions',
    label: 'Submit plan questions',
    description: 'Return the complete bundled question set for the jewelry design brief.',
    parameters: Type.Object({
      summary: Type.String({
        description: 'One sentence summarizing the design direction understood so far',
      }),
      questions: Type.Array(questionSchema, { minItems: 2, maxItems: 5 }),
    }),
    execute: async (_toolCallId, params) => {
      captured = params
      return {
        content: [{ type: 'text', text: 'Question batch accepted.' }],
        details: {},
      }
    },
  })
  const { session } = await createJewelrySession(
    `${BASE_SYSTEM_PROMPT}\n\nCreate one bundled set of only the material choices that remain unclear. Every question needs 2-4 useful options, exactly one recommended option, and the UI will add a custom Other choice. Do not ask for information already explicit in the prompt.`,
    'submit_plan_questions',
    tool,
  )

  try {
    await session.prompt(
      `Create the Plan Mode question batch for this single request:\n\n${userPrompt}`,
    )
  } finally {
    session.dispose()
  }
  if (!captured) throw new Error('The planning agent did not return a question batch')
  return captured
}

const jewelryParamsSchema = Type.Object({
  type: Type.String(),
  metal: Type.String(),
  finish: Type.String(),
  style: Type.String(),
  gemstone: Type.String(),
  occasion: Type.String(),
  details: Type.String(),
})

export interface GenerationBrief {
  text: string
  params: JewelryParams
  chips: string[]
}

export async function interpretGenerationPrompt(userPrompt: string): Promise<GenerationBrief> {
  let captured: GenerationBrief | undefined
  const tool = defineTool({
    name: 'submit_generation_brief',
    label: 'Submit generation brief',
    description: 'Return the structured brief used to generate the three initial candidates.',
    parameters: Type.Object({
      text: Type.String({
        description: 'A calm, concise sentence introducing the three directions',
      }),
      params: jewelryParamsSchema,
      chips: Type.Array(Type.String(), { minItems: 3, maxItems: 3 }),
    }),
    execute: async (_toolCallId, params) => {
      captured = params
      return { content: [{ type: 'text', text: 'Generation brief accepted.' }], details: {} }
    },
  })
  const { session } = await createJewelrySession(
    `${BASE_SYSTEM_PROMPT}\n\nTranslate the request into one complete image-generation brief. Use an empty string for optional values that are not inferable. Chips must be three specific, short next edits.`,
    'submit_generation_brief',
    tool,
  )

  try {
    await session.prompt(
      `Prepare the initial generation brief from this single request:\n\n${userPrompt}`,
    )
  } finally {
    session.dispose()
  }
  if (!captured) throw new Error('The generation agent did not return a brief')
  return captured
}

export interface EditBrief {
  text: string
  editPrompt: string
  chips: string[]
}

export async function interpretEditPrompt(
  sourceImage: ImageContent,
  changeRequest: string,
): Promise<EditBrief> {
  let captured: EditBrief | undefined
  const tool = defineTool({
    name: 'submit_image_edit',
    label: 'Submit image edit',
    description: 'Return the exact edit prompt for the selected jewelry image.',
    parameters: Type.Object({
      text: Type.String({ description: 'A concise acknowledgement of the requested change' }),
      editPrompt: Type.String({
        description:
          'A precise edit instruction that changes only the requested area and preserves everything else',
      }),
      chips: Type.Array(Type.String(), { minItems: 3, maxItems: 3 }),
    }),
    execute: async (_toolCallId, params) => {
      captured = params
      return { content: [{ type: 'text', text: 'Edit brief accepted.' }], details: {} }
    },
  })
  const { session } = await createJewelrySession(
    `${BASE_SYSTEM_PROMPT}\n\nInspect the one attached selected image. Apply only the latest change request and explicitly preserve every unmentioned material, stone, proportion, and photographic property. The edit prompt must be an instruction, not a full redesign.`,
    'submit_image_edit',
    tool,
  )

  try {
    await session.prompt(
      `Prepare one image edit from this latest request only:\n\n${changeRequest}`,
      {
        images: [sourceImage],
      },
    )
  } finally {
    session.dispose()
  }
  if (!captured) throw new Error('The editing agent did not return an edit brief')
  return captured
}
