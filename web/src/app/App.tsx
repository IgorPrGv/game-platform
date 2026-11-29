import { Button } from '@/shared/ui/button';

export function App() {
  return (
    <main className="mx-auto max-w-5xl space-y-4 p-8">
      <h1 className="text-3xl font-bold">Plataforma de Jogos</h1>
      <div className="flex gap-2">
        <Button>Ofertas</Button>
        <Button variant="secondary">Catálogo</Button>
        <Button variant="outline">Entrar</Button>
      </div>
    </main>
  );
}
