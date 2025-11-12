import { z } from "zod";

export const StepStatus = z.enum([
  "pending",
  "in_progress",
  "completed",
  "failed",
]);

export const PlanStepSchema = z.object({
  id: z.string(),
  title: z.string(),
  description: z.string(),
  status: StepStatus,
});

export const PlanSchema = z.object({
  query: z.string(),
  steps: z.array(PlanStepSchema),
  finalAnswer: z.string().optional(),
});

export const PlanDecisionSchema = z.object({
  decision: z.enum(['finalize', 'continue', 'revise']),
  newSteps: z.array(PlanStepSchema).optional(),
});

export const StepOutcomeSchema = z.object({
  status: z.enum(['success', 'failed', 'timeout']),
  summary: z.string(),
  toolCalls: z.array(z.object({
    name: z.string(),
    args: z.unknown(),
    result: z.unknown(),
  })),
});

export type StepStatus = z.infer<typeof StepStatus>;
export type PlanDecision = z.infer<typeof PlanDecisionSchema>;
export type StepOutcome = z.infer<typeof StepOutcomeSchema>;

export type PlanStep = z.infer<typeof PlanStepSchema> & {
  result?: StepOutcome;
};

export type Plan = {
  query: string;
  steps: PlanStep[];
  finalAnswer?: string;
};
