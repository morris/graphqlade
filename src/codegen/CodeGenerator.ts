import * as fs from 'fs';
import {
  buildClientSchema,
  DefinitionNode,
  Kind,
  OperationTypeNode,
  parse,
  validate,
} from 'graphql';
import * as path from 'path';
import { GraphQLIntrospector, IntrospectionRequestFn } from '../introspect';
import { GraphQLReader } from '../read';
import {
  LoggerLike,
  cleanOperations,
  toError,
  watchRecursive,
  writeTypeScript,
} from '../util';
import { ClientCodeGenerator } from './ClientCodeGenerator';
import { ServerCodeGenerator } from './ServerCodeGenerator';

export interface CodeGeneratorOptions {
  /**
   * Path to root directory for code generation.
   * It's recommended to use a root relative to __dirname.
   * Defaults to the current working dir.
   */
  root?: string;

  /**
   * Path to directory of GraphQL schema documents, relative to root.
   * Defaults to "schema".
   */
  schema?: string;

  /**
   * Path to directory of GraphQL operation documents, relative to root.
   * Defaults to "operations".
   */
  operations?: string;

  /**
   * Introspection options (only required for client-code generation)
   */
  introspection?: IntrospectionOptions;

  /**
   * Path to directory to place generated code, relative to root.
   * Defaults to "src/generated".
   */
  out?: string;

  reader?: GraphQLReader;

  introspector?: GraphQLIntrospector;

  scalarTypes?: Record<string, string | { type: string; from?: string }>;
}

export interface IntrospectionOptions {
  /**
   * URL of GraphQL API to fetch introspection from.
   */
  url: string;

  /**
   * Write introspection to this file when successful.
   * Also used as fallback in case introspection via URL fails.
   */
  file?: string;

  fetch?: typeof fetch;

  getHeaders?: () => Record<string, string> | Promise<Record<string, string>>;

  /**
   * Request function to use for introspection.
   * Can also be used to run e.g. authentication beforehand.
   *
   * @deprecated
   */
  request?: IntrospectionRequestFn;
}

export interface CodeGeneratorCliOptions {
  /**
   * Should server types be generated? Defaults to false.
   */
  server?: boolean;

  /**
   * Should client types be generated? Defaults to false.
   */
  client?: boolean;

  /**
   * Should the CLI run in watch mode? Defaults to false.
   */
  watch?: boolean;

  /**
   * Set command-line arguments. Defaults to process.argv.
   */
  argv?: string[];

  /**
   * The logger used in the CLI. Defaults to console.
   */
  logger?: LoggerLike;

  /*
   * Generate _stitching.gql file with additional directives
   * and fields to support GraphQL stitching.
   * Best used together with the same flag on bootstrap.
   */
  stitching?: boolean;
}

export class CodeGenerator {
  protected root: string;
  protected schema: string;
  protected operations: string;
  protected scalarTypes?: Record<
    string,
    string | { type: string; from?: string }
  >;
  protected introspection?: IntrospectionOptions;
  protected out: string;
  protected reader: GraphQLReader;
  protected introspector?: GraphQLIntrospector;

  constructor(options?: CodeGeneratorOptions) {
    this.root = options?.root ?? '';
    this.schema = options?.schema ?? 'schema';
    this.operations = options?.operations ?? 'operations';
    this.scalarTypes = options?.scalarTypes;
    this.introspection = options?.introspection;
    this.out = options?.out ?? 'src/generated';

    this.reader = options?.reader ?? new GraphQLReader();
    this.introspector =
      options?.introspector ??
      (this.introspection
        ? new GraphQLIntrospector(this.introspection)
        : undefined);
  }

  async cli(options: CodeGeneratorCliOptions) {
    const argv =
      !options.argv || options.argv === process.argv
        ? process.argv.slice(2)
        : options.argv;

    for (let i = 0; i < argv.length; ++i) {
      switch (argv[i]) {
        case '--watch':
        case '-w':
          return this.run({ ...options, watch: true });
      }
    }

    return this.run(options);
  }

