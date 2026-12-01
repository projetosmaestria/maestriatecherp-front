<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Alterações dinâmicas de clientes</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-alteracoes-dinamicas-de-clientes', 'as alterações dinâmicas de clientes') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Prévia da alteração (de → para)</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<?php
// Sem a permissão o campo continua na tela e o clique mostra o aviso; a API confere de novo ao gravar
$avisos = ['alterar' => '001.03', 'vendedor' => '001.14', 'rede' => '001.35', 'log' => '065.01'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
?>
<div class="content tela tela-alteracao-dinamica" <?= $atributosAvisos ?>>
    <div class="container-fluid">

        <!-- Passo 1: clientes -->
        <div class="card">
            <div class="card-header">
                <h3 class="card-title"><span class="badge badge-primary mr-2">1</span>Escolha os clientes</h3>
            </div>
            <div class="card-body pb-2">
                <form id="filtros-clientes" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome, fantasia, CPF/CNPJ, cidade ou código">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vendedor_id">Vendedor</label>
                        <select id="filtro_vendedor_id" class="form-control" <?= $ve_outros ? '' : 'disabled title="Você vê apenas os clientes da sua carteira"' ?>>
                            <option value=""><?= $ve_outros ? 'Todos' : 'Minha carteira' ?></option>
                            <?php if ($ve_outros): ?><option value="0">Sem vendedor</option><?php endif ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_rede_grupo_id">Rede/grupo</label>
                        <select id="filtro_rede_grupo_id" class="form-control">
                            <option value="">Todas</option>
                            <option value="0">Sem rede/grupo</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_estado">UF</label>
                        <select id="filtro_estado" class="form-control">
                            <option value="">Todas</option>
                            <?php foreach ($estados as $sigla => $nome): ?>
                                <option value="<?= esc($sigla) ?>"><?= esc($sigla) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_ativo">Situação</label>
                        <select id="filtro_ativo" class="form-control" data-segmentos>
                            <option value="S" selected>Ativos</option>
                            <option value="N">Inativos</option>
                            <option value="">Todos</option>
                        </select>
                    </div>
                    <?php // Compras pelas notas (regra única da API); sem a 477.01 (ou a 477.02, ver o controller) o filtro mostra o aviso e a API recusa ?>
                    <div class="form-group">
                        <label for="filtro_compras">Compras</label>
                        <select id="filtro_compras" class="form-control" <?= $aviso_compras ?>
                            title="Pelas notas fiscais de saída não canceladas das empresas liberadas para você">
                            <option value="">Todos</option>
                            <option value="nunca">Nunca compraram</option>
                            <option value="sem">Sem comprar há…</option>
                            <option value="compraram">Compraram nos últimos…</option>
                            <option value="apos">Compraram a partir de…</option>
                            <option value="nao_apos">Não compraram a partir de…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-curto d-none" id="grupo_compras_dias">
                        <label for="filtro_compras_dias">Dias</label>
                        <input type="number" id="filtro_compras_dias" class="form-control" min="1" max="36500" step="1" value="180" inputmode="numeric">
                    </div>
                    <div class="form-group d-none" id="grupo_compras_data">
                        <label for="filtro_compras_data">Data</label>
                        <input type="date" id="filtro_compras_data" class="form-control">
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do cliente (os mesmos filtros salvos da tela de clientes)">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
                <?php // Clientes vindos de outra tela (ex.: CRM e BI > Reativação de clientes): selecionados ou os filtros de lá ?>
                <div id="origem_filtro" class="fa-etiquetas d-none" aria-live="polite"></div>
            </div>
            <div class="card-body pt-0">
                <div id="grid-clientes-alteracao"></div>
                <fieldset class="ad-alcance mt-3">
                    <legend class="sr-only">Clientes que serão alterados</legend>
                    <div class="custom-control custom-radio">
                        <input type="radio" id="alcance_selecionados" name="alcance" value="selecionados" class="custom-control-input" checked>
                        <label class="custom-control-label" for="alcance_selecionados">Só os clientes marcados na grid <strong id="qtd_selecionados">(nenhum)</strong></label>
                    </div>
                    <div class="custom-control custom-radio">
                        <input type="radio" id="alcance_filtrados" name="alcance" value="filtrados" class="custom-control-input">
                        <label class="custom-control-label" for="alcance_filtrados">Todos os clientes filtrados <strong id="qtd_filtrados"></strong></label>
                    </div>
                    <p class="ajuda mb-0">Até 500 clientes por vez. Para mais, divida pelos filtros (vendedor, rede/grupo, UF...).</p>
                </fieldset>
            </div>
        </div>

        <!-- Passo 2: o que alterar -->
        <div class="card">
            <div class="card-header">
                <h3 class="card-title"><span class="badge badge-primary mr-2">2</span>O que alterar</h3>
            </div>
            <div class="card-body">
                <p class="ajuda">Marque um ou mais campos e escolha o novo valor. Os campos não marcados continuam como estão em cada cliente.</p>
                <div class="ad-campos">
                    <div class="ad-campo" data-campo="vendedor">
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input ad-marcar" id="marcar_vendedor">
                            <label class="custom-control-label" for="marcar_vendedor">Vendedor</label>
                        </div>
                        <div class="input-group">
                            <input type="text" id="novo_vendedor_texto" class="form-control" readonly placeholder="Escolha o novo vendedor" aria-label="Novo vendedor">
                            <input type="hidden" id="novo_vendedor">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary btn-buscar" data-busca="vendedor" title="Buscar vendedor"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                        <div class="custom-control custom-checkbox mt-1">
                            <input type="checkbox" class="custom-control-input ad-remover" id="remover_vendedor" data-campo="vendedor">
                            <label class="custom-control-label" for="remover_vendedor">Remover o vendedor (deixar sem vendedor)</label>
                        </div>
                        <small class="ajuda d-block">Só vendedores ativos. Grava o histórico de vendedores do cliente e a data de atribuição.</small>
                    </div>

                    <div class="ad-campo" data-campo="tabela">
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input ad-marcar" id="marcar_tabela">
                            <label class="custom-control-label" for="marcar_tabela">Tabela de preço padrão</label>
                        </div>
                        <div class="input-group">
                            <input type="text" id="nova_tabela_texto" class="form-control" readonly placeholder="Escolha a nova tabela de preço" aria-label="Nova tabela de preço">
                            <input type="hidden" id="nova_tabela">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary btn-buscar" data-busca="tabela" title="Buscar tabela de preço"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                        <small class="ajuda d-block">Só tabelas ativas. Ela passa a ser a padrão do cliente; as outras tabelas dele continuam liberadas.</small>
                    </div>

                    <div class="ad-campo" data-campo="rede">
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input ad-marcar" id="marcar_rede">
                            <label class="custom-control-label" for="marcar_rede">Rede/grupo</label>
                        </div>
                        <div class="input-group">
                            <input type="text" id="nova_rede_texto" class="form-control" readonly placeholder="Escolha a nova rede/grupo" aria-label="Nova rede/grupo">
                            <input type="hidden" id="nova_rede">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary btn-buscar" data-busca="rede" title="Buscar rede/grupo"><i class="fas fa-search"></i></button>
                            </div>
                        </div>
                        <div class="custom-control custom-checkbox mt-1">
                            <input type="checkbox" class="custom-control-input ad-remover" id="remover_rede" data-campo="rede">
                            <label class="custom-control-label" for="remover_rede">Remover a rede/grupo (deixar sem rede)</label>
                        </div>
                    </div>

                    <div class="ad-campo" data-campo="ativo">
                        <div class="custom-control custom-checkbox">
                            <input type="checkbox" class="custom-control-input ad-marcar" id="marcar_ativo">
                            <label class="custom-control-label" for="marcar_ativo">Situação</label>
                        </div>
                        <select id="novo_ativo" class="form-control" aria-label="Nova situação">
                            <option value="">Escolha a situação</option>
                            <option value="S">Ativo</option>
                            <option value="N">Inativo</option>
                        </select>
                    </div>
                </div>
            </div>
        </div>

        <!-- Passo 3: prévia -->
        <div class="card">
            <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                <h3 class="card-title"><span class="badge badge-primary mr-2">3</span>Prévia</h3>
                <button type="button" id="btnPrevia" class="btn btn-outline-primary ml-auto"><i class="fas fa-eye mr-1"></i> Ver prévia</button>
            </div>
            <div class="card-body">
                <div id="previa_vazia" class="text-muted">Escolha os clientes e o que alterar e clique em <strong>Ver prévia</strong> para conferir cliente a cliente o que vai mudar. Nada é gravado antes de você confirmar.</div>
                <div id="previa" class="d-none">
                    <div class="ad-resumo" id="previa_resumo" aria-live="polite"></div>
                    <div id="previa_rede"></div>
                    <div id="previa_bloqueados"></div>
                    <div class="custom-control custom-switch my-2">
                        <input type="checkbox" class="custom-control-input" id="previa_so_alterar">
                        <label class="custom-control-label" for="previa_so_alterar">Mostrar só os que serão alterados</label>
                    </div>
                    <div id="grid-previa"></div>
                </div>
            </div>
        </div>

        <!-- Barra de ações: fica fixa no rodapé enquanto a tela rola -->
        <div class="barra-acoes">
            <button type="button" id="btnRecomecar" class="btn btn-outline-secondary"><i class="fas fa-undo mr-1"></i> Recomeçar</button>
            <button type="button" id="btnEfetuar" class="btn btn-primary" disabled title="Veja a prévia antes de efetuar"><i class="fas fa-check mr-1"></i> Efetuar alteração</button>
        </div>
    </div>
</div>


<!-- Só o que é exclusivo desta tela (o restante vem de telas.css) -->
<style>
    /* Alteração dinâmica: só o que é exclusivo desta tela, nas cores do visual novo (telas_nova.css) */
    .tela-alteracao-dinamica .card-title .badge { font-size: .8rem; vertical-align: middle; }
    .ad-alcance { border-top: 1px solid var(--tn-borda); padding-top: .75rem; }
    .ad-campos { display: grid; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); gap: 1rem; }
    .ad-campo { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .75rem; }
    .ad-campo.ad-marcado { border-color: var(--tn-principal); box-shadow: 0 0 0 1px var(--tn-principal) inset; }
    .ad-campo > .custom-checkbox:first-child { margin-bottom: .5rem; font-weight: 600; }
    .ad-resumo { display: flex; flex-wrap: wrap; gap: .5rem; margin-bottom: .75rem; }
    .ad-resumo .ad-numero { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .4rem .75rem; min-width: 8rem; }
    .ad-resumo .ad-numero strong { display: block; font-size: 1.25rem; line-height: 1.2; }
    .ad-de { color: var(--tn-texto-3); text-decoration: line-through; }
    .ad-para { font-weight: 600; }
    .ad-lista-rede { max-height: 14rem; overflow-y: auto; margin: .5rem 0; padding-left: 1.1rem; }
    /* Detalhe da linha nos avisos amarelo/vermelho: o cinza do text-muted fica ilegível no fundo do alerta */
    .ad-lista-rede .ad-detalhe { opacity: .8; }
</style>

<?= $this->endSection() ?>
