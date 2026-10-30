# CLAUDE.md

Este arquivo fornece orientações ao Claude Code (claude.ai/code) ao trabalhar com o código deste repositório.

## O que é este projeto

Uma aplicação CodeIgniter 4 (PHP) que funciona como **frontend web / BFF (backend-for-frontend)** do "Sax" — um sistema estilo ERP em português (vendas, compras, financeiro, PPCP/planejamento de produção, produtos, gerenciamento de projetos). Ela praticamente não tem banco de dados próprio; quase todos os dados de negócio vivem por trás de uma API REST externa, e esta aplicação atua como proxy para ela.

## Comandos

- Instalar dependências PHP: `composer install`
- Rodar testes: `composer test` (chama o `phpunit`); para rodar um único teste: `vendor/bin/phpunit --filter testMethodName tests/path/to/FileTest.php`
- Servidor de desenvolvimento local: `php spark serve` (CLI nativo do CodeIgniter, ver `spark` na raiz do repositório)
- Não há build de JS / package.json — o JS de frontend em `public/dist/js` é escrito à mão como módulos ES, carregado diretamente via `<script type="module">`, sem bundler/transpiler neste repositório.

## Configuração de ambiente

Copie `.env-example` para `.env`. Configurações principais:
- `API_URL` — URL base da API REST externa para a qual esta aplicação faz proxy de quase tudo (ex.: `http://localhost:3000`).
- `API_TOKEN` — valor estático do header `token-api-sax` enviado em toda requisição repassada (além do token de sessão de cada usuário).
- Uma só instalação atende todas as empresas (padrão): o login começa pelo CNPJ e `API_TOKEN` não é enviado. `MULTI_EMPRESA = N` volta ao banco único (legado, será removido). `API_URL_PUBLICA` — endereço da API visto pelo navegador, quando diferente de `API_URL`.

### Várias empresas na mesma instalação

`app/Helpers/Empresa_helper.php` (carregado por `app/Common.php`) concentra a empresa do login: o CNPJ é conferido na API (`Auth::empresa` → `POST /auth/empresa`) e guardado no navegador (cookie `saxweb_empresa`, com "Trocar empresa" na tela de login); depois do login a empresa fica na sessão (`empresa`: cnpj, nome, prefixo) e o `AuthFilter` exige que ela exista. Regras:
- URL da API sempre por `api_url_empresa()` (servidor) ou `api_url_empresa(true)` (navegador) — ela já leva `/cnpj/<cnpj>`, que a API usa para saber a empresa (vale para `<img src>` de fotos e links). Nunca `getenv('API_URL')` direto nem URL fixa no JS: o JS usa `api_url`/`headers` de `public/dist/js/api_config.js`, preenchidos por `window.SAX_API` (injetado em `admin_template.php` e `modulos/index.php`).
- Cliente com servidor próprio (`url_node` na Xkey, temporário): a consulta do CNPJ devolve a URL e o token da API dele, guardados com o CNPJ e consultados de novo a cada login; `api_url_empresa()` e `api_token()` passam a devolver essa API (sem `/cnpj/`) e esse token.
- Recurso feito para uma empresa: `empresa_recurso('nome')` com a lista em `app/Config/Empresas.php` (nunca `getenv('SCHEMA') == '...'`).
- Arquivos gravados pelo front: subpasta `empresa_pasta()` (ex.: `writable/uploads/<prefixo>/`).
- Rotas novas de `auth/*` acessadas sem login entram nas exceções dos filtros globais `auth` e `modulo` em `app/Config/Filters.php`.

## Arquitetura

### Esta aplicação é um proxy fino sobre uma API externa

Existem apenas dois Models de CI (`app/Models/Modulo.php`, `app/Models/UploadModel.php`) — não é uma aplicação CI4 CRUD típica apoiada em banco de dados local. Em vez disso:

