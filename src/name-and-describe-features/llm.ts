import type { z } from 'zod';

/** One request to a language model. The answer is JSON in the shape of `schema`. */
export interface LlmRequest<T> {
  system: string;
  prompt: string;
  schema: z.ZodType<T>;
}

/** A language model. The namer uses this interface only, so a test can give a fake model. */
export interface Llm {
  /** A name of the model for the messages to the user, for example `claude-opus-5-5`. */
  readonly modelName: string;
  /** The answer, validated with the schema of the request. */
  ask<T>(request: LlmRequest<T>): Promise<T>;
}
