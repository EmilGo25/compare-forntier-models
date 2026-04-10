import { ModelProvider, ModelProviderResponse } from './model-provider.interface';

// TODO: Implement real Anthropic API calls
export class AnthropicProvider implements ModelProvider {
  readonly providerName = 'anthropic';

  async generateResponse(
    prompt: string,
    modelName: string,
  ): Promise<ModelProviderResponse> {
    if (!this.isAvailable()) {
      throw new Error(
        'Anthropic API key not configured. Set ANTHROPIC_API_KEY env var.',
      );
    }
    // TODO: Implement real API call using @anthropic-ai/sdk
    throw new Error('Anthropic provider not yet implemented');
  }

  isAvailable(): boolean {
    return !!process.env.ANTHROPIC_API_KEY;
  }
}
