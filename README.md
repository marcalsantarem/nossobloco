# Nosso Bloco

Um bloco de notas online privado e compartilhado entre duas pessoas, inspirado na simplicidade do Apple Notas e do Notion, com identidade visual própria (**Manrope** + paleta minimalista **Grafite & Âmbar**), persistência real em **Neon PostgreSQL**, sincronização automática entre dispositivos e publicação serverless na **Netlify**.

---

## Principais Recursos

- **Acesso exclusivo por link privado (`/s/<TOKEN>`):** sem cadastro, login ou senha. O link funciona como chave criptográfica de acesso (256 bits de entropia, armazenado apenas como hash SHA-256 no banco).
- **Editor de texto rico (TipTap / ProseMirror):** títulos (H1–H3), negrito, itálico, sublinhado, tachado, listas com marcadores e numeradas, **checklists interativas**, citações, separadores horizontais, links sanitizados e desfazer/refazer.
- **Organização simples:** pastas (criar, renomear, excluir sem apagar notas), fixação de notas, prévia de conteúdo e busca instantânea por título e texto.
- **Salvamento automático e sincronização:** autosave com debounce (650 ms), fila em memória durante quedas temporárias de conexão e polling adaptativo (2,5 s em aba ativa / 15 s em segundo plano).
- **Prevenção de conflitos (controle otimista):** coluna `revision` por nota. Se ambos os dispositivos editarem a mesma nota simultaneamente, o servidor retorna `HTTP 409 Conflict` e exibe uma comparação lado a lado com 3 opções (*Carregar remota*, *Sobrescrever com a minha* ou *Salvar minha como cópia*).
- **Responsivo & PWA:** layout de 3 colunas no desktop (barra lateral recolhível), navegação mobile-first dedicada (lista → editor em tela cheia), tema claro/escuro persistido localmente e instalável na tela inicial (Android/iOS).
- **Rotação de link integrada:** gere um novo link privado em **Ajustes**, revogando imediatamente o link antigo.

---

## Stack Tecnológica

- **Front-end:** Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS v4, Lucide React
- **Editor:** TipTap v3 (`@tiptap/react`, `starter-kit`, `underline`, `link`, `task-list`, `task-item`, `placeholder`)
- **Back-end:** Next.js Route Handlers (Node.js runtime) + validação e sanitização com Zod v4
- **Banco de Dados:** Neon PostgreSQL (`@neondatabase/serverless`)
- **Testes:** Vitest
- **Hospedagem:** Netlify (`@netlify/plugin-nextjs`)

---

## Requisitos

