import assert from 'node:assert';
import * as fs from 'node:fs';
import * as os from 'node:os';
import * as path from 'node:path';
import { describe, it } from 'node:test';
import { validateSchema } from 'graphql';
import { CodeGenerator } from '../../src/codegen/CodeGenerator';

async function buildStitchedSchema(files: Record<string, string>) {
  const root = await fs.promises.mkdtemp(
    path.join(os.tmpdir(), 'graphqlade-stitching-'),
  );

  try {
    const schema = path.join(root, 'schema');
    await fs.promises.mkdir(schema);

    for (const [name, document] of Object.entries(files)) {
      await fs.promises.writeFile(path.join(schema, name), document);
    }

    const generator = new CodeGenerator({ root });

    await generator.writeStitchingDirectiveDefinition({
      server: true,
      stitching: true,
    });

    return await generator.buildSchema();
  } finally {
    await fs.promises.rm(root, { recursive: true, force: true });
  }
}

describe('Stitching code generation', () => {
  it('should generate a valid _stitching.gql for a schema without a Query type', async () => {
    const built = await buildStitchedSchema({
      'mutation.gql': 'type Mutation {\n  doSomething: Boolean\n}\n',
    });

    assert.deepStrictEqual(validateSchema(built), []);
  });

  it('should define the custom query root type named by a schema definition', async () => {
    const built = await buildStitchedSchema({
      'schema.gql': 'schema {\n  query: RootQuery\n  mutation: Mutation\n}\n',
      'mutation.gql': 'type Mutation {\n  doSomething: Boolean\n}\n',
    });

    assert.deepStrictEqual(validateSchema(built), []);
    assert.ok(built.getQueryType()?.name === 'RootQuery');
    assert.ok(built.getQueryType()?.getFields()._sdl);
  });

  it('should ignore a `type Query` that only appears in a comment or string', async () => {
    const built = await buildStitchedSchema({
      'mutation.gql':
        '# type Query is intentionally not defined here\n' +
        'type Mutation {\n  doSomething(note: String = "type Query {}"): Boolean\n}\n',
    });

    assert.deepStrictEqual(validateSchema(built), []);
  });
});
