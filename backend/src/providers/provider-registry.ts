import { Injectable } from '@nestjs/common';
import { ModelProvider } from './model-provider.interface';
import { MockProvider } from './mock.provider';
import { OllamaProvider } from './ollama.provider';

@Injectable()
export class ProviderRegistry {
  private providers: Map<string, ModelProvider> = new Map();

  constructor() {
    const adapters: ModelProvider[] = [
      new OllamaProvider(),
      new MockProvider(),
    ];
    for (const adapter of adapters) {
      this.providers.set(adapter.providerName, adapter);
    }
  }

  getProvider(name: string): ModelProvider | undefined {
    return this.providers.get(name);
  }

  getAllProviders(): ModelProvider[] {
    return Array.from(this.providers.values());
  }

  getAvailableProviders(): ModelProvider[] {
    return this.getAllProviders().filter((p) => p.isAvailable());
  }
}