  async run(options: CodeGeneratorCliOptions) {
    const logger = options?.logger ?? console;

    try {
      await this.writeTsDirectiveDefinition(options);
      await this.writeStitchingDirectiveDefinition(options);
      await this.write(options);

      if (options.watch) {
        logger.log('Initial generation done. Watching for changes...');
      } else {
        return;
      }
    } catch (err) {
      if (!options.watch) throw err;

      logger.error(toError(err));
      logger.log('Initial generation failed. Watching for changes...');
    }

    await this.watch(options);
  }

  async watch(options: Omit<CodeGeneratorCliOptions, 'watch'>) {
    const logger = options?.logger ?? console;
    const schema = path.join(this.root, this.schema);
    const operations = path.join(this.root, this.operations);

    let callbackTimeout: NodeJS.Timeout;

    const callback = (filename: string) => {
      clearTimeout(callbackTimeout);

      callbackTimeout = setTimeout(async () => {
        try {
          if (!this.reader.isGraphQLFile(filename)) return;

          logger.log(
            `Change detected (${path.relative(
              schema,
              filename,
            )}), regenerating...`,
          );

          await this.write(options);

          logger.log('Done. Watching for changes...');
        } catch (err) {
          logger.error(toError(err));
        }
      }, 100);
    };

    if (options.server || (options.client && !this.introspection)) {
      await watchRecursive({
        dirname: schema,
        callback,
        match: (path, stats) =>
          stats.isDirectory() || this.reader.isGraphQLFile(path),
      });
    }

    if (options.client) {
      await watchRecursive({
        dirname: operations,
        callback,
        match: (path, stats) =>
          stats.isDirectory() || this.reader.isGraphQLFile(path),
      });
    }
  }

  async write(options: Omit<CodeGeneratorCliOptions, 'watch'>) {
    if (options.server) await this.writeServer();
    if (options.client) await this.writeClient();
  }

  async writeTsDirectiveDefinition(
    options: Omit<CodeGeneratorCliOptions, 'watch'>,
  ) {
    if (options.server) {
      await fs.promises.writeFile(
        path.join(this.root, this.schema, '_ts.gql'),
        this.getTsDirectiveDefinition(),
      );
    }

    if (options.client) {
      await fs.promises.writeFile(
        path.join(this.root, this.operations, '_ts.gql'),
        this.getTsDirectiveDefinition(),
      );
    }
  }

  async writeStitchingDirectiveDefinition(
    options: Omit<CodeGeneratorCliOptions, 'watch'>,
  ) {
    if (options.server && options.stitching) {
      const queryRoot = await this.findQueryRoot(
        path.join(this.root, this.schema),
      );

      await fs.promises.writeFile(
        path.join(this.root, this.schema, '_stitching.gql'),
        this.getStitchingDirectiveDefinition(queryRoot),
      );
    }
  }

  /**
   * Determines the query root type name (from a `schema { query: ... }`
   * definition, defaulting to `Query`) and whether a schema document
   * (excluding the generated _stitching.gql) defines it.
   * Documents are parsed, so comments and string literals are ignored.
   */
  protected async findQueryRoot(
    dirname: string,
  ): Promise<{ name: string; defined: boolean }> {
    const definitions = await this.collectDefinitions(dirname);

    const schemaDefinitions = definitions.filter(
      (it) => it.kind === Kind.SCHEMA_DEFINITION,
    );
    const queryOperation = schemaDefinitions
      .flatMap((it) => it.operationTypes)
      .find((it) => it.operation === OperationTypeNode.QUERY);
    const name = queryOperation?.type.name.value ?? 'Query';

    const defined = definitions.some(
      (it) => it.kind === Kind.OBJECT_TYPE_DEFINITION && it.name.value === name,
    );

    return { name, defined };
  }

