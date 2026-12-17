# job-growth

API inicial com NestJS 12, TypeScript, PostgreSQL, TypeORM e Swagger.
Requer Node.js 24 ou superior, npm e Docker com Compose.

## Executar

```bash
npm install
cp .env.example .env
npm run db:up
npm run migration:run
npm run start:dev
```

API: http://localhost:3000. Swagger: http://localhost:3000/swagger

O `@nestjs/config` carrega o arquivo `.env`. Variáveis definidas no ambiente
têm prioridade. O `.env.example` contém os nomes e valores de desenvolvimento.

O Dockerfile utiliza a imagem oficial PostgreSQL 18. O Compose configura as
credenciais pelo `.env`, publica o banco em `localhost` e mantém os dados em um
volume persistente.

O banco fica acessível em `127.0.0.1:5433` (configurável por `DB_PORT`),
para permitir que outros projetos utilizem a porta padrão `5432`.
Após a primeira inicialização, alterar as credenciais no `.env` não altera
os usuários ou bancos já existentes no volume.

```bash
npm run db:logs
npm run db:down
```

`db:down` preserva os dados do banco.

As entidades e migrations do TypeORM são registradas em
`src/database/database-options.ts`.
A sincronização automática do schema está desativada (`synchronize: false`).

## Scripts

```bash
npm run build
npm run start:prod
npm run lint
npm run format
```

O Jest está configurado para TypeScript e ESM em `jest.config.cjs`.
`npm test -- --runInBand` executa os testes de domínio, aplicação e tradução de
erros de persistência. `npm run test:integration` executa os testes HTTP com
PostgreSQL real, incluindo concorrência, constraints, Swagger e reversão da
migration. A integração usa as credenciais do `.env` (ou ambiente) e cria/remove
um schema temporário; o usuário do banco precisa poder criar schemas. O relógio
é controlado nos testes. A suíte de integração fica desativada no comando padrão
para permitir testes unitários sem banco.

## Criar Daily

`POST /api/dailies` recebe um objeto JSON com `date`, `rating` e `description`
opcional. `date` deve estar no formato brasileiro exato `DD/MM/YYYY`.
Não aceita campos extras. Exemplo (ajuste a data para hoje ou um dos
seis dias anteriores em `America/Sao_Paulo`):

```bash
curl -X POST http://localhost:3000/api/dailies \
  -H 'Content-Type: application/json' \
  -d '{"date":"16/12/2026","rating":"GOOD","description":"Concluí a integração."}'
```

Avaliações aceitas: `AWFUL` (Péssimo), `BAD` (Ruim), `OK` (Regular), `GOOD` (Bom)
e `AWESOME` (Excelente). São escolhas pessoais, sem cálculo automático nem valor
padrão. A avaliação passa por `trim().toUpperCase()` antes da validação;
por exemplo, `" good "` é armazenado e retornado como `GOOD`. O relato tem até 5.000 caracteres Unicode após remover espaços externos;
quebras de linha internas são preservadas. Relato ausente, nulo ou vazio vira `null`.

A resposta `201` contém `id`, `date`, `rating`, `description`,
`created_at` e `updated_at`. O agregado gera o UUID.
`created_at` representa o instante UTC da criação e é a referência imutável do
registro, inclusive em cadastros retroativos. Os horários são gerados em UTC no
mesmo instante. A data de trabalho e a avaliação são validadas pelos VOs
`DailyDateVO` e `DailyRatingVO`. A entrada HTTP converte `DD/MM/YYYY` para
`YYYY-MM-DD` antes de chamar a aplicação. A resposta retorna `date` em
`YYYY-MM-DD`.

Erros retornam `{ "code": "...", "message": "...", "field": "..." }`, com
mensagem em português e `field` apenas quando aplicável:

| HTTP | Código                       | Condição                                                                         |
| ---- | ---------------------------- | -------------------------------------------------------------------------------- |
| 400  | `INVALID_REQUEST`            | JSON/corpo inválido, campos obrigatórios, tipos, data inválida ou campos extras. |
| 422  | `DAILY_DATE_OUT_OF_RANGE`    | Data fora das sete datas permitidas.                                             |
| 422  | `DAILY_RATING_INVALID`       | Avaliação fora dos cinco valores após normalização.                              |
| 422  | `DAILY_DESCRIPTION_TOO_LONG` | Relato normalizado acima do limite.                                              |
| 409  | `DAILY_DATE_ALREADY_EXISTS`  | Conflito na restrição única `uq_dailies_date`.                                   |

A entrada HTTP valida a estrutura antes da aplicação. O agregado valida as regras
antes da inserção, de modo que erros `422` precedem conflitos `409`. A persistência
faz apenas a inserção, sem consulta prévia de duplicidade. A restrição única
garante uma única Daily mesmo em requisições simultâneas.

## Migrations

```bash
npm run migration:run
npm run migration:revert
```

Os comandos compilam o projeto e usam a mesma configuração de conexão da API.
A migration cria `dailies`, as constraints de avaliação e tamanho do relato e um
trigger que impede alterações de `created_at`. Não há regras de data
dependentes do relógio no banco. `migration:revert` desfaz a última migration e remove os dados da tabela
se a última migration for a criação de `dailies`.
