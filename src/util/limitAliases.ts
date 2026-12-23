import { DocumentNode, visit } from 'graphql';

export function limitAliases(document: DocumentNode, maxAliases: number) {
  let count = 0;

  visit(document, {
    Field(node) {
      if (node.alias) {
        if (++count > maxAliases) {
          throw new TypeError('Invalid query, exceeds max aliases');
        }
      }
    },
  });
}
