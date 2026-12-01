# API local

Com Node 24 e o MongoDB do Compose em execução, defina um segredo de assinatura local e inicie a API a partir da raiz:

```bash
export JWT_SECRET="$(node -p "require('node:crypto').randomBytes(32).toString('hex')")"
npm --prefix api ci
npm --prefix api run dev
```

Para manter as sessões válidas após reiniciar a API, guarde o valor no `.env` local ignorado pelo Git. Na AWS, use o segredo de assinatura do SSM. A API exige pelo menos 32 caracteres e um valor sem espaços.

O cookie `session` vale uma hora, usa `HttpOnly`, `Secure`, `SameSite=Strict` e fica restrito a `/api`. Para um teste com `curl` em HTTP local, copie explicitamente o par `session=...` de `Set-Cookie` para o cabeçalho `Cookie`. O logout expira o cookie do navegador. O JWT é stateless e mantém a validade original para quem já possuir uma cópia.

## Testes de autenticação

`npm --prefix api test` executa a suíte HTTP com o repositório em memória. Para exercitar também a persistência e os índices únicos, execute a suíte com a URL do MongoDB do Compose:

```bash
node --env-file=.env --input-type=module -e '
  process.env.TEST_AUTH_MONGO_URL = process.env.MONGO_URL;
  const { spawnSync } = await import("node:child_process");
  process.exitCode = spawnSync("npm", ["--prefix", "api", "test"], { stdio: "inherit" }).status ?? 1;
'
```

O teste usa um banco temporário com nome próprio e o apaga ao terminar.
