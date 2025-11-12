import { ChromaService } from '../services/chromaClient';
import { AgentTools, ToolResult } from './tools';
import { 
  Plan, 
  PlanStep, 
  StepOutcome, 
  PlanDecision, 
  PlanDecisionSchema, 
  PlanSchema, 
} from './planSchemas';
import { OpenAI } from 'openai';
import { zodResponseFormat } from 'openai/helpers/zod';

export interface AgentResult {
  plan: Plan;
  finalAnswer: string;
  executionLog: string[];
}

export type ProgressCallback = (plan: Plan) => void;

export class Agent {
  private tools: AgentTools;
  private executionLog: string[] = [];
  private openai: OpenAI;
  private progressCallback?: ProgressCallback;

  constructor(chromaService: ChromaService, progressCallback?: ProgressCallback) {
    this.tools = new AgentTools(chromaService);
    this.progressCallback = progressCallback;

    this.openai = new OpenAI({
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  async execute(query: string): Promise<AgentResult> {
    this.executionLog = [];
    this.log(`Starting agent execution for query: "${query}"`);

    let plan = await this.generatePlan(query, 3);
    const outcomes: StepOutcome[] = [];
    const allSteps = [...plan.steps];

    this.notifyProgress(plan);

    for (const step of plan.steps) {
      step.status = 'in_progress';
    }

    while (plan.steps.length > 0) {
      const step = plan.steps[0];
      step.status = 'in_progress';
      
      this.log(`\nExecuting step ${step.id}: ${step.title}`);
      this.notifyProgress({ ...plan, steps: allSteps });
      
      const outcome = await this.runStep({
        step,
        userQuery: query,
      });

      plan.steps.shift();
      outcomes.push(outcome);

      step.status = outcome.status === 'success' ? 'completed' : 'failed';
      step.result = outcome;
      
      this.log(`Step ${step.id} completed: ${outcome.status}`);
      
      this.notifyProgress({ ...plan, steps: allSteps });

      if (outcome.status === 'failed' || outcome.status === 'timeout') {
        this.log(`⚠️  Step ${step.id} ${outcome.status}`);
        break;
      }

      const decision = await this.evaluate({
        userQuery: query,
        lastOutcome: outcome,
        remainingSteps: plan.steps,
      });

      this.log(`Evaluation decision: ${decision.decision}`);

      if (decision.decision === 'finalize') {
        this.log('✓ Agent decided to finalize answer');
        break;
      }

      if (decision.decision === 'revise' && decision.newSteps) {
        this.log(`🔄 Revising plan with ${decision.newSteps.length} new steps`);
        plan.steps = decision.newSteps;
      }
    }

    const finalAnswer = this.finalizeAnswer(query, outcomes);
    const finalPlan = { ...plan, steps: allSteps, finalAnswer };

    return {
      plan: finalPlan,
      finalAnswer,
      executionLog: this.executionLog,
    };
  }

  async generatePlan(prompt: string, maxSteps: number = 3): Promise<Plan> {
    const toolDefs = AgentTools.getToolDefinitions();
    
    const toolDescriptions = toolDefs
      .map(t => `  - ${t.function.name}: ${t.function.description}`)
      .join('\n');
  
    const completion = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages: [
        {
          role: "system",
          content: `You are a senior software engineer planning how to answer a question about a codebase.
          Break the task into ${maxSteps} or fewer high-level steps that an AI agent will execute.
          
          The agent has access to these tools (it will choose which to use):
          ${toolDescriptions}
  
          Each step should:
          1. Have a clear, actionable title (what to do)
          2. Include a description explaining the goal
          3. Be independently verifiable
          
          Set all steps to "pending" status. Return only JSON matching the schema.`,
        },
        {
          role: "user",
          content: `Generate a plan to answer this query: "${prompt}"`,
        },
      ],
      response_format: zodResponseFormat(PlanSchema, "plan"),
    });
  
    const content = completion.choices[0].message.content;
    if (!content) {
      throw new Error("No content in OpenAI response");
    }
    
    return JSON.parse(content) as Plan;
  }

  async evaluate(opts: {
    userQuery: string;
    lastOutcome: StepOutcome;
    remainingSteps: PlanStep[];
  }): Promise<PlanDecision> {
    const { userQuery, lastOutcome, remainingSteps } = opts;
  
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      {
        role: "system",
        content: "You are the planner for a coding agent. Return ONLY JSON matching the schema",
      },
      {
        role: "developer",
        content:
          `Overall task: ${userQuery}\n` +
          `Remaining steps: ${JSON.stringify(remainingSteps, null, 2)}\n` +
          `Last outcome: ${JSON.stringify(lastOutcome, null, 2)}\n` +
          "Rules:\n" +
          " - If we already have enough info for a useful answer, choose 'finalize'.\n" +
          " - If we still need the next step(s) as-is, choose 'continue'.\n" +
          " - If a different order or new steps would help, choose 'revise' and output new_steps.",
      },
    ];
  
    const resp = await this.openai.chat.completions.create({
      model: "gpt-4o-mini",
      messages,
      response_format: zodResponseFormat(PlanDecisionSchema, "plan_decision"),
    });
  
    const content = resp.choices[0].message.content;
    if (!content) {
      throw new Error("No content in OpenAI response");
    }
  
    return JSON.parse(content) as PlanDecision;
  }

