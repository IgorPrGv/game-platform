// Tipagem mínima: o tsconfig do app não carrega os tipos do Node.
declare const process: { getBuiltinModule(id: 'node:buffer'): { File: typeof File } };

/**
 * Arquivo para os testes de envio. Usa o `File` do Node: o do jsdom chega vazio ao fetch do
 * Node, que é o que os testes usam (ver test-setup).
 */
export function testFile(bytes: number[], name: string, type: string): File {
  const { File: NodeFile } = process.getBuiltinModule('node:buffer');
  return new NodeFile([new Uint8Array(bytes)], name, { type });
}
