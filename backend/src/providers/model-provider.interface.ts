export interface ModelProviderResponse {
  content: string;
  tokenUsage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
  finishReason?: string;
}

export interface StreamChunk {
  token: string;
  done: boolean;
  tokenUsage?: {
    promptTokens: number;
    completionTokens: number;
    totalTokens: number;
  };
}

export interface GenerateOptions {
  imageBase64?: string;
}

export interface ModelProvider {
  readonly providerName: string;
  generateResponse(prompt: string, modelName: string, options?: GenerateOptions): Promise<ModelProviderResponse>;
  generateStream?(prompt: string, modelName: string, options?: GenerateOptions): AsyncGenerator<StreamChunk>;
  isAvailable(): boolean;
}