1. **Login** (`app/Controllers/Auth.php::check`) faz POST das credenciais para o endpoint `auth` da API externa, recebe um `token` e o armazena na sessão do CI (`session()->set('token', ...)`) junto com `user_data` (permissões, `marcas` e `fornecedores` aos quais o usuário tem acesso).
2. **Toda chamada de dados subsequente** passa por `app/Controllers/API.php::request`, um proxy genérico: o JS do frontend faz POST de `{ method, url, params }` em JSON para `/api/request`, o controller repassa para `API_URL` + esse caminho usando o cliente CURLRequest do CodeIgniter, injetando os headers `token-api-sax` e `x-access-token` (token do usuário) via `curl_opts()` em `app/Helpers/Curl_helper.php`, e retorna o corpo JSON tal como recebido.
3. Os controllers de página (ex.: `app/Controllers/General/Clients.php`) basicamente montam o `$context` (título da página, listas de CSS/JS) e renderizam uma View; raramente lidam com dados diretamente. A busca/mutação real de dados acontece no client-side via `public/dist/js/**` chamando o proxy genérico da API.

### Convenção de chamadas do JS de frontend

`public/dist/js/helpers/api/{get,get_id,post,put,delete}.js` são os wrappers canônicos em torno do proxy `/api/request` (em alguns pontos chamando endpoints do `api.php` diretamente via `fetch`). A lógica específica de cada página fica em `public/dist/js/<módulo>/<entidade>/{index,create,edit,view}.js`, espelhando a estrutura de `app/Views/<módulo>/<entidade>/` e das rotas. Ao adicionar uma nova página de entidade, siga a pasta irmã existente como modelo (controller + view + arquivo JS correspondente) em vez de inventar um padrão novo.

### Helpers de construção de parâmetros

`app/Helpers/Params_helper.php` contém funções `gen_*_params_api()` (ex.: `gen_products_params_api`, `gen_sales_params_api`, `gen_dashboard_params_api`) que traduzem `$_POST` (filtros estilo DataTables, intervalos de data) mais `marcas`/`fornecedores` escopados por sessão para o formato de query params da API externa (nomes de campo em português como `data_cadastro_inicio`, `situacao`, `marca_id`). Use/estenda essas funções em vez de montar arrays de parâmetros ad hoc ao adicionar endpoints de listagem com filtros.

### Rotas

`app/Config/Routes.php` é a fonte da verdade — o auto-routing está habilitado, mas a maioria das rotas é explícita. Dois grupos de rotas controlam acesso via filtros:
- `filter => 'auth'` — exige `session()->has('logged_in')` (`app/Filters/AuthFilter.php`); envolve quase toda a aplicação.
- `filter => ['auth','modulo']` — exige adicionalmente um `modulo` selecionado na sessão (`app/Filters/ModuloFilter.php`); é o grupo onde vive a maioria das rotas de funcionalidades.
- `filter => 'logged'` em `/auth` redireciona usuários já logados para fora da página de login.

Os módulos mapeiam para IDs numéricos tratados em `app/Controllers/Modulos.php` (1=Vendas, 2=Compras, 3=Financeiro, 9=PPCP, 11=Parâmetros, 7=Gerenciamento de Projetos), cada um redirecionando para o dashboard daquele módulo. Os controllers em `app/Controllers/{Financial,General,Ppcp,Project,Purchase,Sales,Param}/` são namespaced conforme a opção `namespace` do respectivo grupo de rotas em `Routes.php` — note que as rotas referenciam `App\Controllers\Sales\Dashboard` etc., então um novo controller precisa ficar na subpasta/namespace correspondente.

### Permissões

`app/Helpers/Permission_helper.php::has_permission($code)` verifica o array `user_data.permissoes` do usuário logado na sessão (totalmente ignorado se `user_data.supervisor === 'S'`). Os códigos de permissão têm formato tipo `'001.01'`. Use essa função em controllers/views para controlar a UI, alinhado ao que a API externa já garante no lado do servidor. O mesmo helper (incluído por `app/Common.php`, sem outra cópia) tem `aviso_permissao()`, `bloqueio_permissao()` e `sem_permissao()` — ver a regra de Permissões em "Padrão visual de telas".

### `AutoPathFilter` (pós-processamento de resposta)

`app/Filters/AutoPathFilter.php` roda no `after` de toda resposta HTML/JSON e reescreve URLs de assets/base no corpo da resposta para lidar com o deploy da aplicação em uma subpasta arbitrária (hospedagem multi-tenant por subpasta, ex.: `/rjtubos/`) e para forçar HTTPS em produção permitindo HTTP em localhost. Se URLs de assets parecerem "duplicadas" ou quebrarem em um deploy com subpasta, esse filtro — e sua allowlist fixa `$folders` — é o lugar a verificar.

