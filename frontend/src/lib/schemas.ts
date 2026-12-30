import { z } from 'zod'

/** Zod schemas for backend `/review` and `/apply-fix` responses.
 *  Guarantees the frontend never blindly renders untrusted shapes. */

export const ScoreBreakdownSchema = z.object({
  bugs: z.number().min(0).max(10),
  security: z.number().min(0).max(10),
  performance: z.number().min(0).max(10),
  style: z.number().min(0).max(10),
  best_practices: z.number().min(0).max(10),
})

export const CodeIssueSchema = z.object({
  severity: z.enum(['High', 'Medium', 'Low']),
  category: z.string(),
  line: z.number().int().min(1),
  problem: z.string(),
  suggestion: z.string(),
})

export const ReviewResponseSchema = z.object({
  overall_score: z.number().min(0).max(10),
  language: z.string(),
  summary: z.string(),
  scores: ScoreBreakdownSchema,
  issues: z.array(CodeIssueSchema).default([]),
  engine: z.enum(['ai', 'static', 'mock']).optional(),
})

export const ApplyFixResponseSchema = z.object({
  fixed_code: z.string(),
  patch: z.string().nullable().optional(),
  commit_message: z.string().nullable().optional(),
})

export const AuditLogEntrySchema = z.object({
  id: z.string(),
  actor_subject: z.string(),
  actor_scheme: z.string(),
  action: z.string(),
  resource_type: z.string(),
  resource_id: z.string(),
  outcome: z.string(),
  detail: z.record(z.string(), z.unknown()).default({}),
  request_id: z.string().default(''),
  prompt_tokens: z.number().default(0),
  completion_tokens: z.number().default(0),
  cost_usd: z.number().default(0),
  created_at: z.string(),
})

export const AuditLogPageSchema = z.object({
  items: z.array(AuditLogEntrySchema),
  limit: z.number(),
  offset: z.number(),
})

export const CostSummarySchema = z.object({
  days: z.number(),
  total_usd: z.number(),
  top_actors: z.array(
    z.object({
      actor_subject: z.string(),
      total_usd: z.number(),
      calls: z.number(),
    })
  ),
})

export const HealthCheckSchema = z.object({
  status: z.string(),
  checks: z
    .object({
      database: z.object({
        status: z.string(),
        latency_ms: z.number().optional(),
        error: z.string().optional(),
      }),
      llm: z.object({ status: z.string() }),
    })
    .optional(),
  version: z.string().optional(),
})

export type ReviewResponse = z.infer<typeof ReviewResponseSchema>
export type CodeIssue = z.infer<typeof CodeIssueSchema>
export type ScoreBreakdown = z.infer<typeof ScoreBreakdownSchema>
export type ApplyFixResponse = z.infer<typeof ApplyFixResponseSchema>
export type AuditLogEntry = z.infer<typeof AuditLogEntrySchema>
export type AuditLogPage = z.infer<typeof AuditLogPageSchema>
export type CostSummary = z.infer<typeof CostSummarySchema>
export type HealthCheck = z.infer<typeof HealthCheckSchema>

export class ReviewValidationError extends Error {
  readonly issues: z.ZodIssue[]

  constructor(issues: z.ZodIssue[]) {
    super(`Invalid review response: ${issues.map((i) => i.message).join(', ')}`)
    this.issues = issues
    this.name = 'ReviewValidationError'
  }
}

export function parseReviewResponse(data: unknown): ReviewResponse {
  const parsed = ReviewResponseSchema.safeParse(data)
  if (!parsed.success) throw new ReviewValidationError(parsed.error.issues)
  return parsed.data
}

export function parseApplyFixResponse(data: unknown): ApplyFixResponse {
  const parsed = ApplyFixResponseSchema.safeParse(data)
  if (!parsed.success) throw new ReviewValidationError(parsed.error.issues)
  return parsed.data
}

export function parseAuditLogPage(data: unknown): AuditLogPage {
  const parsed = AuditLogPageSchema.safeParse(data)
  if (!parsed.success) throw new ReviewValidationError(parsed.error.issues)
  return parsed.data
}

export function parseCostSummary(data: unknown): CostSummary {
  const parsed = CostSummarySchema.safeParse(data)
  if (!parsed.success) throw new ReviewValidationError(parsed.error.issues)
  return parsed.data
}

export function parseHealthCheck(data: unknown): HealthCheck {
  const parsed = HealthCheckSchema.safeParse(data)
  if (!parsed.success) throw new ReviewValidationError(parsed.error.issues)
  return parsed.data
}
