import { DocumentNode, visit } from 'graphql';

export function limitDirectives(document: DocumentNode, maxDirectives: number) {
  let count = 0;

  visit(document, {
    Directive() {
      if (++count > maxDirectives) {
        throw new TypeError('Invalid query, exceeds max directives');
      }
    },
  });
}
