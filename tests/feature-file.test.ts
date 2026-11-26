import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { readFeatureFile } from '../src/engine/feature-file.ts';

function repoWith(text?: string): string {
  const repo = mkdtempSync(join(tmpdir(), 'antatlas-features-'));
  if (text !== undefined) {
    mkdirSync(join(repo, '.antatlas'));
    writeFileSync(join(repo, '.antatlas/features.json'), text);
  }
  return repo;
}

describe('the feature file', () => {
  it('gives no features when the repo has no file', () => {
    expect(readFeatureFile(repoWith())).toEqual([]);
  });

  it('reads the named features', () => {
    const features = [{ name: 'auth', file: 'controllers/user.js', function: 'UserController.login' }];
    expect(readFeatureFile(repoWith(JSON.stringify({ features })))).toEqual(features);
  });

  it('tells the file and the problem when the JSON is not valid', () => {
    expect(() => readFeatureFile(repoWith('{ features: '))).toThrow(/\.antatlas\/features\.json is not valid JSON/);
  });

  it('tells the file and the field when the shape is not correct', () => {
    const text = JSON.stringify({ features: [{ name: '', file: 'a.js' }] });
    expect(() => readFeatureFile(repoWith(text))).toThrow(/\.antatlas\/features\.json is not correct[\s\S]*name/);
  });
});
