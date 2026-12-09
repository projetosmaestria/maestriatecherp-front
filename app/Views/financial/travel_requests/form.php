<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Cadastro e consulta da solicitação de viagem (CadSolicitacaoViagem do desktop): empresa, solicitante, saída e
 * retorno, destino, despesas (o total vira o valor do adiantamento), adiantamento com plano e centro de custo,
 * veículo e observações. Só a solicitação "Aguardando" é alterada; as demais abrem para consulta. Dados e gravação
 * pela API (/solicitacao_viagem); os campos são ligados pelo form.js.
 */
?>
<style>
    .viagem-despesas td { vertical-align: middle; }
    .viagem-despesas .col-qtd { width: 110px; }
    .viagem-despesas .col-valor { width: 150px; }
    .viagem-despesas .col-total { width: 130px; font-variant-numeric: tabular-nums; }
    .viagem-despesas tfoot td { font-weight: 600; font-variant-numeric: tabular-nums; }
    .viagem-situacao dl { display: grid; grid-template-columns: max-content 1fr; gap: .2rem .75rem; margin: 0; font-size: .9rem; }
    .viagem-situacao dt { color: #6c757d; font-weight: 400; }
    .viagem-motivo { white-space: pre-wrap; }
    @media (max-width: 575.98px) {
        .viagem-despesas .col-qtd, .viagem-despesas .col-valor, .viagem-despesas .col-total { width: auto; }
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($pagetitle) ?></h1>
                <p>Informe a viagem e as despesas previstas. Depois de gravada, ela aguarda a aprovação; com adiantamento, quem aprova gera o pagamento.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-solicitacao-de-viagem', 'a solicitação de viagem') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('201.01', 'data-aviso-aprovar') ?> <?= bloqueio_permissao('201.04', 'data-aviso-solicitar') ?>>
    <div class="container-fluid">
        <form id="form-viagem" novalidate onsubmit="return false" data-codigo="<?= (int) $codigo ?>" data-somente-leitura="<?= $somente_leitura ? '1' : '0' ?>">
            <div class="alert alert-info d-none" id="aviso_consulta" role="status"></div>
            <div class="row">
                <div class="col-12 col-xl-8">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Viagem</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-5">
                                    <div class="form-group">
                                        <label for="empresa" class="obrigatorio">Empresa</label>
                                        <select id="empresa" class="form-control"><option value="">Selecione</option></select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-7">
                                    <div class="form-group">
                                        <label for="colaborador_texto" class="obrigatorio">Solicitante</label>
                                        <div class="input-group">
                                            <input type="text" id="colaborador_texto" class="form-control" readonly aria-describedby="ajuda_colaborador">
                                            <input type="hidden" id="colaborador">
                                            <div class="input-group-append">
                                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarColaborador" title="Escolher o solicitante"><i class="fas fa-search"></i></button>
                                            </div>
                                        </div>
                                        <div class="ajuda" id="ajuda_colaborador">Você. Para pedir por outro colaborador é preciso a permissão 201.02 (Solicita para outros).</div>
                                    </div>
                                </div>
                                <div class="col-12">
                                    <div class="form-group">
                                        <label for="destino" class="obrigatorio">Destino</label>
                                        <input type="text" id="destino" class="form-control" maxlength="200" autocomplete="off" placeholder="Cidade, cliente ou local da viagem">
                                    </div>
                                </div>
                                <div class="col-7 col-sm-4">
                                    <div class="form-group">
                                        <label for="data_saida" class="obrigatorio">Saída</label>
                                        <input type="date" id="data_saida" class="form-control">
                                    </div>
                                </div>
                                <div class="col-5 col-sm-2">
                                    <div class="form-group">
                                        <label for="hora_saida">Hora</label>
                                        <input type="time" id="hora_saida" class="form-control">
                                    </div>
                                </div>
                                <div class="col-7 col-sm-4">
                                    <div class="form-group">
                                        <label for="data_retorno" class="obrigatorio">Retorno</label>
                                        <input type="date" id="data_retorno" class="form-control">
                                    </div>
                                </div>
                                <div class="col-5 col-sm-2">
                                    <div class="form-group">
                                        <label for="hora_retorno">Hora</label>
                                        <input type="time" id="hora_retorno" class="form-control">
                                    </div>
                                </div>
                                <div class="col-12"><div class="ajuda mt-n2 mb-3" id="texto_dias" aria-live="polite"></div></div>
                            </div>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-header d-flex align-items-center">
                            <h2 class="card-title mr-auto">Despesas previstas</h2>
                            <button type="button" class="btn btn-sm btn-outline-primary" id="btnAdicionarDespesa"><i class="fas fa-plus mr-1"></i> Adicionar despesa</button>
                        </div>
                        <div class="card-body p-0">
                            <div class="table-responsive">
                                <table class="table table-sm mb-0 viagem-despesas">
                                    <thead>
                                        <tr>
                                            <th>Despesa</th>
                                            <th class="col-qtd text-right">Quantidade</th>
                                            <th class="col-valor text-right">Valor unitário</th>
                                            <th class="col-total text-right">Total</th>
                                            <th class="text-right"><span class="sr-only">Remover</span></th>
                                        </tr>
                                    </thead>
                                    <tbody id="lista_despesas"></tbody>
                                    <tfoot>
                                        <tr>
                                            <td colspan="3" class="text-right">Valor das despesas</td>
                                            <td class="col-total text-right" id="total_despesas" aria-live="polite">R$ 0,00</td>
                                            <td></td>
                                        </tr>
                                    </tfoot>
                                </table>
                            </div>
                            <div class="ajuda px-3 py-2" id="ajuda_valor">O valor unitário vem do cadastro da despesa de viagem. Só quem aprova (201.01) pode mudar.</div>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Adiantamento e veículo</h2></div>
                        <div class="card-body pb-1">
                            <div class="custom-control custom-checkbox mb-2">
                                <input type="checkbox" class="custom-control-input" id="solicita_adiantamento">
                                <label class="custom-control-label" for="solicita_adiantamento">Solicitar adiantamento do valor das despesas</label>
                            </div>
                            <div class="row">
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="plano_texto">Plano financeiro</label>
                                        <div class="input-group">
                                            <input type="text" id="plano_texto" class="form-control" readonly placeholder="Clique para escolher">
                                            <input type="hidden" id="plano">
                                            <div class="input-group-append">
                                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarPlano" title="Escolher o plano financeiro"><i class="fas fa-search"></i></button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="centro_texto">Centro de custo</label>
                                        <div class="input-group">
                                            <input type="text" id="centro_texto" class="form-control" readonly placeholder="Clique para escolher">
                                            <input type="hidden" id="centro">
                                            <div class="input-group-append">
                                                <button type="button" class="btn btn-outline-secondary" id="btnBuscarCentro" title="Escolher o centro de custo"><i class="fas fa-search"></i></button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div class="ajuda mt-n2 mb-3">Plano e centro de custo são sugeridos ao aprovar o adiantamento.</div>
                            <div class="custom-control custom-checkbox mb-2">
                                <input type="checkbox" class="custom-control-input" id="solicita_veiculo">
                                <label class="custom-control-label" for="solicita_veiculo">Solicitar veículo da empresa</label>
                            </div>
                            <div class="form-group" id="grupo_veiculo">
                                <label for="veiculo_texto">Veículo</label>
                                <div class="input-group">
                                    <input type="text" id="veiculo_texto" class="form-control" readonly placeholder="Clique para escolher" aria-describedby="ajuda_veiculo">
                                    <input type="hidden" id="veiculo">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btnBuscarVeiculo" title="Escolher o veículo"><i class="fas fa-search"></i></button>
                                    </div>
                                </div>
                                <div class="ajuda" id="ajuda_veiculo">Escolher o veículo exige a permissão 201.03 (Específica Veículo); sem ela, quem aprova define.</div>
                            </div>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Observações</h2></div>
                        <div class="card-body">
                            <textarea id="observacao" class="form-control" rows="3" maxlength="4000" aria-label="Observações"></textarea>
                        </div>
                    </div>
                </div>

                <div class="col-12 col-xl-4">
                    <div class="card viagem-situacao">
                        <div class="card-header"><h2 class="card-title">Situação</h2></div>
                        <div class="card-body">
                            <dl id="dados_situacao"><dt>Situação</dt><dd class="mb-0"><span class="badge badge-warning">Nova</span></dd></dl>
                        </div>
                    </div>
                </div>
            </div>

            <div class="barra-acoes justify-content-between">
                <div class="d-flex flex-wrap" style="gap:.5rem">
                    <?php if ($codigo) : ?>
                        <button type="button" class="btn btn-outline-danger d-none" id="btnExcluir"><i class="fas fa-trash-alt mr-1"></i> Excluir</button>
                        <div class="btn-group dropup d-none" id="grupo_mais_acoes">
                            <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i>Mais ações</button>
                            <div class="dropdown-menu menu-acoes-registro" id="menu_mais_acoes"></div>
                        </div>
                    <?php endif ?>
                </div>
                <div class="d-flex flex-wrap" style="gap:.5rem">
                    <a href="<?= base_url('financial/travel_requests') ?>" class="btn btn-light border">Voltar</a>
                    <button type="button" class="btn btn-primary" id="btnSalvar"><i class="fas fa-save mr-1"></i> Salvar</button>
                </div>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
