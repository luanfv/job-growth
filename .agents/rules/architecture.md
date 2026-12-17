# Camadas e dependências

[Catálogo de regras](../AGENTS.md) · [Exemplos](#exemplos)

- Organize cada contexto em `src/modules/<context>/{domain,application,infra}`.
  Crie apenas pastas necessárias e use arquivos em kebab-case com sufixos como
  `.service.ts`, `.vo.ts` e `.repository.ts`.
- `domain` protege invariantes e não importa NestJS, TypeORM, HTTP ou `infra`.
  A biblioteca padrão do Node.js e os contratos puros de `src/shared/` são permitidos.
  `shared` não depende de contextos, NestJS ou HTTP.
- `application` coordena domínio e ports internos. `infra` contém HTTP, TypeORM e demais implementações de I/O.
- Serviços de aplicação e adaptadores injetáveis usam `@Injectable()`;
  controllers usam `@Controller()`. Domínio e contratos de aplicação não recebem
  decorators NestJS.

## Exemplos

Exemplo de organização de um contexto Daily por camadas:

```text
src/modules/daily/
  domain/
    aggregates/daily.aggregate.ts
    vos/daily-date.vo.ts
    vos/daily-rating.vo.ts
  application/
    daily.repository.ts
    create-daily.service.ts
    create-daily.service.input.ts
    create-daily.service.output.ts
  infra/
    controllers/
      daily.controller.ts
      daily-create.validator.ts
      daily-create.controller.input.ts
      daily-create.controller.output.ts
    repositories/
      daily.entity.ts
      typeorm-daily.repository.ts
  daily.module.ts
```

O presenter HTTP genérico é compartilhado em `src/infra/http/http.presenter.ts`,
fora dos contextos. Veja o [exemplo de presenter](contracts.md#httppresenterts).
