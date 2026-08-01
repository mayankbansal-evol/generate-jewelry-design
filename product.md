# Jewelry Generation — Product Direction

## Product vision

Build a best-in-class jewelry design studio where a user can turn an idea into images, choose a direction, and refine it through conversation or precise visual selections.

The defining workflow is:

1. Describe a jewelry idea.
2. When useful, answer a short batch of visual multiple-choice questions in Plan Mode.
3. Receive three distinct image options.
4. Select one image as the active design.
5. Continue from only that image and the latest instruction.
6. Edit the whole design or select an area with a mask.
7. Return to any version or branch it into a new chat.

The product should feel like collaborating with a jewelry designer, not operating an image-generation console.

## Product decisions

These decisions define the product and should remain stable throughout implementation.

### One active design

The initial response contains three candidates. The user must select one before continuing. Each later edit produces one result by default and makes it the new active design.

An explicit “Create three variations” action may be added later, but multiple outputs are not the default iteration model.

### Minimal model context

Chat history is a user-facing record, not automatic model context. Each operation receives only:

- the fixed system prompt;
- the latest user instruction;
- one selected source image, when editing; and
- one mask, when editing a selected region.

Previous prompts, unused candidates, and unrelated images are never replayed automatically.

### Structured Plan Mode

When a starting prompt is underspecified, the product asks a few high-value questions as one interactive batch instead of conducting a slow question-by-question chat.

Each question provides:

- two to five clear visual options;
- a recommended option when there is a sensible default;
- an “Other” field for the user's own answer; and
- support for single or multiple selection where appropriate.

The user answers the entire set and submits once. They can also skip optional questions or choose “Generate now” to keep the original prompt.

After submission, the product shows a concise, editable design brief. The original prompt and answers are compiled into one canonical generation prompt. The generation call receives that prompt—not the planning transcript.

### Image lineage is the source of truth

Every generated image records its parent image, prompt, operation, model, and chat. This enables version history and branching without rebuilding state from messages.

Branching an image creates a new chat linked to its source. The original chat remains unchanged.

### Preserve by default

Edits retain all properties the user did not ask to change: jewelry category, composition, camera angle, lighting, materials, stone placement, and unaffected regions.

Masks provide stronger guidance for local edits, but the UI must explain that model-generated edits may not follow a pixel-perfect boundary.

### Clear technology ownership

- **Next.js:** product UI only.
- **Clerk:** authentication.
- **Convex:** authorization, persistence, realtime state, files, and durable workflows.
- **Pi Agent SDK:** constrained agent harness for each image operation.
- **OpenCode Go / MiniMax M3:** intent interpretation and tool orchestration through Pi.
- **OpenAI GPT Image:** image generation and editing.

There should be no second agent runtime and no generation business logic in Next.js server actions.

## Core experience

### Landing

The landing page centers on the prompt composer and demonstrates the flow: **prompt → choose → refine**.

It should include curated jewelry examples and restrained ambient animation inspired by gemstones, reflections, and caustics. Motion must not compete with the composer and must honor reduced-motion preferences.

A guest may compose a prompt and explore examples. Clerk sign-in is required immediately before the first paid generation.

### Plan Mode

Plan Mode is available from the composer and may be suggested automatically when clarification would materially improve the result. It must not interrupt a sufficiently detailed prompt.

The question bundle should focus on visible decisions such as:

- jewelry type and proportions;
- metal and finish;
- gemstone, cut, and color;
- overall style or reference era;
- setting and construction details; and
- presentation, background, or camera view.

Ask only questions that meaningfully affect the image. Avoid technical manufacturing questions unless the user's request is explicitly production-oriented.

UX behavior:

- Present all questions together as compact cards.
- Use image swatches or small visual examples when they communicate an option better than text.
- Allow answers to be changed before submission.
- Preserve partially completed answers when the panel is closed.
- Clearly distinguish required and optional questions.
- Allow keyboard selection and announce state changes accessibly.
- Submit the bundle once, then show the editable brief before generation.
- Store the answers for the user's record, but do not replay them as separate model messages.

### Initial generation

