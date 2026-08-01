import 'server-only'

import OpenAI, { toFile } from 'openai'
import { IMAGE_MODEL } from '@/lib/models'
import type { GeneratedImage, ImageOperation } from '@/types'

const client = new OpenAI({ apiKey: process.env.OPENAI_API_KEY })

function id(): string {
  return crypto.randomUUID()
}

function outputUrl(data: { b64_json?: string | null; url?: string | null }): string {
  if (data.b64_json) return `data:image/png;base64,${data.b64_json}`
  if (data.url) return data.url
  throw new Error('OpenAI returned an image without data')
}

export function parseImageDataUrl(dataUrl: string): { data: string; mimeType: string } {
  const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl)
  if (!match?.[1] || !match[2]) throw new Error('Only PNG, JPEG, or WebP data images are supported')
  return { mimeType: match[1], data: match[2] }
}

interface GenerateImageInput {
  prompt: string
  variantLabel: string
}

export async function generateOpenAIImages(
  inputs: GenerateImageInput[],
): Promise<GeneratedImage[]> {
  const createdAt = Date.now()
  return Promise.all(
    inputs.map(async ({ prompt, variantLabel }) => {
      const response = await client.images.generate({
        model: IMAGE_MODEL,
        prompt,
        n: 1,
        size: '1024x1024',
        quality: 'high',
      })
      const data = response.data?.[0]
      if (!data) throw new Error(`No image returned for ${variantLabel}`)
      return {
        id: id(),
        url: outputUrl(data),
        prompt,
        operation: 'generate' as const,
        createdAt,
        variantLabel,
        ...(data.revised_prompt ? { revisedPrompt: data.revised_prompt } : {}),
      }
    }),
  )
}

interface EditImageInput {
  sourceDataUrl: string
  maskDataUrl?: string
  prompt: string
  parentImageId: string
}

export async function editOpenAIImage({
  sourceDataUrl,
  maskDataUrl,
  prompt,
  parentImageId,
}: EditImageInput): Promise<GeneratedImage> {
  const source = parseImageDataUrl(sourceDataUrl)
  const sourceFile = await toFile(Buffer.from(source.data, 'base64'), 'source.png', {
    type: source.mimeType,
  })
  const mask = maskDataUrl ? parseImageDataUrl(maskDataUrl) : undefined
  const maskFile = mask
    ? await toFile(Buffer.from(mask.data, 'base64'), 'mask.png', { type: mask.mimeType })
    : undefined

  const response = await client.images.edit({
    model: IMAGE_MODEL,
    image: sourceFile,
    ...(maskFile ? { mask: maskFile } : {}),
    prompt,
    n: 1,
    size: '1024x1024',
    input_fidelity: 'high',
  })
  const data = response.data?.[0]
  if (!data) throw new Error('No image returned from edit')
  const operation: ImageOperation = maskFile ? 'masked-edit' : 'edit'
  return {
    id: id(),
    url: outputUrl(data),
    prompt,
    operation,
    createdAt: Date.now(),
    parentImageId,
    variantLabel: maskFile ? 'Selected edit' : 'Edited',
    ...(data.revised_prompt ? { revisedPrompt: data.revised_prompt } : {}),
  }
}
