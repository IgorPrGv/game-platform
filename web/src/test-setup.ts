import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterAll, afterEach, beforeAll } from 'vitest';
import { mockDb } from './mocks/db';
import { server } from './mocks/node';

// Com os arquivos rodando em paralelo, a primeira tela de cada arquivo pode passar de 1 s.
configure({ asyncUtilTimeout: 5_000 });

// O jsdom não mede elementos; os componentes do Radix só precisam que o observador exista.
globalThis.ResizeObserver ??= class {
  observe() {}
  unobserve() {}
  disconnect() {}
};
// O jsdom também não rola a página; o ScrollRestoration do roteador chama isto a cada navegação.
window.scrollTo = () => {};
// O fetch dos testes é o do Node; a ponte do Vitest para o FormData do jsdom perde os bytes
// do arquivo. Com o FormData do Node (e arquivos `File` do Node nos testes), o envio multipart
// ao bucket simulado funciona como no navegador.
const nodeForm = await new Response('a=1', {
  headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
}).formData();
const JsdomFormData = globalThis.FormData;
const NodeFormData = nodeForm.constructor as typeof FormData;
// `new FormData(form)` (busca do cabeçalho) só funciona com o do jsdom: copia os campos dele.
globalThis.FormData = class extends NodeFormData {
  constructor(form?: HTMLFormElement, submitter?: HTMLElement | null) {
    super();
    if (form) new JsdomFormData(form, submitter).forEach((value, key) => this.append(key, value));
  }
};

// O XMLHttpRequest do jsdom (envio com progresso) não conhece o FormData do Node e mandaria o
// texto "[object FormData]". Aqui o corpo vira os bytes multipart, com o cabeçalho do limite.
const xhrSend = XMLHttpRequest.prototype.send;
XMLHttpRequest.prototype.send = function (body) {
  if (!(body instanceof NodeFormData)) return xhrSend.call(this, body);
  const encoded = new Response(body);
  void encoded.arrayBuffer().then((bytes) => {
    this.setRequestHeader('Content-Type', encoded.headers.get('Content-Type') ?? '');
    xhrSend.call(this, new Uint8Array(bytes));
  });
};

// Prévia local de arquivo escolhido (avatar): o jsdom não cria URLs de objeto.
URL.createObjectURL ??= () => 'blob:previa-de-teste';
URL.revokeObjectURL ??= () => {};

// Toda chamada à API nos testes passa pelas simulações do contrato; o resto é erro.
beforeAll(() => server.listen({ onUnhandledFrame: 'error' }));
afterEach(() => {
  cleanup();
  server.resetHandlers();
  mockDb.reset();
});
afterAll(() => server.close());