- Submit one prompt.
- Generate three candidates in one job.
- Show clear progress without shifting the layout.
- Allow inspection, comparison, download, and selection.
- Prevent editing until a candidate is selected.

### Iteration

- Keep the selected image prominent beside the composer.
- State clearly which image the next instruction will edit.
- Send only the latest prompt and selected image.
- Produce one child image and make it active.
- Keep the parent available in the version history.

### Masked editing

- Enter selection mode on the active image.
- Paint or erase a mask with brush size, undo, redo, clear, zoom, and overlay controls.
- Describe the change and confirm the selected source.
- Submit a same-dimension PNG mask with an alpha channel.
- Store the mask and resulting child image as part of the design lineage.

### Versioning and branching

- Show a compact version rail rather than replaying every image in chat.
- Allow any version to become active again.
- Offer “Branch into new chat” on every image.
- Keep each branch independent after its creation.

## Studio UX

The desktop studio has three coordinated areas:

1. **Chat** — instructions, concise agent status, errors, and retry controls.
2. **Canvas** — active image, comparison, masking, zoom, and export.
3. **Versions** — initial candidates and parent/child history.

On mobile, the canvas remains primary while chat and versions become sheets or tabs.

UX requirements:

- The active source is always visible and unambiguous.
- All essential actions work without hover.
- Generation does not block unrelated studio interactions.
- Cancel, retry, and failure states belong to the affected job.
- Unsent text and in-progress masks survive transient failures.
- Keyboard navigation, visible focus, WCAG AA contrast, and reduced motion are supported.
- Draft iterations prioritize speed; final export can use a higher-quality setting.

## AI operation contract

Pi runs one ephemeral, server-side session for each operation. Convex owns durable product history; Pi does not restore the full chat.

```ts
type DesignOperation =
  | {
      kind: "plan_design";
      prompt: string;
    }
  | {
      kind: "generate_candidates";
      prompt: string;
      candidateCount: 3;
    }
  | {
      kind: "iterate_selected";
      prompt: string;
      sourceAssetId: string;
    }
  | {
      kind: "masked_edit";
      prompt: string;
      sourceAssetId: string;
      maskAssetId: string;
    };
```

The backend resolves asset IDs only after authorization. The model never receives an asset merely because the client supplied its ID.

Plan Mode returns structured UI data rather than prose-only questions:

```ts
type PlanQuestion = {
  id: string;
  label: string;
  helpText?: string;
  selection: "single" | "multiple";
  required: boolean;
  options: Array<{
    id: string;
    label: string;
    description?: string;
    recommended?: boolean;
    visualAssetId?: string;
  }>;
  allowCustomAnswer: true;
};
```

The structured result includes the question batch and, after submission, a canonical design brief. Runtime schemas validate both shapes before the UI or image tools use them.

### Pi configuration

- Use the current `@earendil-works/pi-coding-agent` package.
- Use Pi's built-in `opencode-go` provider and resolve `minimax-m3` from Pi's model catalog.
- Read `OPENCODE_API_KEY` only in the server environment.
- Do not create a direct OpenCode HTTP client or custom provider implementation.
- Start a new in-memory session for every job.
- Remove Pi's default coding tools.
- Expose only typed jewelry image tools.
- Stream normalized status events, never raw model reasoning.
- Fail deployment checks if the provider or model cannot be resolved.

MiniMax M3 interprets intent, normalizes the operation, selects an approved tool, and writes concise status text. It does not generate pixels.

### OpenAI image operations

Use OpenAI's Image API for:

- three initial candidates;
- single selected-image edits; and
- source image plus alpha-mask edits.

Keep the OpenAI integration behind a typed adapter. Verify the current GPT Image model name and supported parameters during implementation instead of embedding an assumed permanent version in product logic.

### System prompt

The system prompt should be a short, versioned contract containing:

1. Role and objective.
2. The single-operation input contract.
3. Preservation rules for unrequested details.
4. Relevant jewelry terminology.
5. The approved tool policy.
6. An ambiguity policy that either proceeds conservatively or returns one structured question batch—never a serial interrogation.
7. A structured output contract.
8. Safety and privacy requirements.

