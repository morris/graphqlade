---
title: GraphiQL
---

# GraphiQL

GraphQLade ships with a minimal GraphiQL setup.
It's a directory with an `index.html` derived from
[https://github.com/graphql/graphiql/tree/main/examples/graphiql-cdn](https://github.com/graphql/graphiql/tree/main/examples/graphiql-cdn).
The path to the directory can be retrieved with `GraphiQL.path()`.

For example:

```ts
import { GraphQLServer, GraphiQL } from 'graphqlade';
import { GraphQLContext } from './GraphQLContext';
import { resolvers } from './resolvers';

const gqlServer = await GraphQLServer.bootstrap<GraphQLContext>({
  // ... options ...
});

const app = express();
const graphiql = express.static(GraphiQL.path());

app.use('/graphql', (req, res, next) => {
  if (req.query.query) {
    // Pass GET /graphql?query=...
    next();
  } else {
    return graphiql(req, res, next);
  }
});

app.get('/graphql', gqlServer.http.expressHandler());
app.post('/graphql', express.json(), gqlServer.http.expressHandler());

app.listen(3000);
```
