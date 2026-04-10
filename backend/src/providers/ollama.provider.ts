import {
  ModelProvider,
  ModelProviderResponse,
  StreamChunk,
  GenerateOptions,
} from './model-provider.interface';

const OLLAMA_BASE_URL = process.env.OLLAMA_URL || 'http://localhost:11434';

// Map our model names to Ollama model tags
const MODEL_TAG_MAP: Record<string, string> = {
  llama: 'llama3.1:8b-instruct-q4_0',
  gemma4: 'gemma4:latest',
  'qwen-coder': 'qwen2.5-coder:7b-instruct',
};

export class OllamaProvider implements ModelProvider {
  readonly providerName = 'ollama';

  async generateResponse(
    prompt: string,
    modelName: string,
    options?: GenerateOptions,
  ): Promise<ModelProviderResponse> {
    const ollamaModel = MODEL_TAG_MAP[modelName] || modelName;

    const body: Record<string, any> = {
      model: ollamaModel,
      prompt,
      stream: false,
    };
    if (options?.imageBase64) {
      body.images = [options.imageBase64];
    }

    const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Ollama API error (${response.status}): ${errorText}`);
    }

    const data = await response.json();

    return {
      content: data.response,
      tokenUsage: {
        promptTokens: data.prompt_eval_count ?? 0,
        completionTokens: data.eval_count ?? 0,
        totalTokens: (data.prompt_eval_count ?? 0) + (data.eval_count ?? 0),
      },
      finishReason: data.done_reason ?? 'stop',
    };
  }

  async *generateStream(
    prompt: string,
    modelName: string,
    options?: GenerateOptions,
  ): AsyncGenerator<StreamChunk> {
    const ollamaModel = MODEL_TAG_MAP[modelName] || modelName;

    const body: Record<string, any> = {
      model: ollamaModel,
      prompt,
      stream: true,
    };
    if (options?.imageBase64) {
      body.images = [options.imageBase64];
    }

    const response = await fetch(`${OLLAMA_BASE_URL}/api/generate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!response.ok) {
      const errorText = await response.text();
      throw new Error(`Ollama API error (${response.status}): ${errorText}`);
    }

    const reader = response.body?.getReader();
    if (!reader) throw new Error('No response body from Ollama');

    const decoder = new TextDecoder();
    let buffer = '';

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;

      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split('\n');
      buffer = lines.pop() || '';

      for (const line of lines) {
        if (!line.trim()) continue;
        const chunk = JSON.parse(line);

        if (chunk.done) {
          yield {
            token: chunk.response || '',
            done: true,
            tokenUsage: {
              promptTokens: chunk.prompt_eval_count ?? 0,
              completionTokens: chunk.eval_count ?? 0,
              totalTokens:
                (chunk.prompt_eval_count ?? 0) + (chunk.eval_count ?? 0),
            },
          };
        } else {
          yield {
            token: chunk.response || '',
            done: false,
          };
        }
      }
    }

    if (buffer.trim()) {
      const chunk = JSON.parse(buffer);
      yield {
        token: chunk.response || '',
        done: chunk.done ?? true,
        tokenUsage: chunk.done
          ? {
              promptTokens: chunk.prompt_eval_count ?? 0,
              completionTokens: chunk.eval_count ?? 0,
              totalTokens:
                (chunk.prompt_eval_count ?? 0) + (chunk.eval_count ?? 0),
            }
          : undefined,
      };
    }
  }

  isAvailable(): boolean {
    return true;
  }
}