Every job and asset stores `systemPromptVersion`. Prompt changes require an evaluation run covering generation, preservation edits, ambiguous requests, masks, branches, schema validity, and attempts to invoke unapproved tools.

## Target architecture

```mermaid
flowchart LR
    UI["Next.js studio"] --> Auth["Clerk"]
    UI --> Convex["Convex queries and mutations"]
    Auth --> Convex
    Convex --> Job["Durable generation job"]
    Job --> Action["Private Convex Node action"]
    Action --> Pi["Pi agent session"]
    Pi --> MM["OpenCode Go / MiniMax M3"]
    Pi --> OAI["OpenAI Image API"]
    OAI --> Action
    Action --> Files["Convex file storage"]
    Action --> Convex
    Convex -->|"realtime status and results"| UI
```

Workflow:

1. An authenticated mutation validates the request and creates an idempotent job.
2. The mutation schedules a private Node action.
3. The action creates the constrained Pi session and calls the approved image tool.
4. Results are stored in Convex file storage.
5. An internal mutation atomically updates the job, asset lineage, and active image.
6. The UI receives progress and results through reactive Convex queries.

Use durable workflow or work-pool controls for retries, concurrency, cancellation, and resumability. Do not use the Convex Agent component as another agent harness.

## Data model

All user-owned records carry a Clerk subject-derived owner ID. Public Convex functions derive identity from `ctx.auth`; the browser never supplies a trusted owner ID.

### `chats`

- owner, title, active asset
- optional source chat and source asset for branches
- created, updated, and archived timestamps

### `messages`

- owner, chat, role, and text
- optional generation job
- timestamp

Messages support the UX and audit trail but are not automatically replayed to models.

### `assets`

- owner and chat
- parent asset
- original and thumbnail storage IDs
- dimensions, MIME type, and file size
- operation, prompt, provider/model, and system-prompt version
- timestamp

The parent asset creates the version graph.

### `masks`

- owner and chat
- source asset and storage ID
- dimensions and selection metadata
- timestamp

### `generationJobs`

- owner, chat, operation, latest prompt
- optional source asset and mask
- queued, running, succeeded, failed, or cancelled status
- idempotency key, attempt count, and safe error
- provider/model/prompt versions
- latency and cost metadata when available

## Phased implementation plan

Do not combine dependency upgrades, the Pi migration, the Convex migration, mask editing, and the visual redesign into one change.

### Phase 1 — Engineering baseline

**Outcome:** the existing application is safe to change.

- Pin Node and pnpm versions.
- Inventory imports; remove unused and overlapping dependencies before upgrading.
- Upgrade compatible dependencies together and major versions separately.
- Move Next.js to a current security-patched release and align React packages.
- Keep `strict: true` in the root/default `tsconfig.json` and enforce it in CI.
- Add `noImplicitReturns`, `noFallthroughCasesInSwitch`, `noUncheckedIndexedAccess`, `useUnknownInCatchVariables`, and consistent casing.
- Enable `exactOptionalPropertyTypes` after cleaning up optional fields.
- Disable `allowJs` unless a documented file requires it.
- Fix current build/lint failures, unsafe casts, duplicated message writes, and dead routes.
- Add unit tests for stores, lineage transitions, validation, and operation envelopes.

**Gate:** clean install, strict typecheck, lint, tests, production build, and dependency audit all pass without ignored errors.

### Phase 2 — Lineage-first UX

**Outcome:** the defining interaction works before backend migration.

- Introduce active asset and parent-linked image state.
- Replace the current typed question-and-answer flow with bundled Plan Mode cards, selectable options, and custom answers.
- Compile Plan Mode answers into one editable design brief and one canonical generation prompt.
- Build three-candidate comparison and required selection.
- Make edits consume one prompt and one selected image.
- Add version navigation and branching.
- Put provider access behind a typed `JewelryGenerationService` interface.
- Add browser tests for selection, iteration, refresh, retry, and branch isolation.

**Gate:** Plan Mode can be completed in one submission, and an automated test proves generation/edit requests never contain planning history, prior prompts, or multiple source images.

### Phase 3 — Pi and OpenAI harness

