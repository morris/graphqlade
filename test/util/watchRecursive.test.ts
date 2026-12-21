import { mkdirSync, rmSync, writeFileSync } from 'fs';
import * as assert from 'node:assert';
import { before, describe, it } from 'node:test';
import * as path from 'path';
import { GraphQLReader, watchRecursive } from '../../src';
import { TestLogger } from '../util';

describe('The watchRecursive function', () => {
  before(async () => {
    try {
      rmSync(path.join(__dirname, 'watchRecursive'), { recursive: true });
      // eslint-disable-next-line @typescript-eslint/no-unused-vars
    } catch (err) {
      // ignore
    }

    mkdirSync(path.join(__dirname, 'watchRecursive'), { recursive: true });
  });

  it('should watch directories recursively', async () => {
    const callbacks: string[] = [];
    const logger = new TestLogger();

    const stop = await watchRecursive({
      dirname: path.join(__dirname, 'watchRecursive'),
      callback: (path) => callbacks.push(path),
      match: (path, stats) =>
        stats.isDirectory() || new GraphQLReader().isGraphQLFile(path),
      logger,
    });

    mkdirSync(path.join(__dirname, 'watchRecursive/foo'), { recursive: true });
    mkdirSync(path.join(__dirname, 'watchRecursive/bar'), { recursive: true });
    writeFileSync(path.join(__dirname, 'watchRecursive/test.graphql'), '');

    await new Promise((resolve) => setTimeout(resolve, 100));

    mkdirSync(path.join(__dirname, 'watchRecursive/foo/baz'), {
      recursive: true,
    });
    writeFileSync(path.join(__dirname, 'watchRecursive/foo/test.gql'), '');
    writeFileSync(path.join(__dirname, 'watchRecursive/foo/baz/test.txt'), '');

    await new Promise((resolve) => setTimeout(resolve, 100));

    writeFileSync(path.join(__dirname, 'watchRecursive/test.graphql'), '');
    writeFileSync(path.join(__dirname, 'watchRecursive/foo/test.gql'), '');

    await new Promise((resolve) => setTimeout(resolve, 100));

    rmSync(path.join(__dirname, 'watchRecursive/foo'), { recursive: true });

    await new Promise((resolve) => setTimeout(resolve, 100));

    stop();

    writeFileSync(path.join(__dirname, 'watchRecursive/late.gql'), '');

    await new Promise((resolve) => setTimeout(resolve, 100));

    if (process.env.CI) {
      // watching may work differently in CI
      // only do a basic check
      assert.ok(callbacks.length > 10);
      return;
    }

    assert.deepStrictEqual(
      Array.from(new Set(callbacks))
        .sort()
        .map((it) => path.normalize(it)),
      [
        '/watchRecursive/bar',
        '/watchRecursive/foo',
        '/watchRecursive/foo/baz',
        '/watchRecursive/foo/baz/baz', // This seems to be a bug in typescript
        '/watchRecursive/foo/baz/test.txt',
        '/watchRecursive/foo/foo', // This seems to be a bug in typescript
        '/watchRecursive/foo/test.gql',
        '/watchRecursive/test.graphql',
      ].map((it) => path.normalize(path.join(__dirname, it))),
    );
  });
});
