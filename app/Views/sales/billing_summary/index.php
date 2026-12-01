<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// "Mais ações" (utils/acoes.js): sem a permissão o item aparece e o clique mostra o aviso; a tela de destino confere de novo
$avisosAcoes = ['ver-faturamento' => '033.01', 'ver-faturamentos' => '033.01', 'ver-cliente' => '001.01', 'ver-fornecedor' => '002.01', 'ver-produto' => '009.01'];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
?>

<style>
    /* Resumo de faturamentos: só o que é exclusivo desta tela (painel "Mais filtros", quadros, gráfico e rodapé da grid) */
    .rf-mais-filtros { border: 1px solid #e5e9f0; border-radius: 12px; padding: .75rem 1rem; margin-top: .75rem; background: #f8fafc; }
    body.tela-nova .tela .rf-mais-filtros .tela-filtros { align-items: flex-start; }
    .rf-nfe { display: flex; flex-wrap: wrap; gap: .25rem 1rem; padding-top: .35rem; }
    #rf_kpis { grid-template-columns: repeat(auto-fill, minmax(180px, 1fr)); }
    .rf-negativo { color: var(--tn-erro, #b91c1c); font-weight: 600; }
    #rf_tabela tfoot td { font-weight: 700; border-top: 2px solid var(--tn-principal, #375265); background: var(--tn-claro, #f3f6f9); }
    #rf_tabela td.rf-largo { min-width: 220px; }
    .rf-grafico-area { position: relative; height: 320px; }
    #rf_selecao { font-size: .85rem; margin: .25rem 0 .5rem; }
    @media (max-width: 576px) { #rf_kpis { grid-template-columns: 1fr 1fr; } #rf_tabela td.rf-largo { min-width: 0; } .rf-grafico-area { height: 260px; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Resumo de faturamentos</h1>
                <p>Totais das notas do período agrupados como você escolher: produtos, serviços, descontos, impostos, entradas e saídas.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-resumo-de-faturamentos', 'o resumo de faturamentos') ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar <span class="qtd-selecionados"></span>
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros (ou só as linhas marcadas)</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </header>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body pb-2">
                <form id="rf_filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group">
                        <label for="rf_agrupar">Agrupar por</label>
                        <select id="rf_agrupar" class="form-control"></select>
                    </div>
                    <div class="form-group">
                        <label for="rf_periodo">Data de saída / entrada</label>
                        <select id="rf_periodo" class="form-control">
                            <option value="mes">Este mês</option>
                            <option value="mes_anterior">Mês anterior</option>
                            <option value="ano">Este ano</option>
                            <option value="12meses">Últimos 12 meses</option>
                            <option value="personalizado">Personalizado…</option>
                        </select>
                    </div>
                    <div class="form-group filtro-largo d-none" id="rf_datas">
                        <label for="rf_data_inicial">De / até</label>
                        <div class="d-flex" style="gap:.4rem">
                            <input type="date" id="rf_data_inicial" class="form-control" aria-label="Data inicial">
                            <input type="date" id="rf_data_final" class="form-control" aria-label="Data final">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="rf_filial">Empresa</label>
                        <select id="rf_filial" class="form-control"><option value="">Todas as liberadas</option></select>
                    </div>
                    <div class="form-group">
                        <label for="rf_tipo_transacao">Tipo de transação</label>
                        <select id="rf_tipo_transacao" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="rf_ent_sai">Entradas e saídas</label>
                        <select id="rf_ent_sai" class="form-control" data-segmentos>
                            <?php foreach ($ent_sai as $valor => $nome): ?>
                                <option value="<?= $valor ?>" data-rotulo="<?= $valor === '' ? 'Ambas' : ($valor === 'S' ? 'Saídas' : 'Entradas') ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group">
                        <label for="rf_cliente_texto">Cliente</label>
                        <div class="input-group">
                            <input type="hidden" id="rf_cliente">
                            <span id="rf_cliente_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o cliente">Todos</span>
                            <div class="input-group-append">
                                <button type="button" id="rf_cliente_buscar" class="btn btn-default" title="Escolher o cliente"><i class="fa fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="rf_vendedor_texto">Vendedor / comprador</label>
                        <div class="input-group">
                            <input type="hidden" id="rf_vendedor">
                            <span id="rf_vendedor_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o vendedor ou comprador">Todos</span>
                            <div class="input-group-append">
                                <button type="button" id="rf_vendedor_buscar" class="btn btn-default" title="Escolher o vendedor ou comprador (em qualquer posição da nota)"><i class="fa fa-search"></i></button>
                            </div>
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="rf_situacao">Situação da nota</label>
                        <select id="rf_situacao" class="form-control" data-segmentos>
                            <?php foreach ($situacoes as $valor => $nome): ?>
                                <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="form-group filtro-largo">
                        <label for="rf_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="rf_texto" class="form-control" autocomplete="off" placeholder="Nome ou código nas linhas do agrupamento">
                        </div>
                    </div>
                    <div class="tela-resumo tn-resumo" id="rf_resumo" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnMaisFiltros" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_mais_filtros"
                            title="Transações, séries, centro de custo, fornecedor, forma de pagamento, pessoa, NF-e, produto e grupo">
                            <i class="fas fa-filter mr-1"></i> Mais filtros <span class="badge badge-primary mf-qtd d-none"></span>
                        </button>
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com cliente/fornecedor, transação, pagamento e valores da nota">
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
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Voltar aos filtros padrão">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>

                <div id="painel_mais_filtros" class="rf-mais-filtros d-none" aria-label="Mais filtros">
                    <div class="tela-filtros">
                        <div class="form-group filtro-largo">
                            <label for="rf_transacoes">Transações</label>
                            <select id="rf_transacoes" class="form-control" multiple data-placeholder="Todas"></select>
                            <div class="custom-control custom-checkbox mt-1">
                                <input type="checkbox" class="custom-control-input" id="rf_so_bi">
                                <label class="custom-control-label" for="rf_so_bi">Só as transações com "Gerar BI" (vendas BI)</label>
                            </div>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="rf_series">Séries</label>
                            <select id="rf_series" class="form-control" multiple data-placeholder="Todas"></select>
                            <small class="ajuda">Escolhendo transações, a lista mostra só as séries delas.</small>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="rf_centros">Centro de custo</label>
                            <select id="rf_centros" class="form-control" multiple data-placeholder="Todos"></select>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="rf_fornecedor_texto">Fornecedor</label>
                            <div class="input-group">
                                <input type="hidden" id="rf_fornecedor">
                                <span id="rf_fornecedor_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o fornecedor">Todos</span>
                                <div class="input-group-append">
                                    <button type="button" id="rf_fornecedor_buscar" class="btn btn-default" title="Escolher o fornecedor"><i class="fa fa-search"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="rf_forma_pagamento">Forma de pagamento</label>
                            <select id="rf_forma_pagamento" class="form-control"><option value="">Todas</option></select>
                        </div>
                        <div class="form-group">
                            <label for="rf_pessoa">Pessoa</label>
                            <select id="rf_pessoa" class="form-control" data-segmentos>
                                <?php foreach ($pessoas as $valor => $nome): ?>
                                    <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                        <div class="form-group filtro-largo">
                            <label id="rotulo_nfe">Situação da NF-e / NFS-e</label>
                            <div class="rf-nfe" id="rf_nfe" role="group" aria-labelledby="rotulo_nfe"></div>
                            <small class="ajuda">Vale para as notas normais. As em transmissão sempre entram.</small>
                        </div>
                        <div class="form-group filtro-largo">
                            <label for="rf_produto_texto">Produto</label>
                            <div class="input-group">
                                <input type="hidden" id="rf_produto">
                                <span id="rf_produto_texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="Escolher o produto">Todos</span>
                                <div class="input-group-append">
                                    <button type="button" id="rf_produto_buscar" class="btn btn-default" title="Escolher o produto"><i class="fa fa-search"></i></button>
                                </div>
                            </div>
                        </div>
                        <div class="form-group">
                            <label for="rf_grupo">Grupo do produto</label>
                            <select id="rf_grupo" class="form-control"><option value="">Todos</option></select>
                        </div>
                        <div class="form-group filtro-largo">
                            <small class="ajuda d-block mb-1" id="rf_ajuda_produto">Agrupando por nota, cliente, vendedor..., o produto e o grupo escolhem as notas que têm o produto (com os totais da nota inteira). Agrupando por produto, grupo ou marca, somam só os itens dele.</small>
                            <div class="custom-control custom-checkbox">
                                <input type="checkbox" class="custom-control-input" id="rf_com_sem_estoque">
                                <label class="custom-control-label" for="rf_com_sem_estoque">Somar a quantidade dos itens que não movimentam estoque</label>
                            </div>
                        </div>
                        <div class="form-group filtro-curto">
                            <label for="rf_primeiros">Mostrar só os</label>
                            <input type="number" id="rf_primeiros" class="form-control" min="0" max="50000" step="1" placeholder="Todos" title="Mostra só as primeiras linhas na ordem da grid; o total geral continua sendo de todas">
                        </div>
                    </div>
                </div>

                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>

        <div class="kpis mb-2" id="rf_kpis" aria-live="polite"></div>

        <section class="card tn-card-grid mb-3" aria-label="Gráfico">
            <div class="card-header d-flex align-items-center justify-content-between py-2">
                <h2 class="h6 mb-0" id="rf_grafico_titulo">Gráfico</h2>
                <button type="button" class="btn btn-sm btn-light border" id="btnGrafico" aria-expanded="true" aria-controls="rf_grafico_corpo" title="Mostrar ou esconder o gráfico">
                    <i class="fas fa-chevron-up"></i>
                </button>
            </div>
            <div class="card-body" id="rf_grafico_corpo">
                <div class="rf-grafico-area"><canvas id="rf_grafico" aria-label="Gráfico de barras dos totais"></canvas></div>
            </div>
        </section>

        <section class="card tn-card-grid" aria-label="Resumo de faturamentos">
            <div class="card-body">
                <div id="rf_selecao" class="text-muted d-none" aria-live="polite"></div>
                <div id="rf_grid"></div>
            </div>
        </section>
        <p class="text-muted small">
            Notas sem erro de gravação com a data de saída/entrada no período. Total com desconto = produtos − desconto dos produtos + serviços −
            desconto dos serviços (sem frete, seguro, outras despesas e impostos, que estão nas colunas próprias e no valor total da nota).
            Saídas somam e entradas subtraem; quando o resultado só tem entradas, os valores ficam positivos. Agrupando por produto, grupo ou marca,
            os valores são dos itens de produto (sem serviços) e a quantidade fica na unidade base do produto.
        </p>
    </div>
</div>

<?= $this->endSection() ?>