**Outcome:** all image operations run through a constrained, evaluated agent adapter.

- Add and pin Pi.
- Configure OpenCode Go / MiniMax M3 through Pi only.
- Implement operation-scoped in-memory sessions and the versioned system prompt.
- Remove coding tools and register only typed image tools.
- Add the OpenAI generation/editing adapter.
- Add fake-model contract tests and prompt evaluations.

**Gate:** Pi handles generation and editing with minimal context, valid schemas, no unapproved tools, and acceptable evaluation scores.

### Phase 4 — Convex and Clerk

**Outcome:** accounts, history, files, and jobs are durable and realtime.

- Configure Clerk for Next.js and Convex authentication.
- Add the Convex schema, indexes, and owner checks.
- Store images and thumbnails in Convex file storage.
- Move generation into authenticated mutations, private Node actions, and internal result mutations.
- Add idempotency, retries, bounded concurrency, cancellation, and resumability.
- Migrate local chats only after cloud persistence succeeds.
- Remove generation logic from Next.js actions and API routes.

**Gate:** a user can reopen a chat on another device; duplicate requests do not duplicate paid jobs; cross-user access fails closed.

### Phase 5 — Mask editing

**Outcome:** users can make localized changes to an active design.

- Build the responsive mask editor.
- Validate dimensions, format, alpha channel, size, and ownership before a paid call.
- Store masks and connect results to their source asset.
- Test coordinate scaling, high-DPI canvases, touch input, undo, and retry.

**Gate:** a failed masked edit can be retried without repainting, and successful results have the correct source lineage.

### Phase 6 — Premium UX and production readiness

**Outcome:** the product is polished, measurable, accessible, and cost-controlled.

- Rebuild the landing hero around the composer and core workflow.
- Add restrained ambient motion and reduced-motion fallbacks.
- Refine comparison, progress, errors, empty states, export, and mobile behavior.
- Optimize image delivery, thumbnails, fonts, and route bundles.
- Add quotas, rate limits, concurrency limits, provider observability, and cost alerts.
- Add data export/deletion and enforce retention policy.
- Run accessibility, performance, failure-recovery, and invite-beta testing.

**Gate:** the core flow meets agreed activation, latency, reliability, accessibility, performance, and cost targets.

## Quality requirements across every phase

- No provider secrets in browser bundles.
- No arbitrary remote URL fetching from privileged functions.
- Authorization is checked at every public data boundary.
- Paid calls are idempotent and rate-limited.
- Provider failures create retryable states without corrupting lineage.
- Live-provider tests are manually triggered and cost-capped; normal CI uses fakes.
- Dependencies and model identifiers are pinned to tested releases and reviewed regularly.

## Success measures

Set numeric targets before implementation and track:

- prompt start and sign-in completion;
- Plan Mode completion, skip rate, and time spent;
- time to first three candidates;
- candidate selection rate;
- successful first-refinement rate;
- masked-edit completion;
- branch continuation;
- return to saved chats;
- p50/p95 job latency and failure rate;
- cost per selected and refined design;
- accessibility and performance regressions.

The north-star metric is the percentage of users who select a candidate and complete at least one successful refinement—not the raw number of generated images.

## Implementation references

- [Pi coding-agent SDK](https://github.com/earendil-works/pi/blob/main/packages/coding-agent/docs/sdk.md)
- [Pi AI providers and model runtime](https://github.com/earendil-works/pi/blob/main/packages/ai/README.md)
- [OpenCode MiniMax M3](https://opencode.ai/data/minimax/minimax-m3)
- [OpenAI image generation and editing](https://developers.openai.com/api/docs/guides/image-generation)
- [OpenAI GPT Image models](https://developers.openai.com/api/docs/models/gpt-image-2)
- [Convex actions](https://docs.convex.dev/functions/actions)
- [Convex workflows](https://docs.convex.dev/agents/workflows)
- [Convex file storage](https://docs.convex.dev/file-storage/overview)
- [Convex authentication with Clerk](https://docs.convex.dev/auth/clerk)
- [Clerk and Convex integration](https://clerk.com/docs/guides/development/integrations/databases/convex)
