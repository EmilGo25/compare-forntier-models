import { PromptCategory } from './types';

export const PROMPT_CATEGORIES: PromptCategory[] = [
  'coding',
  'informative_questions',
  'reasoning',
  'image_analysis',
  'other',
];

export const SCORE_MIN = 1;
export const SCORE_MAX = 10;

export const ANONYMOUS_LABELS = ['Response A', 'Response B'];

export const COMPARISON_PAIR_SIZE = 2;

export const API_ROUTES = {
  PROMPTS: '/api/prompts',
  PROMPT_BY_ID: '/api/prompts/:id',
  PROMPTS_BY_SESSION: '/api/prompts/session/:sessionId',
  MODELS: '/api/models',
  MODELS_ACTIVE: '/api/models/active',
  BLIND_RESPONSES: '/api/responses/blind/:promptId',
  PROMPT_STATUS: '/api/prompts/:id/status',
  EVALUATIONS: '/api/evaluations',
  ADMIN_STATS: '/api/admin/stats',
  ADMIN_CATEGORY_STATS: '/api/admin/stats/category',
  ADMIN_RECENT: '/api/admin/stats/recent',
  ADMIN_COMPARISON: '/api/admin/stats/comparison',
} as const;
