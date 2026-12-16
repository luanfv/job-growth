# job-growth

API inicial com NestJS 12, TypeScript, PostgreSQL, TypeORM e Swagger.
Requer Node.js 24 ou superior, npm e Docker com Compose.

## Executar

```bash
npm install
cp .env.example .env
npm run db:up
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

O TypeORM carrega as entidades registradas com `TypeOrmModule.forFeature()`.
A sincronização automática do schema está desativada (`synchronize: false`).

## Scripts

```bash
npm run build
npm run start:prod
npm run lint
npm run format
```

O Jest está configurado para TypeScript e ESM em `jest.config.cjs`.
Não há arquivos de teste. Os scripts `npm test`, `npm run test:watch` e
`npm run test:cov` ficam disponíveis para quando forem adicionados.
