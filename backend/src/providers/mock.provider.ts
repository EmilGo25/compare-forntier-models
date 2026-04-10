import { ModelProvider, ModelProviderResponse } from './model-provider.interface';

const RESPONSE_STYLES: Record<string, (prompt: string) => string> = {
  'mock-llama': (prompt) =>
    `Yo, let me tackle this one.\n\n` +
    `So basically, when it comes to "${prompt.slice(0, 50)}..." — ` +
    `the short answer is that it depends on your specific situation, but here's the gist:\n\n` +
    `The main thing to understand is the core principle at play here. ` +
    `Once you get that, everything else falls into place. ` +
    `Think of it like building blocks — each piece supports the next.\n\n` +
    `What I'd do in your shoes:\n` +
    `1. Start with the basics and make sure those are solid\n` +
    `2. Test your assumptions early\n` +
    `3. Iterate based on what you learn\n\n` +
    `Hope that helps! Feel free to ask follow-ups.`,

  'mock-gemma4': (prompt) =>
    `Let me think through "${prompt.slice(0, 55)}..." carefully.\n\n` +
    `This is a nuanced topic. Here's how I'd approach it:\n\n` +
    `**Core idea:** The fundamental concept here revolves around understanding ` +
    `the relationship between the different components involved. Getting this right ` +
    `is the foundation for everything that follows.\n\n` +
    `**Practical steps:**\n` +
    `- Start by identifying the constraints and requirements\n` +
    `- Map out the dependencies between each part\n` +
    `- Validate your approach against edge cases\n` +
    `- Iterate and refine based on feedback\n\n` +
    `**Something worth noting:** A common mistake is to overcomplicate this. ` +
    `The simplest solution that handles all the requirements is usually the best one. ` +
    `Focus on clarity and correctness first, then optimize if needed.\n\n` +
    `Let me know if you want me to go deeper on any of these points.`,
};

export class MockProvider implements ModelProvider {
  readonly providerName = 'mock';

  async generateResponse(
    prompt: string,
    modelName: string,
  ): Promise<ModelProviderResponse> {
    // Simulate failure 5% of the time
    if (Math.random() < 0.05) {
      throw new Error(`Mock provider simulated failure for ${modelName}`);
    }

    // Simulate latency 500-3000ms
    const latency = 500 + Math.random() * 2500;
    await new Promise((resolve) => setTimeout(resolve, latency));

    const styleFn = RESPONSE_STYLES[modelName] || RESPONSE_STYLES['mock-llama'];
    const content = styleFn(prompt);

    const promptTokens = Math.floor(prompt.length / 4);
    const completionTokens = Math.floor(content.length / 4);

    return {
      content,
      tokenUsage: {
        promptTokens,
        completionTokens,
        totalTokens: promptTokens + completionTokens,
      },
      finishReason: 'stop',
    };
  }

  isAvailable(): boolean {
    return true;
  }
}
