# Guia de design do GameDex

Este guia orienta a implementação e a revisão visual do frontend a partir da Entrega 2. A interface usa superfícies escuras, hierarquia clara e azul para ações primárias. Na biblioteca, o título, a plataforma e o status de cada entrada devem ser fáceis de identificar, inclusive quando o mesmo jogo aparece mais de uma vez.

## Cores e superfícies

Centralize os tokens em `:root`, no [CSS global](../frontend/src/index.css). Use os valores abaixo no cabeçalho, nas telas de login e cadastro e na biblioteca.

| Variável | Valor | Uso |
| --- | --- | --- |
| `--bg` | `#0D1117` | Fundo principal |
| `--surface` | `#161B22` | Painéis e cards |
| `--surface-hover` | `#1F242C` | Superfícies interativas sob o ponteiro |
| `--border` | `#30363D` | Bordas e divisores |
| `--accent` | `#58A6FF` | Ação primária e foco visível |
| `--accent-hover` | `#79C0FF` | Ação primária sob o ponteiro |
| `--error` | `#F85149` | Erros e alertas |
| `--text` | `#C9D1D9` | Texto principal |
| `--text-heading` | `#FFFFFF` | Títulos |
| `--muted` | `#8B949E` | Texto secundário e metadados |

- Use um fundo principal uniforme. Separe os cards com `background: var(--surface)`, `border: 1px solid var(--border)` e sombra estática, sutil e semitransparente. Mantenha raios consistentes entre componentes do mesmo tipo.
- Use `background: var(--accent)`, texto `#0D1117` e peso `600` ou `700` nos botões primários. No hover, use `--accent-hover`. Dê às ações secundárias fundo discreto e contorno de `1px solid var(--border)`.
- Mantenha o indicador de `:focus-visible` imediato e legível. Identifique erros com mensagem textual próxima ao campo ou à ação correspondente.

## Tipografia

Carregue as duas famílias pelo Google Fonts com `display=swap` e defina fallbacks nos tokens para manter a interface legível durante o carregamento.

| Variável | Família e pesos | Aplicação |
| --- | --- | --- |
| `--font-sans` | `"Inter", system-ui, sans-serif` · 400, 500, 600 e 700 | Interface, formulários e títulos |
| `--font-mono` | `"JetBrains Mono", ui-monospace, monospace` · 400 e 500 | Badges, horas jogadas, anos, porcentagens e outros metadados numéricos quando disponíveis |

- Aplique `letter-spacing: -0.02em` em `h1` e `h2`.
- Aplique `font-variant-numeric: tabular-nums` em badges e metadados numéricos. Reserve espaço suficiente para mostrar os valores completos.

## Badges de status

Use tags compactas de uma linha, com texto em JetBrains Mono, fundo a 15% e borda de 1 px a 30%. O rótulo é visível em todos os status, inclusive quando a cor não é distinguível.

| Rótulo | Valor da API | Classe | Texto | Fundo | Borda |
| --- | --- | --- | --- | --- | --- |
| Nunca jogado | `NEVER_PLAYED` | `.status-nunca-jogado` | `#8B949E` | `rgba(139, 148, 158, 0.15)` | `rgba(139, 148, 158, 0.3)` |
| Backlog | `BACKLOG` | `.status-backlog` | `#D29922` | `rgba(210, 153, 34, 0.15)` | `rgba(210, 153, 34, 0.3)` |
| Jogando | `PLAYING` | `.status-jogando` | `#58A6FF` | `rgba(88, 166, 255, 0.15)` | `rgba(88, 166, 255, 0.3)` |
| Zerado | `COMPLETED` | `.status-zerado` | `#3FB950` | `rgba(63, 185, 80, 0.15)` | `rgba(63, 185, 80, 0.3)` |
| 100% | `COMPLETED_100_PERCENT` | `.status-100` | `#A371F7` | `rgba(163, 113, 247, 0.15)` | `rgba(163, 113, 247, 0.3)` |

