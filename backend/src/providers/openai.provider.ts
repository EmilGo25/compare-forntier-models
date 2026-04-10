import { ModelProvider, ModelProviderResponse } from './model-provider.interface';

// TODO: Implement real OpenAI API calls
export class OpenAIProvider implements ModelProvider {
  readonly providerName = 'openai';

  async generateResponse(
    prompt: string,
    modelName: string,
  ): Promise<ModelProviderResponse> {
    if (!this.isAvailable()) {
      throw new Error('OpenAI API key not configured. Set OPENAI_API_KEY env var.');
    }
    // TODO: Implement real API call using openai SDK
    throw new Error('OpenAI provider not yet implemented');
  }

  isAvailable(): boolean {
    return !!process.env.OPENAI_API_KEY;
  }
}
