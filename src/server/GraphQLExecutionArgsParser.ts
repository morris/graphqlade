import {
  DocumentNode,
  ExecutionArgs,
  GraphQLError,
  GraphQLSchema,
  NoSchemaIntrospectionCustomRule,
  ParseOptions,
  parse,
  specifiedRules,
  validate,
} from 'graphql';
import { assert, cleanOperations, isRecord, limitDepth } from '../util';
import { LRUCache } from '../util/LRUCache';
import { limitAliases } from '../util/limitAliases';
import { limitDirectives } from '../util/limitDirectives';

export interface GraphQLExecutionArgsParserOptions extends ParseOptions {
  cacheSize?: number;
  maxAliases?: number;
  maxDirectives?: number;
  maxDepth?: number;
}

export interface RawExecutionArgs {
  query: unknown;
  operationName?: unknown;
  variables?: unknown;
}

export type ParsedExecutionArgs = Pick<
  ExecutionArgs,
  'document' | 'operationName' | 'variableValues'
> & { originalQuery: string };

/**
 * query/operationName/variables parser and validator with LRU caching
 */
export class GraphQLExecutionArgsParser {
  protected parseOptions: ParseOptions;
  protected maxAliases?: number;
  protected maxDepth?: number;
  protected maxDirectives?: number;
  protected parseQueryCache: LRUCache<string, DocumentNode>;
  protected validateCache: LRUCache<string, GraphQLError[]>;
  protected validationRules = [
    ...specifiedRules,
    NoSchemaIntrospectionCustomRule,
  ];

  constructor(options?: GraphQLExecutionArgsParserOptions) {
    const { cacheSize, maxAliases, maxDepth, maxDirectives, ...parseOptions } =
      options ?? {};
    this.parseOptions = parseOptions;
    this.maxAliases = maxAliases;
    this.maxDepth = maxDepth;
    this.maxDirectives = maxDirectives;
    this.parseQueryCache = new LRUCache(cacheSize ?? 50);
    this.validateCache = new LRUCache(cacheSize ?? 50);
  }

  parse(args: RawExecutionArgs): ParsedExecutionArgs {
    return {
      document: this.parseQuery(args.query),
      operationName: this.parseOperationName(args.operationName),
      variableValues: this.parseVariables(args.variables),
      originalQuery: args.query as string, // asserted in parseQuery
    };
  }

  parseQuery(query: unknown): DocumentNode {
    assert(typeof query === 'string', 'Invalid query, expected string');

    const cached = this.parseQueryCache.get(query);
    if (cached) return cached;

    const document = cleanOperations(parse(query, this.parseOptions));

    if (this.maxAliases) {
      limitAliases(document, this.maxAliases);
    }

    if (this.maxDirectives) {
      limitDirectives(document, this.maxDirectives);
    }

    if (this.maxDepth) {
      limitDepth(document, this.maxDepth);
    }

    this.parseQueryCache.set(query, document);

    return document;
  }

  parseOperationName(operationName: unknown): string | undefined {
    if (
      operationName === '' ||
      operationName === null ||
      typeof operationName === 'undefined'
    ) {
      return undefined;
    }

    assert(
      typeof operationName === 'string',
      'Invalid operationName, expected string',
    );

    return operationName;
  }

  parseVariables(variables: unknown): Record<string, unknown> | undefined {
    if (
      variables === '' ||
      variables === null ||
      typeof variables === 'undefined' ||
      variables === 'null'
    ) {
      return undefined;
    }

    let parsed = variables;

    if (typeof parsed === 'string') {
      try {
        parsed = JSON.parse(parsed);
      } catch (err) {
        // eslint-disable-next-line preserve-caught-error
        throw new TypeError(
          `Invalid variables, failed to parse JSON: ${(err as Error).message}`,
        );
      }
    }

    assert(isRecord(parsed), 'Invalid variables, expected object');

    return parsed;
  }

  validate(schema: GraphQLSchema, args: ParsedExecutionArgs) {
    const cached = this.validateCache.get(args.originalQuery);

    if (cached) return cached;

    const errors = validate(schema, args.document, this.validationRules, {
      hideSuggestions: true,
    }) as GraphQLError[];

    for (let i = 0, l = errors.length; i < l; ++i) {
      const error = errors[i];

      if (this.isIntrospectionError(error)) {
        if (error.extensions) {
          error.extensions.introspection = true;
        } else {
          (error.extensions as Record<string, unknown>) = {
            introspection: true,
          };
        }
      }
    }

    this.validateCache.set(args.originalQuery, errors);

    return errors;
  }

  isIntrospectionError(error: GraphQLError) {
    return error.message.startsWith('GraphQL introspection has been disabled');
  }
}