### Upload de arquivos e planilhas

- `app/Controllers/Upload.php` + `app/Models/UploadModel.php` cuidam de upload de arquivos.
- `phpoffice/phpspreadsheet` é usado para importação/exportação de Excel (ex.: exportações das listagens via `App\Libraries\Exportacao`); `app/Helpers/Excel_helper.php` dá suporte a isso. `modelo_planilha_emplacamento.XLSX` na raiz do repositório é uma planilha modelo.
- `dompdf/dompdf` está disponível para geração de PDF.

### Views

Views PHP renderizadas no servidor em `app/Views/`, organizadas por módulo (`financial/`, `general/`, `purchase/`, `sales/`, `ppcp/`, `param/`, `project/`). `app/Views/templates/`, `header.php`, `footer.php` fornecem o layout compartilhado; `app/Views/includes/modals/` contém partials de modal reutilizáveis. Formulários multi-etapa antigos (ex.: ordens de serviço de vendas) usam um padrão de subpasta `steps/` com `contents/` e `labels/` — veja `app/Views/sales/steps/`.

### Padrão visual de telas (obrigatório para telas novas e telas refeitas)

Toda tela nova de listagem ou cadastro deve seguir o padrão de **Cadastros > Fornecedores**, que é a implementação de referência — copie a estrutura dela em vez de criar um layout novo:

- Listagem: `app/Views/general/providers/index.php` + `public/dist/js/general/providers/index.js` + `public/dist/js/general/providers/utils/listagem.js`
- Cadastro (criar/editar/visualizar): `app/Views/general/providers/form.php` + `public/dist/js/general/providers/form/principal.js` (os arquivos `create.js`, `edit.js` e `view.js` só chamam `iniciarFormulario(modo)`)

O CSS do padrão fica em `public/dist/css/telas.css`, carregado por `admin_template.php` em todas as páginas. **Não crie `<style>` próprio** para cabeçalho, filtros, grid, formulário ou barra de ações; use as classes abaixo e só acrescente CSS específico quando a tela tiver algo realmente exclusivo.

| Elemento | Classes / regra |
|---|---|
| Página | `<div class="content tela">` envolvendo o conteúdo |
| Cabeçalho | `.tela-cabecalho` com `<h1>` e as ações principais em `.tela-acoes`: botão "Ajuda" primeiro (`<?= botao_ajuda('slug-do-post', 'o cadastro de …') ?>`), menu "Exportar" (XLSX, CSV e relatório em PDF) e botão primário "Novo …" à direita |
| Filtros da listagem | Na própria tela (sem modal "Filtro F8"): `.tela-filtros` em grid; o campo de busca ocupa `.filtro-largo` com `.campo-busca-icone`; abaixo, `.tela-resumo` com a contagem e os filtros ativos |
| Colunas da grid | **Obrigatório em toda listagem nova ou refeita**: botão "Colunas" (`#btnColunasGrid`, ícone `fa-columns`) em `.filtro-botoes`, que abre `abrirSeletorColunas({...})` de `public/dist/js/helpers/colunas_grid.js` (cada usuário marca as colunas, muda a ordem e tem "Restaurar padrão"); a grid é montada a partir de `colunasEscolhidas()` e recriada ao aplicar. Referência: Produtos (`general/products/utils/listagem.js`) |
| Filtro avançado | **Obrigatório em toda listagem nova ou refeita**: botão "Filtro avançado" + menu "Filtros salvos" em `.filtro-botoes` na barra de filtros, painel `#painel_filtro_avancado.filtro-avancado` e etiquetas `#etiquetas_filtro_avancado.fa-etiquetas` abaixo, via `criarFiltroAvancado({...})` de `public/dist/js/helpers/filtro_avancado.js` (select2 carregado pelo controller). Referência: Produtos (`general/products`) |
| Grid | `<table class="table grid-padrao">`: zebrado, borda entre registros, hover e seleção já prontos. Célula principal com `.grid-titulo` (nome em destaque) + `.grid-subtitulo` (informação secundária); documentos, códigos e valores com `.grid-numero`. Textos da grid com `language: IDIOMA_DATATABLE` de `public/dist/js/helpers/datatable_idioma.js` (nunca o arquivo de tradução do CDN, que quando falha deixa a grid em inglês). **Primeira coluna sempre com caixa de seleção** para seleção múltipla (inclusive "marcar todos" no cabeçalho), mesmo que a tela ainda não tenha ação em lote: plugin `datatables-checkboxes` carregado pelo controller, coluna 0 com o código do registro e `checkboxes: { selectRow: true }`, `select: { style: "multi", selector: "td:first-child" }`, o clique na linha ignorando `td:first-child`, e os selecionados lidos com `tabela.column(0).checkboxes.selected()` (valem para remover, ações em lote e relatórios dos selecionados) |
| Formulário | Página única (sem abas): primeiro os cards dos dados essenciais; dados complementares em `.secoes-recolhiveis` (cards recolhíveis); obrigatórios com `label.obrigatorio`; dicas em `.ajuda`; mensagens de campo em `.campo-alerta` |
| Ações | `.barra-acoes` fixa no rodapé: "Cancelar" + "Salvar" (criar/editar) ou "Voltar" + "Editar" (visualizar) |
| Modal de busca | `abrirBusca({...})` de `public/dist/js/helpers/modal_busca.js` (um único modal criado na hora — não declare `<div class="modal">` de listagem na view). Exemplos de configuração em `public/dist/js/general/providers/form/buscas.js` |
| Histórico | Seção recolhível "Histórico de alterações" nas telas de visualização/edição: `<?= $this->include('includes/historico_alteracoes') ?>` dentro de `.secoes-recolhiveis` + `iniciarHistorico({ tabela, registroId })` de `public/dist/js/helpers/historico.js`. Só aparece para quem tem a permissão de Parâmetros > Log de usuário (`065.01`): o include já confere `has_permission('065.01')` e a API (`GET /log_alteracao`) responde 403 sem ela |

