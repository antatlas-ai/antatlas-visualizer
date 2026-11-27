// The check of a description against the rules of ASD-STE100 that code can find. The prompt tells
// all of the rules to the model. Code can count the words of a sentence, but it cannot find a
// phrasal verb.

/** The most words in a sentence of descriptive writing (ASD-STE100). */
export const MAX_SENTENCE_WORDS = 25;

/** The sentences of the text that have more than `MAX_SENTENCE_WORDS` words. */
export function findLongSentences(text: string): string[] {
  return text
    .trim()
    .split(/(?<=[.!?])\s+/)
    .filter((sentence) => countWords(sentence) > MAX_SENTENCE_WORDS);
}

const countWords = (sentence: string): number => sentence.split(/\s+/).filter(Boolean).length;
