import { getModelPricing } from "../config";
import { ModelUsage } from "../types/analytics";

export function calculateModelUsageCost(modelUsage: ModelUsage): number {
  const pricing = getModelPricing(modelUsage.model);

  return (
    (modelUsage.inputTokens * pricing.input +
      modelUsage.outputTokens * pricing.output +
      modelUsage.cacheCreationTokens * pricing.cacheCreation +
      modelUsage.cacheReadTokens * pricing.cacheRead) /
    1_000_000
  );
}
