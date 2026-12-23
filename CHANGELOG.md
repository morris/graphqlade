# Changelog

## NEXT

- Allow disabling introspection
- Disable suggestions in validator
- Update to GraphiQL v6
- Deprecate some unnecessary public exports:
  - `DeferredPromise`
  - `LRUCache`
  - `isRecord`
  - `listen`
  - `toError`
  - `watchRecursive`
  - `writeTypeScript`
- Stop running checks for Node.js 14, 16, 18
- Publish using Node.js 24
- Switch tests to `node:test`
- Update dependencies
- Fix invalid `_stitching.gql` when the schema has no query root type (now defines the root type instead of extending it)

## 1.9.0

- Improve caching of parse and validation results for performance
- Update formatting
- Fix compatibility issue with `prettier@3.x` (`format` became async)
- Add [audit](https://github.com/graphql/graphql-http) for [GraphQL over HTTP spec](https://graphql.github.io/graphql-over-http/)
- Fix incorrect Node.js 12 support (was never supported, at least 14 was always required)
- Add basic benchmarks
- Update dependencies

## 1.8.1

- Allow `prettier@3.x` and beyond as peer dependency ([jayne-mast](https://github.com/jayne-mast))

## 1.8.0

- Add `maxDepth` option and `limitDepth` function
- Add support for parser options `maxTokens` and `noLocation`
- Remove implicit dependency on `@types/ws`
- Allow async `createContext`
- Add basic GraphiQL HTML
- Update dependencies

## 1.7.1

- Fix headers not being passed in Express and Koa handlers

## 1.7.0

- Create context after successful parsing of execution args
- Pass parsed execution args to `createContext`

## 1.6.0

- Add `GraphQLWebSocketClient.subscribeAsync` and `GraphQLWebSocketClient.subscribeAsyncNamed` for async, callback-based subscriptions
- Add `assert()` and `defined()` to browser build
- Add React example
- Make nullable fields in generated operation types optional
- Update dependencies

## 1.5.2

- Support `typescript@5` (#5)
- Improve error coercion in `toError`
- Update dependencies

## 1.5.1

- Improve README and docs
- Chores in examples and scripts
- Update dependencies
- Fix calling `next` functions for both Koa and Express ([sreedhap](https://github.com/sreedhap))

## 1.5.0

- Add option to write introspection to local file during code generation
- Add option to define scalar types without directives in client-side code generation
- Update dependencies

## 1.4.1

- Fix issue where bad requests would result in responses with status code 500
- Switch all tests to `fetch`
- Update dependencies

## 1.4.0

- Add `getProjection` utility function to support efficient database lookups
- Simplify builds
- Uplift `__typename` from fragments to simplify generated type system
- Fix issue where no `__typename` in top-level operations lead to type system difficulties
- Update dependencies

## 1.3.2

- Ignore internal types in `GraphQLSchemaManager.setDefaultFieldResolver` and `.setResolverErrorHandler`

## 1.3.1

- Improve performance of resolver error handlers

## 1.3.0

- Add GraphQL stitching support ([emargollo](https://github.com/emargollo))
  - Code generation for directives and resolvers
  - SDL resolvers
- Update dependencies

## 1.2.0

- Include JSON body (if any) in `GraphQLRequestError`
- Add `errorFilter` to `GraphQLClient` options
- Improve error messages in `GraphQLClient`
- Update dependencies

## 1.1.1

- Fix `GraphQLCLient.setHeaders` to safely reset headers
- Export `GraphQLResultError` in browser build
- Fix `GraphQLWebSocketClient.subscribe` typings

## 1.1.0

- Update dependencies
- Fall back to `unknown` for unmapped scalars
- Add `OperationTypings` in client-side code generation for simplified client typing
- Add `fetch`-based, type-safe `GraphQLClient` for queries and mutations
- Add type-safe `subscribeNamed` method to `GraphQLWebSocketClient`
- Add API documentation
- Support `fetch` in introspection and code generation
- Add `getHeaders` option to introspection in code generation (e.g. to support auth)

## 1.0.0

- BREAKING CHANGES
  - Upgrade to `graphql@16`
  - Upgrade to `ws@8`
  - Remove `AbstractClient` code generation in favor of operation tables
  - Rename `GraphQLServer` to `GraphQLHttpServer`
  - `GraphQLHttpServer` now requires a context type and a `createContext` function
  - Move `src/execute` modules to `src/server`
  - Remove specific subscription resolver options (add subscription resolvers to regular resolver map)
  - Code generation now automatically creates `_ts.gql` with the `@ts` directive definition
  - Refactor `buildExecutableSchema` into static `GraphQLServer.bootstrap` method (bootstraps complete server)
  - Refactor `GraphQLSchemaManager` methods
- Add `GraphQLServer` class, combining HTTP and web socket server setup
- Add `DirectivesMap` (maps directive names to their arguments) to code generation
- Add simplified request handlers for Express and Koa
- Allow lists of resolvers in `GraphQLServer.bootstrap`, merged via new utility `mergeResolvers` function

## 0.3.5

- Update dependencies
- Fix audit
- Switch to Jest
- Add tests
- Add Node.js 16.x to pipeline

## 0.3.4

- Include `src` in NPM package for better source map support

## 0.3.3

- Move documentation to GitHub wikis
- Add tests
- Chores and clean-ups
- Update dependencies
- Normalize error handling (thanks TypeScript!)
- Export `AsyncPushIterator` in browser build
- Fix bug where subscriptions where not closed when returned client-side

## 0.3.2

- Make `typeRef<T>` always return an object for chaining

## 0.3.1

- Fix generation of operation names if some type of operation is unused

## 0.3.0

- Add generation of client operation tables
  - Operation name to document (const)
  - Operation name to variables type (interface)
  - Operation name to data type (interface)
  - Operation name to data type (interface)
  - Operation name types
- Rename `certain` helper to `typeRef` (breaking change)
- Ignore non-GraphQL files in watch mode

## 0.2.0

- Refactor web socket package
  - Allow creating a context per web socket subscription (breaking change)
  - Refactor auto-reconnect API in client web sockets (breaking change)
  - Improve auto-reconnection in client web sockets
- Refactor package structure
- Fix UMD build
- Improved types for resolver maps
- Add some doc-block comments
- Enable subscriptions in example GraphiQL

## 0.1.2

- Drop "opinionated" in README and description
- Fix watch mode

## 0.1.1

- Turn optional dependencies into peer dependencies

## 0.1.0

- Initial version
