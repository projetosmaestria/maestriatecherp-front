<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$receber = $tipo === 'R';
// Campo de seleção por busca (código oculto + texto + lupa), no padrão de Fornecedores
$busca = function (string $id, string $rotulo, bool $obrigatorio = false, string $vazio = '') {
    return '<div class="form-group" data-campo="' . $id . '">'
        . '<label for="' . $id . '-texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
        . '<div class="input-group"><input type="hidden" id="' . $id . '_id">'
        . '<span id="' . $id . '-texto" class="form-control text-truncate" tabindex="0" role="button" aria-label="' . $rotulo . '" data-vazio="' . esc($vazio, 'attr') . '">' . esc($vazio) . '</span>'
        . '<div class="input-group-append"><button type="button" id="' . $id . '-buscar" class="btn btn-default" title="Buscar"><i class="fa fa-search"></i></button>'
        . '<button type="button" id="' . $id . '-limpar" class="btn btn-default d-none" title="Remover seleção"><i class="fa fa-times"></i></button></div></div></div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($config['titulo']) ?></h1>
                <p>Junte títulos <?= $receber ? 'a receber' : 'a pagar' ?> em aberto em parcelas novas ou divida um título em várias parcelas.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-agrupamento-e-desmembramento-de-titulos', 'o agrupamento/desmembramento de títulos') ?>
                <a href="<?= base_url($config['listagem']) ?>" class="btn btn-outline-secondary"><i class="fas fa-list mr-1"></i> <?= $receber ? 'Contas a receber' : 'Contas a pagar' ?></a>
            </div>
        </div>
    </div>
</div>

<div class="content tela tela-agrupamento" id="tela_agrupamento" data-tipo="<?= esc($tipo, 'attr') ?>" data-titulo="<?= (int) $titulo_inicial ?>"
     data-listagem="<?= esc($config['listagem'], 'attr') ?>" data-pessoa="<?= esc($config['pessoa'], 'attr') ?>">
    <div class="container-fluid">
        <div class="alert alert-warning d-none" id="aviso_indice" role="status"></div>

        <!-- 1. Títulos de origem -->
        <div class="card">
            <div class="card-header"><h2 class="card-title">1. Títulos de origem</h2></div>
            <div class="card-body pb-2">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="filtro-largo"><?= $busca('filtro_pessoa', $config['pessoa'], false, 'Todos') ?></div>
                    <div class="filtro-largo"><?= $busca('filtro_plano', 'Plano financeiro', false, 'Todos') ?></div>
                    <div class="form-group">
                        <label for="filtro_tipo"><?= esc($config['tipo']) ?></label>
                        <select id="filtro_tipo" class="form-control"><option value="">Todos</option></select>
                    </div>
                    <div class="form-group">
                        <label for="filtro_vencimento_inicial">Vencimento de</label>
                        <input type="date" id="filtro_vencimento_inicial" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_vencimento_final">até</label>
                        <input type="date" id="filtro_vencimento_final" class="form-control">
                    </div>
                    <div class="form-group">
                        <label for="filtro_filial">Empresa</label>
                        <select id="filtro_filial" class="form-control"><option value="">Todas</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_titulos" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnFiltrar" class="btn btn-outline-primary"><i class="fas fa-sync-alt mr-1"></i> Atualizar</button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar os filtros"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                    </div>
                </form>
                <p class="ajuda mt-0 mb-2">Aparecem só os títulos em aberto que ainda não foram agrupados<?= $receber ? ' (sem desconto de duplicata, cartório, caução ou perdido)' : '' ?>. Título com boleto emitido não pode ser marcado.</p>
                <div class="table-responsive tabela-agrupamento">
                    <table class="table grid-padrao table-sm mb-0" id="grid_titulos">
                        <thead>
                            <tr>
                                <th class="text-center" style="width:36px"><input type="checkbox" id="marcar_todos" aria-label="Marcar todos"></th>
                                <th>Título</th>
                                <th><?= esc($config['pessoa']) ?></th>
                                <th>Vencimento</th>
                                <th class="text-right">Valor</th>
                                <th class="text-right">Juros</th>
                                <th class="text-right">Multa</th>
                            </tr>
                        </thead>
                        <tbody><tr><td colspan="7" class="text-center text-muted py-4">Carregando…</td></tr></tbody>
                    </table>
                </div>
            </div>
        </div>

        <!-- 2. Totais -->
        <div class="card">
            <div class="card-header"><h2 class="card-title">2. Valores</h2></div>
            <div class="card-body pb-1">
                <div class="row">
                    <div class="col-6 col-md-3 col-xl-2">
                        <div class="form-group">
                            <label>Títulos marcados</label>
                            <div class="form-control bg-light text-right" id="qtd_marcados">0</div>
                        </div>
                    </div>
                    <div class="col-6 col-md-3 col-xl-2">
                        <div class="form-group">
                            <label>Valor dos títulos</label>
                            <div class="form-control bg-light text-right" id="valor_titulos">R$ 0,00</div>
                        </div>
                    </div>
                    <div class="col-6 col-md-3 col-xl-2">
                        <div class="form-group">
                            <label for="juros">Juros <span class="custom-control custom-checkbox d-inline-block ml-1"><input type="checkbox" class="custom-control-input" id="cobrar_juros"><label class="custom-control-label font-weight-normal" for="cobrar_juros">calcular</label></span></label>
                            <input type="text" id="juros" class="form-control text-right" inputmode="decimal" value="0,00" autocomplete="off">
                        </div>
                    </div>
                    <div class="col-6 col-md-3 col-xl-2">
                        <div class="form-group">
                            <label for="multa">Multa <span class="custom-control custom-checkbox d-inline-block ml-1"><input type="checkbox" class="custom-control-input" id="cobrar_multa"><label class="custom-control-label font-weight-normal" for="cobrar_multa">calcular</label></span></label>
                            <input type="text" id="multa" class="form-control text-right" inputmode="decimal" value="0,00" autocomplete="off">
                        </div>
                    </div>
                    <div class="col-6 col-md-3 col-xl-2">
                        <div class="form-group">
                            <label for="desconto">Desconto</label>
                            <input type="text" id="desconto" class="form-control text-right" inputmode="decimal" value="0,00" autocomplete="off">
                        </div>
                    </div>
                    <div class="col-6 col-md-3 col-xl-2">
                        <div class="form-group">
                            <label>Total das parcelas novas</label>
                            <div class="form-control bg-light text-right font-weight-bold" id="total_agrupado">R$ 0,00</div>
                        </div>
                    </div>
                </div>
                <p class="ajuda mt-0">Juros e multa calculados até hoje pelas regras do <?= esc(mb_strtolower($config['tipo'])) ?> de cada título (taxa, multa e carência); você pode mudar os valores. O desconto dos títulos de origem não é levado: eles ficam com o desconto zerado.</p>
            </div>
        </div>

        <!-- 3. Parcelas novas -->
        <div class="card">
            <div class="card-header"><h2 class="card-title">3. Parcelas novas</h2></div>
            <div class="card-body pb-1">
                <div class="row align-items-end">
                    <div class="col-6 col-md-2">
                        <div class="form-group">
                            <label for="qtd_parcelas" class="obrigatorio">Parcelas</label>
                            <input type="number" id="qtd_parcelas" class="form-control" min="1" max="360" step="1" value="1">
                        </div>
                    </div>
                    <div class="col-12 col-md-4">
                        <div class="form-group">
                            <label for="modo_parcelas">Vencimentos</label>
                            <select id="modo_parcelas" class="form-control" data-segmentos>
                                <option value="intervalo" data-rotulo="A cada N dias" selected>Intervalo entre parcelas</option>
                                <option value="dia" data-rotulo="Dia fixo do mês">Dia de vencimento</option>
                            </select>
                        </div>
                    </div>
                    <div class="col-6 col-md-3">
                        <div class="form-group">
                            <label for="primeira_parcela" id="rotulo_primeira">Dias para a primeira parcela</label>
                            <input type="number" id="primeira_parcela" class="form-control" min="0" step="1" value="0">
                        </div>
                    </div>
                    <div class="col-6 col-md-3">
                        <div class="form-group">
                            <label for="intervalo_parcelas" id="rotulo_intervalo">Intervalo (dias)</label>
                            <input type="number" id="intervalo_parcelas" class="form-control" min="0" step="1" value="30">
                        </div>
                    </div>
                    <div class="col-12 col-md-6">
                        <div class="form-group">
                            <label for="documento_base">Documento das parcelas</label>
                            <div class="input-group">
                                <input type="text" id="documento_base" class="form-control" maxlength="<?= $receber ? 46 : 26 ?>" autocomplete="off" placeholder="Ex.: NF 123 (vira NF 123-01, NF 123-02…)">
                                <div class="input-group-append"><button type="button" class="btn btn-outline-secondary" id="btnPreencherDocumentos"><i class="fas fa-fill-drip mr-1"></i> Preencher</button></div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="table-responsive">
                    <table class="table grid-padrao table-sm mb-0" id="grid_parcelas">
                        <thead>
                            <tr>
                                <th style="width:70px">Parcela</th>
                                <th>Documento</th>
                                <th class="text-right" style="min-width:120px">Valor</th>
                                <th style="min-width:110px">Competência</th>
                                <th style="min-width:150px">Vencimento</th>
                                <th>Dia</th>
                            </tr>
                        </thead>
                        <tbody></tbody>
                        <tfoot>
                            <tr>
                                <th colspan="2" class="text-right">Soma</th>
                                <th class="text-right grid-numero" id="soma_parcelas">R$ 0,00</th>
                                <th colspan="3" id="info_parcelas" class="font-weight-normal"></th>
                            </tr>
                        </tfoot>
                    </table>
                </div>
                <p class="ajuda">Ao mudar o valor de uma parcela, as seguintes são recalculadas para a soma fechar o total. Vencimento em sábado ou domingo fica em destaque.</p>
            </div>
        </div>

        <!-- 4. Dados das contas novas -->
        <div class="card">
            <div class="card-header"><h2 class="card-title">4. Dados das contas novas</h2></div>
            <div class="card-body pb-1">
                <div class="row">
                    <div class="col-12 col-md-6 col-xl-4">
                        <div class="form-group">
                            <label for="filial" class="obrigatorio">Empresa</label>
                            <select id="filial" class="form-control"><option value="">Selecione</option></select>
                        </div>
                    </div>
                    <div class="col-12 col-md-6 col-xl-8"><?= $busca('pessoa', $config['pessoa'], true) ?></div>
                    <div class="col-12 col-md-6 col-xl-4">
                        <div class="form-group">
                            <label for="tipo_recebimento" class="obrigatorio"><?= esc($config['tipo']) ?></label>
                            <select id="tipo_recebimento" class="form-control"><option value="">Selecione</option></select>
                            <div class="ajuda" id="ajuda_acrescimo"></div>
                        </div>
                    </div>
                    <div class="col-12 col-md-6 col-xl-4">
                        <div class="form-group">
                            <label for="serie">Série</label>
                            <select id="serie" class="form-control"><option value="0">(Nenhuma)</option></select>
                        </div>
                    </div>
                    <?php if ($receber): ?>
                        <div class="col-12 col-md-6 col-xl-4"><?= $busca('vendedor', 'Vendedor', true) ?></div>
                    <?php endif ?>
                    <div class="col-12 col-md-6 col-xl-4"><?= $busca('plano', 'Plano financeiro', true) ?></div>
                    <div class="col-12 col-md-6 col-xl-4"><?= $busca('centro', 'Centro de custo') ?></div>
                </div>
                <p class="ajuda mt-0">Os títulos novos nascem em aberto, com o histórico "gerada a partir de agrupamento/desmembramento (origem: …)"<?= $receber ? ' e o acréscimo do tipo de recebimento escolhido' : ' e aguardando a aprovação do pagamento' ?>.</p>
            </div>
        </div>

        <?php if (!$receber): ?>
            <!-- 5. Rateio (contas a pagar) -->
            <div class="card" id="card_rateio">
                <div class="card-header d-flex align-items-center flex-wrap">
                    <h2 class="card-title mr-auto">5. Rateio das parcelas novas</h2>
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input" id="gravar_rateio">
                        <label class="custom-control-label" for="gravar_rateio">Gravar rateio</label>
                    </div>
                </div>
                <div class="card-body pb-1" id="corpo_rateio">
                    <p class="ajuda mt-0">Sugestão a partir do rateio dos títulos de origem (título sem rateio entra com o plano e o centro de custo dele). Cada parcela nova recebe as linhas com o mesmo percentual sobre o valor dela; o total precisa fechar 100%.</p>
                    <div class="table-responsive">
                        <table class="table grid-padrao table-sm mb-2" id="grid_rateio">
                            <thead>
                                <tr><th>Plano financeiro</th><th>Centro de custo</th><th>Projeto / atividade</th><th class="text-right" style="width:120px">%</th><th class="text-right">Valor no total</th><th style="width:44px"></th></tr>
                            </thead>
                            <tbody></tbody>
                            <tfoot><tr><th colspan="3" class="text-right">Total</th><th class="text-right grid-numero" id="rateio_percentual">0%</th><th class="text-right grid-numero" id="rateio_valor">R$ 0,00</th><th></th></tr></tfoot>
                        </table>
                    </div>
                    <div class="border rounded p-2 mb-3 bg-light">
                        <div class="font-weight-bold mb-1">Incluir linha</div>
                        <div class="row">
                            <div class="col-12 col-md-6 col-xl-3"><?= $busca('rt_plano', 'Plano financeiro', true) ?></div>
                            <div class="col-12 col-md-6 col-xl-3"><?= $busca('rt_centro', 'Centro de custo') ?></div>
                            <div class="col-12 col-md-6 col-xl-2"><?= $busca('rt_projeto', 'Projeto') ?></div>
                            <div class="col-12 col-md-6 col-xl-2"><?= $busca('rt_atividade', 'Atividade') ?></div>
                            <div class="col-6 col-xl-1">
                                <div class="form-group">
                                    <label for="rt_percentual" class="obrigatorio">%</label>
                                    <input type="text" id="rt_percentual" class="form-control text-right" inputmode="decimal" autocomplete="off" placeholder="0,000">
                                </div>
                            </div>
                            <div class="col-6 col-xl-1 d-flex align-items-end">
                                <div class="form-group w-100"><button type="button" class="btn btn-outline-primary btn-block" id="btnIncluirRateio"><i class="fas fa-plus"></i><span class="d-xl-none ml-1">Incluir</span></button></div>
                            </div>
                        </div>
                    </div>
                    <details class="mb-2">
                        <summary class="text-muted">Rateio dos títulos de origem</summary>
                        <div class="table-responsive mt-2">
                            <table class="table table-sm mb-0" id="grid_rateio_origem">
                                <thead><tr><th>Título</th><th>Plano financeiro</th><th>Centro de custo</th><th>Projeto</th><th class="text-right">%</th><th class="text-right">Valor</th></tr></thead>
                                <tbody></tbody>
                            </table>
                        </div>
                    </details>
                </div>
            </div>
        <?php endif ?>

        <div class="barra-acoes">
            <button type="button" class="btn btn-outline-secondary" id="btnRecomecar"><i class="fas fa-undo mr-1"></i> Recomeçar</button>
            <button type="button" class="btn btn-primary" id="btnEfetuar" disabled><i class="fas fa-object-group mr-1"></i> Efetuar<span class="d-none d-md-inline"> agrupamento/desmembramento</span></button>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
