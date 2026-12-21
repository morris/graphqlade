---
title: Type Mapping
---

# Type Mapping

Usually, your _source_ data (e.g. from a database or an external endpoint)
will not exactly match the types defined in your schema. In the example app,
a `Customer` references `Contracts` internally through IDs, whereas
the schema naturally allows retrieving the full `Contract` objects
from the `Customer`.

To handle this in a type-safe way, the `@ts` directive provides
a way to map GraphQL types to TypeScript types.
First, you'll need to add the `@ts` directive to your schema
(it's recommended to put all directives into `schema/directives.gql`):

```gql
directive @ts(
  type: String!
  inputType: String
  from: String
) on OBJECT | INTERFACE | ENUM | SCALAR
```

For example, given a `DbCustomer` interface representing a customer database record
(which knows about the flat `contractIds`) and adding
a mapping via the `@ts` directive, you will _receive_ and _return_
`DbCustomer` objects instead of `Customer` objects in your resolvers:

```gql
type Customer @ts(type: "DbCustomer", from: "../db-types") {
  contracts: [Contract!]
}
```

Th `@ts` directive above states:

> In all field resolvers of the `Customer` resolver,
> the `source` argument shall be of type `DbCustomer`.
> Likewise, all field resolvers that should resolve to a GraphQL `Customer`,
> the return type shall be of TypeScript type `DbCustomer`.
> `DbCustomer` shall be imported from `../db-types`
> (relative to the location of the generated code).

The `QueryResolver` can now safely _return_ customer data as
`DbCustomer` objects.
In turn, the `CustomerResolver` is then able to resolve the `contracts` field
by using the internal customer data in a type-safe way,
because it _receives_ `DbCustomer` objects in the `source`-argument
of it's resolver functions:

```ts
const resolvers: Resolvers<MyContext> {
  Query: {
    customer(_, args, context) {
      const dbCustomer = context.customerLoader.load(args.id);

      // You can (and must) return a DbCustomer here
      return dbCustomer;
    }
  },
  Customer: {
    contracts(source, _, context) {
      // source is of type DbCustomer
      return context.contractLoader.loadMany(source.contractIds);
    }
  }
}
```

Note how almost none of the types in `src/resolvers/*.ts`
have to be made explicit, which keeps the code readable and
less error-prone.

## Input Type Mapping

For some scalars, it is useful to be able to return multiple types
in resolvers. A `DateTime`-scalar may be returned as a JavaScript
`Date`-object or as a ISO-string because the serializer accepts both,
so it is useful to map the GraphQL `DateTime` to `string | Date`
internally using `@ts(type: "...")`.

When a scalar is used as an input, you'll likely know the specific
type being returned by the deserializer. For example, if you know
the deserializer for `DateTime` always returns a `Date`-object,
you should add `inputType: "Date"` to your `@ts` directive:

```gql
scalar DateTime @ts(type: "string | number | Date", inputType: "Date")
```

The above `@ts` directive states:

> Field resolvers for GraphQL type `DateTime` may return `string | number | Date`.
> Input fields of GraphQL type `DateTime` shall be received as TypeScript type `Date`.