  async runStep(opts: {
    step: PlanStep;
    userQuery: string;
    maxSteps?: number;
  }): Promise<StepOutcome> {
    const { step, userQuery, maxSteps = 10 } = opts;
  
    const messages: OpenAI.Chat.Completions.ChatCompletionMessageParam[] = [
      {
        role: "system",
        content:
          "You are executing ONE plan step. Use a tool when needed. " +
          "When you have enough information to summarize the result, stop calling tools.",
      },
      {
        role: "developer",
        content:
          `Step (${step.id}): ${step.title}\n` +
          `Goal: ${step.description}\n` +
          "Rules:\n" +
          " - Prefer concise outputs.\n" +
          " - If you cannot proceed due to missing context, stop calling tools.",
      },
      {
        role: "user",
        content: `User question: ${userQuery}\n` + `You are solving step ${step.id}.`,
      },
    ];
  
    const openaiTools = AgentTools.getToolDefinitions();
    const toolCalls: any[] = [];
  
    let stepIndex = 0;
    while (stepIndex < maxSteps) {
      const resp = await this.openai.chat.completions.create({
        model: "gpt-4o-mini",
        messages,
        tools: openaiTools,
        parallel_tool_calls: false,
      });
  
      stepIndex += 1;
  
      const assistant = resp.choices[0].message;
      const call = assistant.tool_calls?.[0];
  
      if (!call) {
        return {
          status: 'success',
          summary: assistant.content || 'Step completed',
          toolCalls,
        };
      }
  
      const toolName = call.function.name;
      const args = JSON.parse(call.function.arguments);
      const result = await this.tools.executeTool(toolName, args);
  
      toolCalls.push({ name: toolName, args, result });
  
      messages.push({
        role: "assistant",
        tool_calls: [call],
        content: null,
      });
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: JSON.stringify(result),
      });
    }
  
    return {
      status: 'timeout',
      summary: `Step timed out after ${maxSteps} steps`,
      toolCalls,
    };
  }

  private finalizeAnswer(query: string, outcomes: StepOutcome[]): string {
    const parts: string[] = [];
    parts.push(`# Query: ${query}\n`);

    for (let i = 0; i < outcomes.length; i++) {
      const outcome = outcomes[i];
      parts.push(`\n## Step ${i + 1}: ${outcome.summary}\n`);

      if (outcome.toolCalls.length > 0) {
        parts.push('**Tool Calls Made:**');
        
        for (const call of outcome.toolCalls) {
          parts.push(`\n### 🔧 ${call.name}`);
          
          const result = call.result as ToolResult;
          
          if (call.name === 'semantic_search' && result?.success && result.data?.results) {
            const results = result.data.results.slice(0, 3);
            const metadata = result.data.searchMetadata;

            if (metadata) {
              parts.push(`**Search:** ${metadata.resultsReturned} results in ${metadata.searchTime}ms using ${metadata.embeddingModel}`);
            }

            results.forEach((r: any) => {
              const scoreBar = '█'.repeat(Math.floor(r.scores.percentage / 10)) + '░'.repeat(10 - Math.floor(r.scores.percentage / 10));
              parts.push(`\n#### Result ${r.rank}: ${r.file}${r.symbol ? ` (${r.symbol})` : ''}`);
              parts.push(`**Relevance:** ${scoreBar} ${r.scores.percentage}%`);
              parts.push(`**Lines:** ${r.lines[0]}-${r.lines[1]}`);
              parts.push('```typescript');
              parts.push(r.content.slice(0, 250));
              if (r.content.length > 250) parts.push('...');
              parts.push('```');
            });
          } else if (call.name === 'symbol_search' && result?.success && Array.isArray(result.data)) {
            const results = result.data.slice(0, 2);
            results.forEach((r: any, idx: number) => {
              parts.push(`\n#### Result ${idx + 1}: ${r.file}`);
            parts.push(`Lines ${r.lines[0]}-${r.lines[1]}`);
              parts.push('```typescript');
              parts.push(r.content.slice(0, 200));
              if (r.content.length > 200) parts.push('...');
              parts.push('```');
            });
          } else if (call.name === 'get_full_file' && result?.success) {
            const data = result.data;
            parts.push(`**File:** ${data.filePath}`);
            parts.push(`**Chunks:** ${data.chunkCount}`);
            parts.push('```typescript');
            parts.push(data.content.slice(0, 300));
              parts.push('... (truncated)');
            parts.push('```');
          }
        }
      }
    }

    parts.push('\n---\n');
    parts.push('✨ Generated by AI-powered code search agent');

    return parts.join('\n');
  }

  private notifyProgress(plan: Plan): void {
    if (this.progressCallback) {
      this.progressCallback(plan);
    }
  }

  private log(message: string): void {
    this.executionLog.push(message);
    console.log(message);
  }
}

