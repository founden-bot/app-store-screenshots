export declare class Parser {
  constructor(model: Record<string, Record<string, number>>);
  parse(sentence: string): string[];
}