  protected async collectDefinitions(
    dirname: string,
  ): Promise<DefinitionNode[]> {
    const entries = await fs.promises.readdir(dirname, {
      withFileTypes: true,
    });

    const definitions: DefinitionNode[] = [];

    for (const entry of entries) {
      const filename = path.join(dirname, entry.name);

      if (entry.isDirectory()) {
        definitions.push(...(await this.collectDefinitions(filename)));
      } else if (
        entry.isFile() &&
        entry.name !== '_stitching.gql' &&
        this.reader.isGraphQLFile(entry.name)
      ) {
        const document = await this.reader.readFile(filename);

        definitions.push(...parse(document).definitions);
      }
    }

    return definitions;
  }

  //

  async writeServer() {
    await writeTypeScript(
      path.join(this.root, this.out, 'schema.ts'),
      await this.generateServer(),
    );
  }

  async writeClient() {
    await writeTypeScript(
      path.join(this.root, this.out, 'operations.ts'),
      await this.generateClient(),
    );
  }

  getTsDirectiveDefinition() {
    return `directive @ts(
  type: String!
  inputType: String
  from: String
) on OBJECT | INTERFACE | ENUM | SCALAR
`;
  }

  getStitchingDirectiveDefinition(
    queryRoot: { name: string; defined: boolean } = {
      name: 'Query',
      defined: true,
    },
  ) {
    const queryType = queryRoot.defined
      ? `extend type ${queryRoot.name}`
      : `type ${queryRoot.name}`;

    return `directive @key(selectionSet: String!) on OBJECT
directive @computed(selectionSet: String!) on FIELD_DEFINITION
directive @merge(
  argsExpr: String
  keyArg: String
  keyField: String
  key: [String!]
  additionalArgs: String
) on FIELD_DEFINITION
directive @canonical on OBJECT | INTERFACE | INPUT_OBJECT | UNION | ENUM | SCALAR | FIELD_DEFINITION | INPUT_FIELD_DEFINITION

${queryType} {
  _sdl: String!
  _sdlVersion: String!
}
`;
  }

  //

  async generateServer() {
    const serverCodeGenerator = new ServerCodeGenerator({
      schema: await this.buildSchema(),
    });

    return serverCodeGenerator.generateServer();
  }

  async generateClient() {
    const schema = this.introspection
      ? await this.buildClientSchemaFromIntrospection()
      : await this.buildSchema();

    const operations = await this.parseOperations();

    const errors = validate(schema, cleanOperations(operations));

    if (errors.length > 0) {
      throw new Error(
        `Validation failed: ${errors.map((it) => it.message).join(' ')}`,
      );
    }

    const clientCodeGenerator = new ClientCodeGenerator({
      schema,
      operations,
      scalarTypes: this.scalarTypes,
    });

    return clientCodeGenerator.generateClient();
  }

  //

  async buildSchema() {
    return this.reader.buildSchemaFromDir(path.join(this.root, this.schema));
  }

  async parseOperations() {
    return this.reader.parseDir(path.join(this.root, this.operations));
  }

  async buildClientSchemaFromIntrospection() {
    if (!this.introspection || !this.introspector) {
      throw new Error("Missing 'introspection' option");
    }

    try {
      const introspection = await this.introspector.introspect(
        this.introspection.url,
        this.introspection.getHeaders
          ? await this.introspection.getHeaders()
          : undefined,
      );

      if (this.introspection.file) {
        await fs.promises.writeFile(
          this.introspection.file,
          JSON.stringify(introspection),
        );
      }

      return buildClientSchema(introspection);
    } catch (err) {
      if (this.introspection.file) {
        const introspection = JSON.parse(
          await fs.promises.readFile(this.introspection.file, 'utf-8'),
        );

        return buildClientSchema(introspection);
      }

      throw err;
    }
  }
}
