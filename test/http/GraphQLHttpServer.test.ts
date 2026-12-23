import assert from 'node:assert';
import { before, describe, it } from 'node:test';
import { MyContext } from '../../examples/server/src/MyContext';
import { GraphQLServer } from '../../src';
import { bootstrapExample, formatForAssertion } from '../util';

describe('The GraphQLHttpServer', () => {
  let gqlServer: GraphQLServer<MyContext>;

  before(async () => {
    gqlServer = await bootstrapExample({
      allowIntrospection(context) {
        return typeof context.authorization === 'string';
      },
      parserOptions: {
        maxAliases: 3,
        maxDirectives: 3,
      },
    });
  });

  it('should be able to handle POST GraphQL requests', async () => {
    const response = await gqlServer.http.execute({
      method: 'POST',
      headers: {},
      body: {
        query: '{ praise }',
      },
    });

    delete response.context;

    assert.deepStrictEqual(formatForAssertion(response), {
      status: 200,
      headers: {},
      body: {
        data: {
          praise: 'the sun!',
        },
      },
    });
  });

  it('should be able to handle GET GraphQL requests', async () => {
    const response = await gqlServer.http.execute({
      method: 'GET',
      headers: {},
      query: {
        query: `{ praise }`,
      },
    });

    // test query caching
    await gqlServer.http.execute({
      method: 'GET',
      headers: {},
      query: {
        query: `{ praise }`,
      },
    });

    delete response.context;

    assert.deepStrictEqual(formatForAssertion(response), {
      status: 200,
      headers: {},
      body: {
        data: {
          praise: 'the sun!',
        },
      },
    });
  });

  it('should reject unsupported methods', async () => {
    const response = await gqlServer.http.execute({
      method: 'PUT',
      headers: {},
      body: {
        query: `{ praise }`,
        operationName: 'String',
      },
    });

    assert.deepStrictEqual(formatForAssertion(response), {
      status: 405,
      headers: {},
      body: {
        errors: [{ message: 'Unsupported method: PUT' }],
      },
    });
  });

  it('should reject mutations via GET', async () => {
    const response = await gqlServer.http.execute({
      method: 'GET',
      headers: {},
      query: {
        query: 'mutation Test { youDied }',
        operationName: 'Test',
      },
    });

    assert.deepStrictEqual(formatForAssertion(response), {
      status: 400,
      headers: {},
      body: {
        errors: [{ message: 'Mutations are not allowed via GET' }],
      },
    });
  });

  it('should reject invalid queries', async () => {
    const response = await gqlServer.http.execute({
      method: 'POST',
      headers: {},
      body: {
        query: `{ invalid }`,
      },
    });

    assert.deepStrictEqual(formatForAssertion(response), {
      status: 400,
      headers: {},
      body: {
        errors: [{ message: 'Cannot query field "invalid" on type "Query".' }],
      },
    });
  });

  it('should support denying introspection', async () => {
    const response = await gqlServer.http.execute({
      method: 'POST',
      headers: {},
      body: {
        query: `{ __schema { queryType { name } } }`,
      },
    });

    assert.deepStrictEqual(formatForAssertion(response), {
      status: 400,
      headers: {},
      body: {
        errors: [
          {
            message:
              'GraphQL introspection has been disabled, but the requested query contained the field "__schema".',
          },
          {
            message:
              'GraphQL introspection has been disabled, but the requested query contained the field "queryType".',
          },
        ],
      },
    });
  });

  it('should support allowing introspection', async () => {
    const response = await gqlServer.http.execute({
      method: 'POST',
      headers: {
        authorization: 'any',
      },
      body: {
        query: `{ __schema { queryType { name } } }`,
      },
    });

    delete response.context;

    assert.deepStrictEqual(formatForAssertion(response), {
      status: 200,
      headers: {},
      body: {
        data: {
          __schema: {
            queryType: {
              name: 'Query',
            },
          },
        },
      },
    });
  });

  it('should support allowing introspection in presence of other validation errors', async () => {
    const response = await gqlServer.http.execute({
      method: 'POST',
      headers: {
        authorization: 'any',
      },
      body: {
        query: `{ __schema { queryType { name } } unknown }`,
      },
    });

    delete response.context;

    assert.deepStrictEqual(formatForAssertion(response), {
      status: 400,
      headers: {},
      body: {
        errors: [{ message: 'Cannot query field "unknown" on type "Query".' }],
      },
    });
  });

  it('supports max aliases', async () => {
    const response = await gqlServer.http.execute({
      method: 'POST',
      headers: {},
      body: {
        query: `{
          a: praise
          b: praise
          c: praise
          d: praise
        }`,
      },
    });

    delete response.context;

    assert.deepStrictEqual(formatForAssertion(response), {
      status: 400,
      headers: {},
      body: {
        errors: [{ message: 'Invalid query, exceeds max aliases' }],
      },
    });
  });

  it('supports max directives', async () => {
    const response = await gqlServer.http.execute({
      method: 'POST',
      headers: {},
      body: {
        query: `{
          praise @test
          praise @test
          praise @test
          praise @test
        }`,
      },
    });

    delete response.context;

    assert.deepStrictEqual(formatForAssertion(response), {
      status: 400,
      headers: {},
      body: {
        errors: [{ message: 'Invalid query, exceeds max directives' }],
      },
    });
  });
});
