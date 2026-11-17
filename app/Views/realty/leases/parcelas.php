<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Imobiliária > Contratos de locação > Alterar parcelas (SAX desktop: u_cadastroParcelasLocacao.pas, menu
 * "Parcelas/Descontos" da consulta de locações). JS: public/dist/js/realty/leases/parcelas.js; gravação em
 * PUT /locacao/:id/parcelas (449.03; valor bruto com 449.12).
 */
?>
<style>
    /* Grade editável das parcelas: tabela no computador, um cartão por parcela no celular */
    #grade_parcelas .form-control { height: 34px; padding: .25rem .5rem; min-width: 0; }
    #grade_parcelas td { vertical-align: middle; }
    #grade_parcelas .campo-parcela { width: 64px; }
    #grade_parcelas .campo-valor { width: 105px; text-align: right; }
    #grade_parcelas .campo-data { width: 145px; }
    #grade_parcelas .campo-tipo { width: 100%; min-width: 140px; }
    #grade_parcelas tr.parcela-alterada td { background: #fff8e1; }
    #grade_parcelas tr.parcela-travada td { color: #6c757d; }
    #grade_parcelas tr.parcela-travada.situacao-F td { color: #a94442; }
    #grade_parcelas .venc-alterado { font-size: .75rem; }
    /* Abaixo de 1200px (tablet e celular), um cartão por parcela: duas colunas no tablet, uma no celular */
    @media (max-width: 1199.98px) {
        #grade_parcelas thead { display: none; }
        #grade_parcelas, #grade_parcelas tr, #grade_parcelas td { display: block; width: 100%; }
        #grade_parcelas tbody { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: .75rem; }
        #grade_parcelas tr { border: 1px solid #dee2e6; border-radius: 12px; padding: .5rem .75rem; }
        #grade_parcelas tbody tr td[colspan] { display: block; }
        #grade_parcelas td { border: 0; padding: .25rem 0; display: flex; justify-content: space-between; align-items: center; gap: .75rem; text-align: right; }
        #grade_parcelas td::before { content: attr(data-rotulo); font-weight: 500; color: #495057; text-align: left; }
        #grade_parcelas .form-control { width: 60% !important; max-width: 220px; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Parcelas do contrato <small class="text-muted">nº <?= esc($id) ?></small></h1>
                <p id="subtitulo_contrato">Carregando o contrato…</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-alterar-parcelas-do-contrato-de-locacao', 'a alteração das parcelas do contrato') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('449.12', 'data-aviso-valor_bruto') ?>>
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= esc($id) ?>">
        <div class="alert alert-warning d-none" id="aviso_contrato"></div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Resumo</h2></div>
            <div class="card-body pb-2">
                <div class="row" id="totais">
                    <div class="col-6 col-lg-3 mb-2"><small class="text-muted d-block">Valor bruto</small><strong class="grid-numero" id="total_bruto">—</strong></div>
                    <div class="col-6 col-lg-3 mb-2"><small class="text-muted d-block">Descontos</small><strong class="grid-numero" id="total_desconto">—</strong></div>
                    <div class="col-6 col-lg-3 mb-2"><small class="text-muted d-block">Valor das parcelas</small><strong class="grid-numero" id="total_valor">—</strong></div>
                    <div class="col-6 col-lg-3 mb-2"><small class="text-muted d-block">Já faturado</small><strong class="grid-numero" id="total_faturado">—</strong></div>
                </div>
                <div class="ajuda">Somente as parcelas em aberto e em prévia podem ser alteradas. Os totais não contam as canceladas.</div>
            </div>
        </div>

        <div class="card">
            <div class="card-header"><h2 class="card-title">Tipo de recebimento de todas as parcelas em aberto</h2></div>
            <div class="card-body pb-1">
                <div class="row align-items-end">
                    <div class="col-12 col-md-6 col-lg-4">
                        <div class="form-group">
                            <label for="tipo_todas">Tipo de recebimento</label>
                            <select class="form-control" id="tipo_todas"><option value="">Selecione…</option></select>
                        </div>
                    </div>
                    <div class="col-12 col-md-6 col-lg-4">
                        <div class="form-group">
                            <button type="button" class="btn btn-outline-primary" id="btn_tipo_todas"><i class="fas fa-check-double mr-1"></i> Aplicar às parcelas em aberto e em prévia</button>
                        </div>
                    </div>
                </div>
                <div class="ajuda mb-2">Troca o tipo de recebimento na tela; as parcelas faturadas e canceladas não mudam. Clique em "Gravar alterações" para confirmar.</div>
            </div>
        </div>

        <div class="card">
            <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                <h2 class="card-title mr-auto">Parcelas</h2>
                <button type="button" class="btn btn-outline-secondary btn-sm" id="btn_atualizar"><i class="fas fa-sync-alt mr-1"></i> Atualizar</button>
            </div>
            <div class="card-body pb-1">
                <form class="tela-filtros mb-2" onsubmit="return false">
                    <div class="form-group">
                        <label for="filtro_situacao">Situação</label>
                        <select class="form-control" id="filtro_situacao" data-segmentos>
                            <option value="abertas">Em aberto e prévia</option>
                            <option value="todas">Todas</option>
                            <option value="F">Faturadas</option>
                            <option value="C">Canceladas</option>
                        </select>
                    </div>
                    <div class="form-group d-none" id="grupo_filtro_imovel">
                        <label for="filtro_imovel">Imóvel</label>
                        <select class="form-control" id="filtro_imovel"><option value="">Todos</option></select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_parcelas"></div>
                </form>
                <table class="table grid-padrao" id="grade_parcelas">
                    <thead>
                        <tr>
                            <th>Parc.</th>
                            <th>Imóvel / período</th>
                            <th>Tipo de recebimento</th>
                            <th class="text-right">Bruto</th>
                            <th class="text-right">Desconto</th>
                            <th class="text-right">Valor</th>
                            <th>Vencimento</th>
                            <th>Situação</th>
                        </tr>
                    </thead>
                    <tbody><tr><td colspan="8" class="text-muted">Carregando…</td></tr></tbody>
                </table>
            </div>
        </div>

        <div class="secoes-recolhiveis">
            <?= $this->include('includes/historico_alteracoes') ?>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('realty/leases/view/' . $id) ?>" class="btn btn-outline-secondary" id="btn_voltar">Cancelar</a>
            <button type="button" id="btn_gravar" class="btn btn-primary" disabled><i class="fas fa-save mr-1"></i> Gravar alterações</button>
        </div>
    </div>
</div>
<?= $this->endSection() ?>