Componha o preenchimento translúcido das tags sobre uma base sólida `--bg`, inclusive dentro dos cards. Com essa base, o texto de `100%` tem contraste de aproximadamente 4,70:1. Sobre `--surface`, o mesmo badge teria 4,22:1. Confira o mínimo de 4,5:1 para texto pequeno nos fundos efetivamente renderizados. [WCAG 2.2 — Contraste mínimo](https://www.w3.org/WAI/WCAG22/Understanding/contrast-minimum.html)

## Interação e movimento

- Restrinja as transições a feedback de interação, com duração de `150ms` a `200ms` e curva `ease-out` ou `cubic-bezier(0.23, 1, 0.32, 1)`.
- Liste explicitamente as propriedades que mudam entre `transform`, `opacity`, `background-color` e `border-color`. Mantenha dimensões, posicionamento e sombras estáticos durante a interação. Prefira mudanças de cor para o hover de botões e superfícies.
- Mantenha navegação, atualização da lista e foco por teclado imediatos. Em `prefers-reduced-motion: reduce`, remova deslocamentos e escalas, preservando feedback visual por cor, contorno ou texto.

## Layout da biblioteca

- Dê à coluna do título espaço para encolher com `min-width: 0` ou `minmax(0, 1fr)`. Use uma linha com reticências ou limite de duas linhas no card e alinhe plataforma, status e ações de forma consistente. Exponha o título completo de forma acessível por teclado e toque.
- Mantenha os badges em uma linha com `white-space: nowrap` e proteja os controles de compressão. Em larguras menores, deixe metadados e ações ocuparem uma nova linha quando necessário.
- Permita a quebra de textos que precisam aparecer na íntegra, como nomes de usuário em saudações e títulos na confirmação de remoção. Use `overflow-wrap: anywhere` para sequências longas sem espaços.
- Para cada jogo na lista, mostre a plataforma junto do título. Na confirmação de remoção, mostre ambos por extenso para distinguir entradas do mesmo jogo em plataformas diferentes.
- Use o nome de `chosenPlatform` quando disponível e recorra a `platform` nas entradas antigas. Exiba `PC` e `STEAM` como **Steam**, `SWITCH` legado como **Nintendo Switch** e `N64` legado como **Nintendo 64**. Mostre a capa padrão quando a URL estiver ausente ou quando a imagem falhar.

## Busca na biblioteca e inclusão de jogos

- Abra **Minha biblioteca** por padrão. Combine título parcial, status e plataforma sobre cada entrada recebida de `GET /library`. Use a lista completa de status e as plataformas presentes na biblioteca. Preserve os filtros na troca de visão e ao recarregar a lista após uma inclusão. Ofereça **Limpar filtros** e diferencie uma lista filtrada sem resultados de uma biblioteca vazia.
- Combine os filtros com **Ordenar por** e **Ordem**. Comece em **Ordem de adição**, da entrada mais recente para a mais antiga, usando o `id` de cada entrada. Ofereça também **Título**, em ordem alfabética, e **Status**, na sequência Nunca jogado, Backlog, Jogando, Zerado e 100%. Permita inverter cada ordem e dê prioridade à entrada mais recente em empates de título ou status.
- Em **Adicionar novo jogo**, use um campo de título. Busque no catálogo local primeiro. Se a lista vier vazia, busque automaticamente na IGDB com o mesmo termo. Se houver opções locais, ofereça **Buscar também na IGDB**. Identifique a origem de cada grupo de resultados.
- Ofereça **Cadastrar manualmente** quando as buscas terminarem sem resultados. Quando houver opções e o usuário já tiver consultado a IGDB, ofereça **Não encontrei o jogo que procuro**. Em caso de falha, mostre o erro e ofereça nova tentativa ou cadastro manual.
- Abra o formulário manual com o título já preenchido e editável. Verifique o título final com `GET /games/exact`. Havendo correspondências, permita escolher **Usar jogo existente** para um registro específico ou **Criar outro registro mesmo assim**. Ao reutilizar, mantenha o status selecionado e preserve a plataforma se for elegível para o jogo escolhido.
- Após confirmar a inclusão, limpe a busca e o formulário, volte para **Minha biblioteca** e atualize a lista. Mostre a confirmação temporária acima dos controles e preserve os filtros e a ordenação selecionados.

## Implementação na Entrega 2

Faça a base visual no primeiro commit da branch `feature/library-crud-frontend`. Aplique as regras de cards e badges no commit de listagem e use os mesmos estilos nos commits de cadastro, alteração de status e remoção.

| Etapa | Comportamento a revisar |
| --- | --- |
| Listar | Preserve carregamento, biblioteca vazia, erro com nova tentativa e sessão expirada. Mostre título, plataforma e status para cada entrada de `GET /library`. |
| Buscar | Diferencie carregamento, resultados vazios e falha da API. Deixe a seleção visível e permita trocar ou limpar o jogo pelo teclado. |
| Cadastrar | Permita buscar ou cadastrar o título no catálogo e associar o `gameId` à plataforma e ao status. Preserve os dados preenchidos quando houver erro ou duplicidade. Bloqueie o reenvio durante a gravação. |
| Alterar status | Use o ID da entrada e atualize o rótulo e a cor após a confirmação da API. Em caso de falha, mantenha o status anterior e mostre a mensagem. |
| Remover | Confirme título e plataforma. Retire a entrada após a confirmação da API. Em caso de falha, mantenha o item e mostre a mensagem. |

Use o [contrato da API](api.md) para detalhes de rotas e respostas. O `PATCH` e o `DELETE` da biblioteca confirmam a operação com `204` e corpo vazio. Aplique à listagem e às mutações o mesmo fluxo de sessão expirada em `401`.

## Checklist de revisão

- [ ] Login, cadastro e biblioteca usam os tokens, as fontes e os pesos definidos. Foco, hover, erros e carregamento são distinguíveis.
- [ ] Os cinco status correspondem aos valores da API e usam os rótulos, classes, cores e opacidades especificados. O contraste foi conferido sobre o fundo renderizado.
- [ ] Em tela ampla, a 320 px e com zoom de 200%, teste títulos longos, nomes sem espaços, duas plataformas para o mesmo jogo e listas com zero, uma e várias entradas. Controles e mensagens seguem legíveis e alcançáveis, sem rolagem horizontal da página.
- [ ] Com teclado e movimento reduzido ativado, valide o foco, a leitura das mensagens e o acesso ao título completo. Em tela de toque, confirme que ações e informações essenciais também estão disponíveis.
- [ ] Com Express e PostgreSQL, cadastre Hades no Switch e na Steam na mesma conta. Confira persistência após recarregar, erro de duplicidade e o efeito de alterar ou remover somente a entrada do Switch. Em outra conta, confira que a biblioteca mostra apenas suas próprias entradas.
- [ ] `npm --prefix frontend run lint` e `npm --prefix frontend run build` passam.

## Manutenção

Ao atualizar o design, revise a seção correspondente e acrescente uma linha ao histórico com o que mudou, o motivo e a validação esperada. Referencie a issue ou o PR quando houver.

| Data | Mudança |
| --- | --- |
| 2026-12-10 | Especificação inicial da Entrega 2. Define a paleta, a tipografia, os status, o movimento e os critérios de revisão do frontend. |
| 2026-12-10 | Base visual aplicada ao login, ao cadastro e à biblioteca. O contorno dos campos reforça a distinção entre controles e superfícies. Validar com teclado, a 320 px e com zoom de 200%. |
| 2026-12-10 | Listagem com um card por entrada e indicadores para os cinco status. Títulos que excedem duas linhas podem ser expandidos. Validar com o mesmo jogo em duas plataformas e títulos longos. |
| 2026-12-11 | Busca no catálogo local com seleção por título. Validar termos vazios, busca sem resultados, falha de comunicação e seleção por teclado. |
| 2026-12-11 | Cadastro na biblioteca com plataforma livre e escolha de status. Validar duplicidade, preservação do formulário e nova tentativa após criação do título no catálogo. |
| 2026-12-11 | Alteração de status no card pelo ID da entrada. Conferir a atualização após `204` e a preservação do status em caso de falha. |
| 2026-12-11 | Remoção no card com confirmação do título e da plataforma. Conferir que cancelar preserva a entrada e que remover uma plataforma preserva as demais. |
| 2026-12-11 | Busca local e na IGDB com opções de plataforma por jogo. Conferir os resultados com e sem plataformas elegíveis e, após recarregar, a capa e o nome da plataforma nos cards. |
| 2026-12-13 | Filtros combináveis na biblioteca, busca local seguida da IGDB e verificação do título final no cadastro manual. Testar as duas visões, o reaproveitamento e a criação intencional de um homônimo. |
| 2026-12-13 | Retorno à biblioteca após inclusão e ordenação por adição, título ou status. Conferir o formulário limpo ao reabrir e testar o efeito de inverter a ordem com filtros ativos. |

Referências de design da especificação inicial · `performance-cheatsheet.md`, `ui-cheatsheet.md`, `emil-design-eng`, `remove-animations` e `break-ui`.