- Node.js 20+ (recomendado 22+)
- Conta gratuita no [Neon](https://neon.tech)
- Conta gratuita na [Netlify](https://www.netlify.com) e no GitHub

---

## Configuração do Banco de Dados (Neon PostgreSQL)

1. Acesse [console.neon.tech](https://console.neon.tech) e crie um novo projeto.
2. Abra o **SQL Editor** no menu lateral.
3. Confirme que o **Branch** (`main`) e o **Database** (`neondb`) corretos estão selecionados.
4. Copie todo o conteúdo de [`database/migrations/001_init.sql`](database/migrations/001_init.sql), cole no editor e clique em **Run**.
5. Verifique na aba **Tables** se as 4 tabelas foram criadas:
   - `shared_spaces`
   - `folders`
   - `notes`
   - `rate_limits`
6. No Dashboard do Neon, clique em **Connect**, habilite **Connection pooling** e copie a string de conexão (`postgresql://...`).

---

## Instalação e Execução Local

1. **Clone o repositório:**
   ```bash
   git clone https://github.com/marcalsantarem/nossobloco.git
   cd nossobloco
   ```

2. **Instale as dependências:**
   ```bash
   npm install
   ```

3. **Configure o ambiente:**
   Copie `.env.example` para `.env.local` e preencha sua string do Neon:
   ```env
   DATABASE_URL="postgresql://USER:PASSWORD@ep-seu-endpoint-pooler.region.aws.neon.tech/neondb?sslmode=require"
   NEXT_PUBLIC_APP_URL="http://localhost:3000"
   ```

4. **Inicie o servidor de desenvolvimento:**
   ```bash
   npm run dev
   ```
   *(No Windows PowerShell, caso `npm.ps1` esteja bloqueado pela política de execução, use `npm.cmd run dev`.)*

5. Acesse [http://localhost:3000](http://localhost:3000).

---

## Variáveis de Ambiente

| Variável | Obrigatória | Descrição |
| --- | --- | --- |
| `DATABASE_URL` | Sim* | String de conexão **pooled** do Neon PostgreSQL (`?sslmode=require`). |
| `NETLIFY_DATABASE_URL` | Opcional* | Suportada automaticamente como fallback caso use a integração nativa Netlify DB / Neon. |
| `NEXT_PUBLIC_APP_URL` | Opcional | URL pública da aplicação (ex.: `https://nossobloco.netlify.app`), usada pelo script CLI. |

*\*Pelo menos uma entre `DATABASE_URL` ou `NETLIFY_DATABASE_URL` precisa estar configurada no servidor. Nunca exponha essas variáveis no front-end e nunca versione arquivos `.env.local`.*

---

## Publicação na Netlify

O repositório já inclui [`netlify.toml`](netlify.toml) configurado para Next.js.

1. Faça push do projeto para o seu repositório no GitHub.
2. No painel da [Netlify](https://app.netlify.com), clique em **Add new site → Import an existing project** e selecione o repositório `nossobloco`.
3. Mantenha as configurações detectadas pelo `netlify.toml` (`npm run build`, publish `.next`).
4. Vá em **Site configuration → Environment variables → Add a variable**:
   - **Key:** `DATABASE_URL`
   - **Value:** cole a connection string pooled do Neon **sem aspas**.
   - **Scopes:** marque **All scopes** (ou certifique-se de que **Functions** está marcado).
5. Caso a variável tenha sido adicionada após o primeiro deploy, vá em **Deploys → Trigger deploy → Clear cache and deploy site** para aplicá-la nas Functions.

---

## Como Gerar e Compartilhar o Link Privado

### Opção 1 — Pela interface web (recomendado)
1. Acesse a página inicial (`/`) do seu site publicado.
2. Informe o nome do espaço (ex.: *Nosso Bloco*) e clique em **Criar espaço compartilhado**.
3. Copie o link gerado (`/s/<TOKEN>`) e envie apenas para a outra pessoa.
4. Salve o link nos favoritos ou adicione o site à tela inicial do celular.

### Opção 2 — Pelo terminal (CLI)
Com `DATABASE_URL` configurada no ambiente, execute:
```bash
npm run space:create -- "Nosso Bloco"
```
O script exibirá o link privado definitivo **uma única vez**.

### Rotação / Revogação do Link
Se suspeitar que o link foi compartilhado indevidamente, abra **Ajustes → Rotacionar link privado → Gerar novo**. O link anterior é revogado imediatamente no banco de dados e você é redirecionado para a nova URL.

---

## Segurança e Privacidade

- **Modelo de capacidade por URL:** qualquer pessoa que possuir o link privado poderá ler e editar todas as notas daquele espaço. Trate o link como uma senha.
- **Armazenamento seguro:** o servidor gera 256 bits de entropia (`crypto.randomBytes(32)`) e persiste apenas o **hash SHA-256** (`token_hash`). Tokens nunca são gravados em logs.
- **Proteção contra vazamento de Referer:** o cabeçalho `Referrer-Policy: no-referrer` impede que o link privado seja enviado ao clicar em links externos dentro das notas.
- **Sanitização e validação:** todo conteúdo JSON do TipTap passa por validação estrita de nós/marcas, limite de 250 KB e bloqueio de protocolos inseguros (`javascript:`, `data:`, etc.).
- **Rate limiting serverless:** rotas sensíveis possuem limitação de taxa persistida na tabela `rate_limits` do Neon (usando hash do IP via `x-nf-client-connection-ip`).
- **Cache privado seguro:** todas as respostas de API retornam `Cache-Control: no-store, private` e nenhum dado privado das notas é persistido em cache de Service Worker.

---

## Comandos de Qualidade e Manutenção

```bash
npm run typecheck   # Verifica tipagem TypeScript (tsc --noEmit)
npm run lint        # Executa ESLint (Next.js + React Hooks)
npm run test        # Executa testes automatizados (Vitest)
npm run build       # Gera build de produção Next.js
```

---

## Estrutura de Pastas

```text
database/
  migrations/001_init.sql   # Migração inicial PostgreSQL (Neon)
  README.md                 # Guia rápido do Neon SQL Editor
public/
  icons/                    # Ícones PWA (SVG e PNG 180/192/512)
scripts/
  create-space.ts           # Script CLI para gerar espaço privado
src/
  app/
    api/spaces/             # Route Handlers (spaces, sync, folders, notes, rotate-link)
    s/[token]/              # Página principal do espaço compartilhado
    layout.tsx              # Layout raiz, Manrope, tema sem flash e metadados PWA
    manifest.ts             # Web App Manifest (PWA)
    page.tsx                # Página inicial de criação do espaço
  components/
    editor/                 # NoteEditor (TipTap), EditorToolbar, ConflictModal
    layout/                 # WorkspaceShell, Sidebar, SettingsModal, CreateSpaceCard
    notes/                  # NotesList
    ui/                     # BrandLogo, Modal, ConfirmDialog
  hooks/                    # useTheme
  lib/
    api/                    # Tratamento de erros HTTP e respostas padronizadas
    database/               # Cliente Neon e mappers
    security/               # Tokens CSPRNG/SHA-256, auth de espaço, rate limit
    synchronization/        # Cliente de API tipado
    utils/                  # Formatação de datas e prévias
    validation/             # Schemas Zod e sanitizador TipTap
  styles/globals.css        # Tokens de tema claro/escuro e tipografia do editor
  types/index.ts            # Tipos de domínio
```