Comportamento esperado:

- **Listagem**: filtros atualizam a grid ao digitar/trocar (com debounce), ficam salvos em `sessionStorage` ao voltar para a tela, e um botão "Limpar" restaura o padrão. Clique na linha abre o registro; a caixa de seleção da primeira coluna marca vários registros (botões que agem sobre eles mostram a quantidade, ex.: "Remover (3)"; relatórios por registro usam os selecionados ou, sem seleção, os filtrados, com limite por vez — referência: "Análise de compras" em Compras > Orçamentos, até 10); remoção dos selecionados fica na grid e é tudo ou nada: se algum selecionado estiver em uso, **nenhum é excluído** e a API responde 409 listando os registros que impedem a exclusão e o que os usa (o usuário desmarca esses e exclui os demais, ou inativa). **Exportação é obrigatória em toda tela de listagem nova ou refeita, qualquer que seja o tamanho da tabela**: menu "Exportar" no cabeçalho com XLSX, CSV e relatório em PDF, gerados no servidor (PhpSpreadsheet/Dompdf) com **todos** os registros dos filtros e da ordem atuais — nunca use os botões de exportação do DataTables em grids `serverSide`, que exportam só a página visível. Use `App\Libraries\Exportacao` (`csv()`, `xlsx()` e `pdf()`): o PDF usa o modelo `app/Views/includes/relatorio_pdf.php`, com cabeçalho com logo e dados da empresa (`GET /empresa/:id/logo`), título, emissão, usuário, total, filtros aplicados e numeração de páginas. Referência: `Status::exportar()` (Fornecedores tem um relatório próprio em `general/providers/relatorio_pdf.php`). Exiba o que identifica o registro para o usuário (ex.: nome fantasia em destaque com a razão social abaixo, documento, cidade/UF, telefone, situação em badge); evite colunas técnicas ou fiscais na listagem. Oculte valores de preenchimento (telefones `(00)0000-0000`/`(  )    -`, nomes só com símbolos).
- **Filtro avançado (obrigatório em toda listagem nova ou refeita)**: o usuário monta condições com **qualquer campo útil do cadastro, inclusive os que não aparecem na grid** (campo → comparação conforme o tipo → valor), em grupos "todas"/"qualquer uma" (até 3 níveis), vê a contagem antes de aplicar, e pode salvar o filtro só para si ou para todos (só o dono ou supervisor altera/exclui; condição com "perguntar ao usar" pede o valor ao aplicar). Na API: catálogo de campos da tela num módulo próprio (ex.: `api/controllers/compra/produto_filtros.js` — `CAMPOS` com rótulo, assunto, tipo `texto|numero|data|lista|sn` e expressão SQL; `permissaoDosCampos` para campos restritos, ex. custos com 009.11; `catalogo()` em `GET /<recurso>/.../filtros` com opções das listas e filtros prontos), a listagem aceita `avancado` (JSON, compilado por `utils/filtro_avancado.js`, 422 se inválido) e `somente_total=1` para a contagem, e a tela é registrada em `TELAS` de `api/controllers/geral/filtro_salvo.js` (filtros salvos na tabela `filtro_salvo`, `api/script_filtro_salvo.sql`). No front, o filtro entra nos parâmetros da grid, no `sessionStorage`, no "Limpar" e na exportação (`avancado` + `avancado_texto` repassados pelo controller e descritos nos filtros do relatório). Nunca monte SQL com o que vem da tela fora do catálogo.
- **Colunas da grid escolhidas pelo usuário (obrigatório em toda listagem nova ou refeita)**: a API tem o catálogo das colunas possíveis da tela (ex.: `COLUNAS` em `api/controllers/compra/produto_filtros.js`: rótulo, assunto, tipo `texto|numero|quantidade|moeda|data|sn` ou um tipo próprio da tela, `padrao` para as colunas que aparecem de início — é o registro do padrão usado pelo "Restaurar padrão" —, `fixa` para as que não podem sair, `permissao` para colunas restritas, `dado` para campos que a listagem já devolve ou `sql` para expressões acrescentadas só quando escolhidas). A listagem aceita `colunas=a,b,c` (validadas por `utils/colunas_grid.js`, devolvidas como `col_<chave>` e ordenáveis) e a tela é registrada em `TELAS` de `api/controllers/geral/grid_preferencia.js` (`GET/PUT/DELETE /grid_preferencia/:tela`; a escolha de cada usuário fica em `configuracao_grid_usuario` do banco público com `FORMULARIO = 'SAXWEB:<tela>'`, sem tabela nova). A exportação XLSX/CSV segue as colunas e a ordem da grid do usuário (o PDF mantém o layout do relatório).
- **Campos novos e revisões de listagem**: em toda alteração ou revisão de uma tela de listagem (inclusive quando um recurso novo cria ou muda um campo do cadastro), verifique campo a campo se ele deve ficar disponível **como coluna da grid** (catálogo `COLUNAS`) e **no filtro avançado** (catálogo `CAMPOS`), com as mesmas permissões, e atualize os dois catálogos juntos — para que colunas e filtros não fiquem defasados em relação ao cadastro.
- **Formulário**: um único módulo JS para os três modos; checkboxes lidos com `.is(":checked")` (nunca `.val()`); validação que lista todos os campos pendentes numa única mensagem e foca o primeiro; erro de API mantém os dados na tela; redirecionamentos com `window.base_url` (nunca caminho absoluto `/general/...`); aviso de alterações não salvas ao sair. **Textos aceitam maiúsculas e minúsculas como o usuário digitou**: não force maiúsculas (nem `text-uppercase`/`toUpperCase()` no front, nem `toUpperCase()`/`UPPER()` ao gravar na API); a exceção são flags de uma letra (S/N, E/S...) e códigos padronizados (placa de veículo, UF, código de banco). Verificações de duplicidade não diferenciam maiúsculas de minúsculas. Consultas externas (Receita, CEP) só preenchem campos vazios, exceto quando o usuário pede explicitamente.
- **Celular**: tudo deve funcionar a partir de ~390px sem rolagem lateral — filtros em duas colunas, grid responsiva do DataTables, barra de ações com botões grandes. Teste nas larguras de desktop, tablet e celular antes de concluir.
- **Modais de busca**: abrem com o foco no campo de busca e atualizam ao digitar; cada resultado é um cartão com título em destaque, linha secundária e detalhes que ajudam a escolher (documento, cidade/UF, telefone, período, parcelas etc.) — nunca uma tabela com colunas técnicas. Listas grandes (clientes, fornecedores, projetos) mostram os mais recentes sem busca (`ordem`) e ordem alfabética durante a busca (`ordemBusca`); listas pequenas (bancos, CNAE, formas de pagamento) ficam em ordem alfabética. Use `aoLimpar` + `temValor` para oferecer "Remover seleção". O texto gravado no campo deve ter o mesmo formato usado ao carregar o registro salvo. Antes de usar um endpoint, confira se a busca por texto e o total funcionam na API (vários endpoints ignoravam o texto ou contavam errado).
- **Permissões**: use os códigos de Parâmetros > Colaboradores > Configurar Permissões (tabela `permissoes_funcoes`, ex.: `002.01` Consultar, `.02` Novo, `.03` Alterar, `.04` Excluir, `.05` Relatórios) nos dois lados. No front, **a falta de permissão nunca oculta nada** (menu, card, atalho, botão de cabeçalho, de grid ou da barra de ações; a única exceção é a seção "Histórico de alterações", que segue a permissão `065.01` do Log de usuário e não aparece sem ela): o item continua visível e o clique mostra o Swal "Acesso Negado" com o caminho e o código a liberar, via `bloqueio_permissao('002.02')` no `<a>`/`<button>` (em grids montadas no JS, `bloqueio_permissao('002.03', 'data-aviso-alterar')` no `.tela` + `linkPermitido()` de `public/dist/js/helpers/permissao.js`); cada método do controller barra o acesso direto com `sem_permissao()` ou com `aviso_permissao()` no flash `error_permissao`. Cadastre o grupo da tela (caminho conferido em `permissoes_item`) em `permissoes_grupos()` de `app/Helpers/Permission_helper.php` — é a fonte única das mensagens. Na API, `helper.verificarPermissao()` no controller antes de gravar/excluir, respondendo 403 com o caminho da permissão. Restrições de visualização (ex.: "Visual. forn. tipo ...") são aplicadas na API, para valer em qualquer tela. Não bloqueie na API a consulta (`GET`) usada por modais de busca de outras telas. Referência: `Providers::semPermissao()` e `api/controllers/compra/fornecedor.js`. **Supervisor (`SUPERVISOR = 'S'`) e usuário de acesso restrito (quem entra pelo "Acesso restrito" da tela de login, token com `restrito: true`) têm acesso total, mesmo sem permissões vinculadas**: o middleware `verificarjwt` resolve `req.supervisor`/`req.restrito` e `helper.verificarPermissao()` os libera pelo contexto da requisição (`utils/contexto_requisicao.js`) — não compare `supervisor` direto com `=== 'S'`, use `helper.ehSupervisor()` / `eh_supervisor()`. **A API é a fonte da permissão**: `has_permission()` consulta `GET /auth/acesso` (permissões vigentes + supervisor + restrito) uma vez por página (se a API falhar, valem os dados do login), então liberar ou retirar uma permissão vale na próxima página, sem novo login; e toda gravação (`POST`/`PUT`/`DELETE` e ações como o Open Finance) confere a permissão na API, nunca só no front. Para a tela exibir o aviso da API (403 com o caminho, 409 com os vínculos, 422 com os campos), grave com `api_requisicao()` + `avisarErroApi()` de `public/dist/js/helpers/api/requisicao.js` — os helpers `api_put`/`api_delete` devolvem só `HTTP error: <status>`. Registro com movimento ou vínculo não é excluído: a API responde 409 e o caminho é inativar. **Tela sem permissão no catálogo**: crie os códigos na faixa reservada ao SAX Web, **a partir de 1000** (o desktop usa até 718; já existem 1000 - Motoristas, 1001 - Caixas / Carrinhos, 1002 - Categorias, 1003 - Unidades de medida, 1004 - Status, 1005 - Modelos de DRE e 1006 - Variáveis de DRE; antes de criar um código novo, confira se o desktop já tem um item para a função, como 120 para a Conciliação e 149 para o DRE), com um script SQL na API que inclui o item em `permissoes_item` (ao lado de um item do mesmo menu, achado pelo `opcao`) e as funções em `permissoes_funcoes` (`ITEM_CODIGO` de 4 caracteres, `NUMERO_LINHA_ARQUIVO` nulo). O catálogo não é recarregado pelo desktop. Referência: `api/script_motoristas_caixas_permissoes.sql`.
- **Log de auditoria (obrigatório em toda tela nova ou refeita)**: toda inclusão, alteração e exclusão feita pelo usuário precisa ser registrada pela API com `utils/auditoria.js` (`auditoria.registrar(req, { tabela, entidade, registroId, acao, antes, depois, rotulos })`), que grava quem, quando, IP e o que mudou campo a campo em `${DB_PREFIX}_xlog.log_alteracao` e um resumo na tabela `log` do desktop. Leia o registro **antes** de gravar para ter o "antes", passe rótulos iguais aos da tela e mostre o histórico na tela do registro (linha "Histórico" da tabela acima). Referências: `api/controllers/compra/fornecedor.js` e `api/controllers/vendas/status.js`. Inclua também a tabela do cadastro em `App\Controllers\Param\UserLog::CADASTROS` (nome e tela do registro) para ela aparecer em **Parâmetros > Log de usuário**, a consulta centralizada de todas as alterações (permissão 065 - Monitoramento de usuários).
- **Ajuda / post na wiki (obrigatório em toda tela nova ou refeita)**: cada tela ganha um post na wiki (WordPress em https://www.xkeysti.com.br/wiki/wp-admin/) que explica o funcionamento para quem cadastra ou edita, e o botão "Ajuda" no cabeçalho da listagem abre esse post em outra aba, via `botao_ajuda($slug, $assunto)` de `app/Helpers/Ajuda_helper.php` (carregado por `app/Common.php`; nunca escreva o link à mão). O post segue o modelo "SAX Web: cadastro de unidades de medida" (`/wiki/saxweb-cadastro-de-unidades-de-medida/`):
  - título `SAX Web: <nome da tela>` e slug `saxweb-<nome-da-tela>`, igual ao passado para `botao_ajuda()`; categoria SAXWEB mais a do módulo (ex.: Compra / Estoque, Financeiro, Venda / Faturamento);
  - seções: introdução com "Onde fica" (caminho do menu), Listagem (filtros, colunas, exportar), Cadastrar (tabela campo → para que serve), Consultar e alterar (com o histórico), **Pontos de atenção** (o que gera dúvida: regras de unicidade, exclusão bloqueada por uso e o caminho de inativar, efeitos em outros cadastros, campos fiscais, permissões com o caminho de liberação) e No celular;
  - prints reais das telas (listagem, filtros, menu Exportar, formulário, mensagens de validação e de bloqueio, visualização com histórico, celular), com texto alternativo e legenda, **sempre com dados fictícios gerados para o print — nunca com os dados da base de testes** (que são cópia de dados de clientes): capture no ambiente de demonstração (bancos `demo_*`, ver "Ambiente de demonstração para prints" abaixo), cadastrando nele o que a tela precisar mostrar; nada de dados pessoais reais, nem trocados no DOM;
  - texto em pt-BR para o usuário final, sem nomes técnicos de tabela, endpoint ou código-fonte;
  - confira que o que o post afirma é o comportamento real da tela e da API antes de publicar.
  - **revisão do post a cada atualização**: sempre que uma tela ou recurso for alterado (campo, coluna, filtro, regra, permissão, mensagem, comportamento ou layout), revise o post daquela tela na mesma entrega — texto, tabelas de campos, Pontos de atenção e os prints que mudaram (de novo com dados fictícios do demo) — e confira o post deslogado; se a tela ainda não tem post, crie-o. Vale também para os posts do aplicativo;
  - o post precisa ficar **público**: a wiki usa o plugin WP-Members, que restringe por padrão os posts criados fora do editor (ex.: pela API REST) e mostra "You must be logged in". Marque "Unrestricted" no quadro "Post Restrito" ou use a ação em massa "Unrestrict" na lista de posts, e confira o post deslogado.
- **Post na wiki também para recursos do aplicativo** (Flutter, `/Users/rodneyfarias/saxweb-aplicativo`): toda tela ou recurso novo (ou refeito) do aplicativo ganha um post na wiki, com as mesmas regras acima (pt-BR para o usuário final, seções de introdução com "Onde fica" no menu do aplicativo, uso passo a passo, **Pontos de atenção** e permissões com o caminho de liberação, prints só com dados fictícios do ambiente demo, post público e conferido deslogado). Título `SAX App: <nome do recurso>` e slug `saxapp-<nome-do-recurso>`, categoria SAXWEB mais a do módulo. Prints da tela do celular: renderize as telas reais contra a API demo (ex.: teste de widget temporário com `HttpOverrides.global = null`, fontes Roboto e `matchesGoldenFile`, apagado depois) ou capture no aparelho logado no ambiente demo — nunca com dados de cliente. Quando o recurso também existir no SAX Web, cite o post do SAX Web e vice-versa.
- **Componentes compartilhados**: `public/dist/js/general/<entidade>/utils/datatable.js` costuma ser reutilizado como modal de busca por outras telas; não altere sua versão de modal ao refazer a listagem — crie um módulo próprio (`utils/listagem.js`).

Este padrão substitui o uso de abas e de formulários multi-etapa para cadastros novos; o padrão `steps/` descrito em "Views" continua valendo apenas para as telas que já o usam.

### Ambiente de demonstração para prints

Os prints dos posts da wiki usam **só dados fictícios**, nunca a base de testes (`engepad_*`, cópia de dados de cliente). O ambiente fica em `api/demo/` (ver o `README.md` de lá):

- `criar_bancos.sh` recria os bancos `demo_*` com a estrutura dos `engepad_*` e copia só catálogos públicos/técnicos (permissões, cidades, NCM, CFOP, bancos...); `gerar_dados.js` gera empresa, usuários e os registros de cada tela (pela própria API, para o histórico ter alterações reais).
- `subir.sh` sobe a API demo (porta 3030, `DB_PREFIX=demo`) e o front `saxweb-demo` (porta 8095); `sessao.sh <SID>` abre uma sessão de supervisor.
- Tela nova: acrescente ao `gerar_dados.js` os registros que ela precisa mostrar (inclusive os casos de bloqueio, como registro em uso) e rode de novo. No ambiente demo pode gravar e excluir à vontade para obter as mensagens reais.

### Revisão do banco de dados (obrigatória ao criar ou refazer telas)

Toda tela nova ou refeita inclui a revisão das tabelas que ela usa, apresentada ao usuário **antes** de qualquer alteração no banco ou na API:

- Levante a tabela principal e as tabelas de vínculo (model da API → tabela e banco `${DB_PREFIX}_principal`, `_publico` ou `_financeiro`) com `SHOW CREATE TABLE`.
- Verifique chave primária, chaves estrangeiras e a regra `ON DELETE`, índices nas colunas de busca e de vínculo e unicidade que evite registros repetidos.
- Meça, campo a campo, os vínculos preenchidos, zerados (`0`), nulos e órfãos (código que não existe na tabela de origem).
- Confira se o que o front envia é o que a API grava (nome dos campos e das listas vinculadas).

Cuidados:

- O SAX desktop usa o mesmo banco e grava `0` para "sem vínculo": não crie chave estrangeira nesses campos. Valide os códigos na API ao gravar (resposta 422 com a lista dos problemas).
- Mudanças de estrutura vão num script SQL na raiz da API, parametrizado com `${DB_PREFIX}` e com `USE` em cada seção (o MySQL 5.6 exige banco selecionado em `DELETE` com apelido). Exemplo: `script_vinculos_fornecedor.sql`.
- Faça backup das tabelas antes de aplicar no banco local e avise o impacto no desktop.

### Idioma

Responda sempre em português do Brasil: atualizações durante o trabalho, perguntas, resumos e tabelas finais, sem trechos em inglês.

Os textos de UI e a maioria dos nomes de campo de domínio estão em português (`pt-br`); `app/Language/en` e `app/Language/pt-br` existem para o i18n do CI4, mas a maior parte dos textos de negócio está fixa em português nas views/JS. Mantenha novos textos voltados ao usuário e nomes de parâmetros de API consistentes com a nomenclatura em português já existente (ex.: `situacao`, `data_cadastro`, `fornecedor`, `marca`).

Ao finalizar qualquer alteração em arquivos, sempre inclua ao final da sua resposta uma tabela de resumo contendo:
- Caminho do arquivo alterado
- Quantidade estimada de linhas adicionadas (+)
- Quantidade estimada de linhas removidas (-)
- Breve sumário da modificação