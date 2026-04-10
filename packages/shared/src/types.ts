export type PromptCategory =
  | 'coding'
  | 'informative_questions'
  | 'reasoning'
  | 'image_analysis'
  | 'other';

export interface PromptInput {
  content: string;
  category?: PromptCategory;
  tags?: string[];
  sessionId?: string;
}

export interface BlindResponse {
  label: string;
  content: string;
  latencyMs: number;
  tokenCount?: number;
}

export interface EvaluationInput {
  blindPresentationId: string;
  bestResponseLabel: string;
  scores?: { responseLabel: string; score: number }[];
}

export type ModelRunStatus = 'pending' | 'running' | 'completed' | 'failed';

export interface AdminStats {
  modelId: string;
  modelName: string;
  avgScore: number;
  winRate: number;
  totalRuns: number;
  avgLatencyMs: number;
  failureRate: number;
}

export interface CategoryStats {
  category: PromptCategory;
  modelId: string;
  modelName: string;
  avgScore: number;
  winRate: number;
  count: number;
}
