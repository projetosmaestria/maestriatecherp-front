<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1 id="titulo_tela">Desconto de duplicatas</h1>
                <p id="subtitulo_tela">Escolha os títulos, informe os juros e os encargos do banco e grave; o valor só entra na conta ao efetuar</p>
            </div>
            <div class="tela-acoes" id="acoes_topo"></div>
        </div>
    </div>
</div>

<div class="content tela" data-id="<?= (int) ($id ?? 0) ?>" <?= bloqueio_permissao('129.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('129.04', 'data-aviso-efetuar') ?>
    <?= bloqueio_permissao('129.05', 'data-aviso-estornar') ?> <?= bloqueio_permissao('129.06', 'data-aviso-excluir') ?> <?= bloqueio_permissao('129.07', 'data-aviso-imprimir') ?> <?= bloqueio_permissao('129.07', 'data-aviso-imprimir-relatorio') ?>>
    <div class="container-fluid">
        <form id="form_desconto" onsubmit="return false" novalidate>
            <div class="card">
                <div class="card-header"><h3 class="card-title">Desconto</h3></div>
                <div class="card-body">
                    <div class="form-row">
                        <div class="form-group col-6 col-md-1">
                            <label for="codigo">Código</label>
                            <input type="text" id="codigo" class="form-control" readonly placeholder="Novo">
                        </div>
                        <div class="form-group col-6 col-md-2">
                            <label for="data_cadastro">Cadastro</label>
                            <input type="date" id="data_cadastro" class="form-control" readonly>
                        </div>
                        <div class="form-group col-6 col-md-2">
                            <label for="data_desconto" class="obrigatorio">Data do desconto</label>
                            <input type="date" id="data_desconto" class="form-control campo-editavel">
                        </div>
                        <div class="form-group col-6 col-md-3">
                            <label for="situacao">Situação</label>
                            <input type="text" id="situacao" class="form-control" readonly value="Aberto">
                        </div>
                        <div class="form-group col-md-4">
                            <label for="filial" class="obrigatorio">Empresa</label>
                            <select id="filial" class="form-control campo-editavel"><option value="">Carregando…</option></select>
                        </div>
                        <div class="form-group col-md-6" id="campo_conta"></div>
                        <div class="form-group col-md-6">
                            <label for="historico" class="obrigatorio">Histórico</label>
                            <input type="text" id="historico" class="form-control campo-editavel" maxlength="255" placeholder="Ex.: Borderô 125 do banco">
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h3 class="card-title mb-0">Títulos do desconto</h3>
                    <div class="grid-subtitulo" id="resumo_titulos"></div>
                </div>
                <div class="card-body">
                    <div id="area_escolha">
                        <div class="tela-filtros mb-2">
                            <div class="form-group filtro-largo">
                                <label for="t_texto">Buscar</label>
                                <div class="campo-busca-icone"><i class="fas fa-search" aria-hidden="true"></i>
                                    <input type="search" id="t_texto" class="form-control" placeholder="Documento, bloqueto, cliente, valor ou remessa" autocomplete="off"></div>
                            </div>
                            <div class="form-group">
                                <label for="t_tipo">Tipo de recebimento</label>
                                <select id="t_tipo" class="form-control"><option value="">Todos</option></select>
                            </div>
                            <div class="form-group">
                                <label for="t_campo_data">Período por</label>
                                <select id="t_campo_data" class="form-control" data-segmentos>
                                    <option value="vencimento">Vencimento</option>
                                    <option value="lancamento">Lançamento</option>
                                </select>
                            </div>
                            <div class="form-group"><label for="t_data_inicial">De</label><input type="date" id="t_data_inicial" class="form-control"></div>
                            <div class="form-group"><label for="t_data_final">até</label><input type="date" id="t_data_final" class="form-control"></div>
                            <div class="form-group">
                                <label for="t_mensal">% de juros mensal</label>
                                <div class="input-group">
                                    <input type="text" id="t_mensal" class="form-control text-right" inputmode="decimal" placeholder="0,0000">
                                    <div class="input-group-append"><button type="button" class="btn btn-outline-primary" id="btnAplicarJuros" title="Aplica o % mensal aos títulos marcados, pelos dias até o vencimento">Aplicar</button></div>
                                </div>
                            </div>
                            <div class="form-group form-check align-self-end ml-1">
                                <input type="checkbox" class="form-check-input" id="t_so_marcados">
                                <label class="form-check-label" for="t_so_marcados">Só os marcados</label>
                            </div>
                        </div>
                        <p class="ajuda mt-0">Aparecem os títulos em aberto que vencem depois da data do desconto, não agrupados e fora de outro desconto. O juros de cada título pode ser digitado (valor ou %) ou calculado pelo % mensal.</p>
                    </div>
                    <div class="table-responsive" style="max-height:480px;overflow:auto">
                        <table class="table table-sm grid-padrao mb-0" id="tabela_titulos">
                            <thead style="position:sticky;top:0;background:#fff;z-index:1">
                                <tr>
                                    <th style="width:32px"><input type="checkbox" id="marcar_todos" aria-label="Marcar todos"></th>
                                    <th>Título</th><th>Cliente</th><th class="text-nowrap">Vencimento</th><th class="text-right">Dias</th>
                                    <th class="text-right">Valor</th><th class="text-right" style="width:110px">% juros</th><th class="text-right" style="width:120px">Juros</th><th class="col-situacao-titulo">Situação</th>
                                </tr>
                            </thead>
                            <tbody><tr><td colspan="9" class="text-muted">Carregando…</td></tr></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="row">
                <div class="col-lg-6">
                    <div class="card">
                        <div class="card-header"><h3 class="card-title">Valores</h3></div>
                        <div class="card-body">
                            <div class="form-row">
                                <div class="form-group col-6"><label>Valor em duplicatas</label><input type="text" id="v_duplicatas" class="form-control text-right" readonly></div>
                                <div class="form-group col-6"><label>Juros <small class="text-muted" id="v_perc_juros"></small></label><input type="text" id="v_juros" class="form-control text-right" readonly></div>
                                <div class="form-group col-4"><label for="valor_iof">IOF</label><input type="text" id="valor_iof" class="form-control text-right campo-editavel valor" inputmode="decimal" placeholder="0,00"></div>
                                <div class="form-group col-4"><label for="valor_contrato">Contrato</label><input type="text" id="valor_contrato" class="form-control text-right campo-editavel valor" inputmode="decimal" placeholder="0,00"></div>
                                <div class="form-group col-4"><label for="valor_documento">Documento</label><input type="text" id="valor_documento" class="form-control text-right campo-editavel valor" inputmode="decimal" placeholder="0,00"></div>
                                <div class="form-group col-12 mb-0"><label>Valor em dinheiro (entra na conta)</label><input type="text" id="v_dinheiro" class="form-control text-right font-weight-bold" readonly></div>
                            </div>
                            <div class="ajuda">Dinheiro = duplicatas − juros − IOF − contrato − documento. Ao efetuar, cada título entra como crédito na conta e os juros e encargos viram títulos a pagar já pagos, em nome do fornecedor.</div>
                        </div>
                    </div>
                </div>
                <div class="col-lg-6">
                    <div class="card">
                        <div class="card-header"><h3 class="card-title">Planos financeiros, centros de custo e fornecedor</h3></div>
                        <div class="card-body"><div class="form-row" id="campos_planos"></div></div>
                    </div>
                </div>
            </div>

            <div class="card d-none" id="card_pagamentos">
                <div class="card-header"><h3 class="card-title">Pagamentos gerados na efetivação</h3></div>
                <div class="card-body" id="lista_pagamentos"></div>
            </div>

            <div class="secoes-recolhiveis">
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>
        </form>
    </div>
</div>

<div class="barra-acoes" id="barra_acoes"></div>

<?= $this->endSection() ?>
