const API_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001';

async function request<T>(path: string, options?: RequestInit): Promise<T> {
  const res = await fetch(`${API_URL}${path}`, {
    headers: { 'Content-Type': 'application/json', ...options?.headers },
    ...options,
  });
  if (!res.ok) {
    const error = await res.json().catch(() => ({ message: res.statusText }));
    throw new Error(error.message || `Request failed: ${res.status}`);
  }
  return res.json();
}

export async function submitPrompt(content: string, category?: string, tags?: string[]) {
  return request<{
    id: string;
    sessionId: string;
    content: string;
    category: string;
  }>('/api/prompts', {
    method: 'POST',
    body: JSON.stringify({ content, category, tags }),
  });
}

export async function getPromptStatus(promptId: string) {
  return request<{
    promptId: string;
    total: number;
    completed: number;
    ready: boolean;
    blindPresentationId: string | null;
  }>(`/api/prompts/${promptId}/status`);
}

export async function getBlindResponses(promptId: string) {
  return request<{
    blindPresentationId: string;
    responses: {
      label: string;
      content: string;
      latencyMs: number;
      tokenCount?: number;
    }[];
  }>(`/api/responses/blind/${promptId}`);
}

export async function submitEvaluation(data: {
  blindPresentationId: string;
  bestResponseLabel: string;
  scores?: { responseLabel: string; score: number }[];
}) {
  return request<{ id: string }>('/api/evaluations', {
    method: 'POST',
    body: JSON.stringify(data),
  });
}

// ── Smart Router ────────────────────────────────────────────────────────

export async function routePrompt(content: string, category?: string) {
  return request<{
    routing: {
      category: string;
      tags: string[];
      selectedModelId: string;
      selectedModelName: string;
      reason: string;
      confidence: number;
      routingTable: {
        category: string;
        modelId: string;
        modelName: string;
        winRate: number;
        avgScore: number;
        sampleSize: number;
      }[];
    };
    response: {
      content: string;
      latencyMs: number;
      tokenUsage?: {
        promptTokens: number;
        completionTokens: number;
        totalTokens: number;
      };
    };
    promptId: string;
  }>('/api/router/complete', {
    method: 'POST',
    body: JSON.stringify({ content, category }),
  });
}

export async function getRoutingTable() {
  return request<
    {
      category: string;
      modelId: string;
      modelName: string;
      winRate: number;
      avgScore: number;
      sampleSize: number;
    }[]
  >('/api/router/routing-table');
}

// ── Admin ───────────────────────────────────────────────────────────────

export async function getAdminStats(
  adminKey: string,
  filters?: { category?: string; dateFrom?: string; dateTo?: string },
) {
  const params = new URLSearchParams();
  if (filters?.category) params.set('category', filters.category);
  if (filters?.dateFrom) params.set('dateFrom', filters.dateFrom);
  if (filters?.dateTo) params.set('dateTo', filters.dateTo);
  const qs = params.toString();
  return request<
    {
      modelId: string;
      modelName: string;
      provider: string;
      avgScore: number;
      winRate: number;
      totalRuns: number;
      avgLatencyMs: number;
      failureRate: number;
    }[]
  >(`/api/admin/stats${qs ? `?${qs}` : ''}`, {
    headers: { 'x-admin-key': adminKey },
  });
}

export async function getAdminCategoryStats(adminKey: string, category?: string) {
  const qs = category ? `?category=${category}` : '';
  return request<
    {
      category: string;
      modelId: string;
      modelName: string;
      avgScore: number;
      winRate: number;
      count: number;
    }[]
  >(`/api/admin/stats/category${qs}`, {
    headers: { 'x-admin-key': adminKey },
  });
}

export async function getAdminRecentActivity(adminKey: string) {
  return request<any[]>('/api/admin/stats/recent', {
    headers: { 'x-admin-key': adminKey },
  });
}
