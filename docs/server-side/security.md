---
title: Security
---

# Security

GraphQLade's comes with built-in security controls _specific_ to GraphQL (see below).
For security controls on transport level
(e.g. HTTP rate limiting and body parsing),
consult best practices for the web framework in use.

## Max Aliases

`parserOptions.maxAliases?: number`

Restricts the number of aliases in GraphQL operations.

## Max Depth

`parserOptions.maxDepth?: number`

Restricts the number of levels in GraphQL operations.
This control is especially important for schemas where circular operations can be constructed.

## Max Directives

`parserOptions.maxDirectives?: number`

Restricts the number of directives in GraphQL operations.

## Max Lexical Tokens

`parserOptions.maxLexicalTokens?: number`

Restricts the number of parse tokens in GraphQL operations to the specified number.

## Error Masking

Use `resolverErrorHandler` (see below) to mask error messages from clients.

## Introspection Access Control

`parserOptions.allowIntrospection?: (context: TContext) => boolean`

Callback to decide whether to allow introspection.

Caution: Omitting this option will _always allow_ introspection.
This behavior will change in the next major version.

Introspection is never allowed via WebSockets.

## No Suggestions

Validation errors never offer suggestions to change the input.

## Example (Express)

```ts
import rateLimit from 'express-rate-limit';
import { GraphQLServer } from 'graphqlade';
import { GraphQLContext } from './GraphQLContext';
import { resolvers } from './resolvers';

const gqlServer = await GraphQLServer.bootstrap<GraphQLContext>({
  // ... other options ...
  parserOptions: {
    maxTokens: 1000,
    maxDepth: 10,
  },
  resolverErrorHandler(err, source, args, context, info) {
    // ... report error ...

    // Return client-safe error
    return new Error('Internal server error');
  },
  allowIntrospection() {
    return false;
  },
});

const app = express();

const rateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // Limit each IP to 100 requests per `window` (here, per 15 minutes)
  standardHeaders: true, // Return rate limit info in the `RateLimit-*` headers
  legacyHeaders: false, // Disable the `X-RateLimit-*` headers
});

app.get('/graphql', rateLimiter, gqlServer.http.expressHandler());
app.post(
  '/graphql',
  rateLimiter,
  express.json({
    limit: '10kb',
  }),
  gqlServer.http.expressHandler(),
);

app.listen(3000);
```
