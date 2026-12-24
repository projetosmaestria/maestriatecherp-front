<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Nota de saída manual (etapa 2b do faturamento de saída): formulário único no padrão das telas, montado por
 * public/dist/js/financial/billings/exit_note.js (+ saida/*.js). A API grava tudo numa transação (POST /faturamentos/saida)
 * e a prévia (POST /faturamentos/saida/previa) mostra número, impostos, totais, parcelas e os problemas antes de gravar.
 */
$campoBusca = function (string $id, string $rotulo, array $opcoes = []) {
    $obrigatorio = !empty($opcoes['obrigatorio']) ? 'obrigatorio' : '';
    ?>
    <div class="form-group" id="campo_<?= $id ?>">
        <label for="<?= $id ?>" class="<?= $obrigatorio ?>" id="rotulo_<?= $id ?>"><?= esc($rotulo) ?></label>
        <div class="input-group">
            <input type="text" class="form-control ns-busca" id="<?= $id ?>" readonly placeholder="<?= esc($opcoes['placeholder'] ?? 'Buscar') ?>" data-busca="<?= $id ?>">
            <div class="input-group-append">
                <button type="button" class="btn btn-outline-secondary ns-buscar" data-busca="<?= $id ?>" title="Buscar <?= esc(mb_strtolower($rotulo)) ?>"><i class="fas fa-search"></i><span class="sr-only">Buscar <?= esc(mb_strtolower($rotulo)) ?></span></button>
            </div>
        </div>
        <?php if (!empty($opcoes['ajuda'])): ?><div class="ajuda"><?= $opcoes['ajuda'] ?></div><?php endif ?>
    </div>
    <?php
};
$ufs = $estados ?? [];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Nota de saída</h1>
                <small class="text-muted">Venda, remessa, devolução ou complementar sem pedido. A nota gravada fica no Gerenciador de faturamentos.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-nota-de-saida', 'a nota de saída') ?>
                <a href="<?= base_url('general/sales') ?>" class="btn btn-outline-secondary" <?= has_permission('019.03') || has_permission('019.04') ? '' : bloqueio_permissao('019.03') ?>>
                    <i class="fas fa-shopping-cart mr-1"></i> Faturar um pedido
                </a>
            </div>
        </div>
    </div>
</div>

<div class="content tela nota-saida" <?= $avisos_permissao ?? '' ?>>
    <div class="container-fluid">
        <form id="form_saida" novalidate onsubmit="return false">
            <div class="row">
                <div class="col-lg-8 col-xl-9">

                    <!-- Dados da nota -->
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Dados da nota</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="ns_filial" class="obrigatorio">Empresa</label>
                                        <select id="ns_filial" class="form-control"></select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-8">
                                    <div class="form-group">
                                        <label for="ns_transacao" class="obrigatorio">Transação</label>
                                        <select id="ns_transacao" class="form-control"><option value="">Escolha a empresa</option></select>
                                        <div class="ajuda" id="ns_transacao_ajuda">A transação decide o tipo da nota, se é para cliente ou fornecedor, o financeiro e o estoque.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-sm-6 col-md-4">
                                    <div class="form-group">
                                        <label for="ns_serie" class="obrigatorio">Série</label>
                                        <select id="ns_serie" class="form-control"><option value="">Escolha a transação</option></select>
                                    </div>
                                </div>
                                <div class="col-12 col-sm-6 col-md-3">
                                    <div class="form-group">
                                        <label for="ns_numero" id="ns_numero_rotulo">Número da nota</label>
                                        <input type="text" inputmode="numeric" id="ns_numero" class="form-control" maxlength="9" readonly>
                                        <div class="ajuda" id="ns_numero_ajuda"></div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-5">
                                    <?php $campoBusca('ns_destinatario', 'Cliente', ['obrigatorio' => true, 'placeholder' => 'Escolha o cliente']) ?>
                                </div>
                                <div class="col-12 col-sm-6 col-md-4">
                                    <div class="form-group">
                                        <label for="ns_data_emissao">Data de emissão</label>
                                        <input type="date" id="ns_data_emissao" class="form-control" value="<?= date('Y-m-d') ?>">
                                        <div class="ajuda">Outra data que não hoje exige a permissão 031.07.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-sm-6 col-md-4">
                                    <div class="form-group">
                                        <label for="ns_setor" id="ns_setor_rotulo">Setor de estoque</label>
                                        <select id="ns_setor" class="form-control"><option value="">O da transação</option></select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4">
                                    <?php $campoBusca('ns_plano', 'Plano financeiro', ['placeholder' => 'O da transação']) ?>
                                </div>
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="ns_vendedores_lista">Vendedores</label>
                                        <div class="d-flex flex-wrap align-items-center" style="gap:.35rem" id="ns_vendedores_lista"></div>
                                        <div class="mt-1">
                                            <button type="button" class="btn btn-sm btn-outline-secondary" id="ns_vendedor_incluir"><i class="fas fa-user-plus mr-1"></i> Incluir vendedor</button>
                                        </div>
                                        <div class="ajuda">O vendedor inicial vem do cliente ou de quem lança, como em Parâmetros do sistema. Trocar exige a permissão 031.03.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6">
                                    <?php $campoBusca('ns_centro', 'Centro de custo', ['placeholder' => 'O da transação']) ?>
                                </div>
                                <div class="col-12 col-md-6">
                                    <?php $campoBusca('ns_projeto', 'Projeto', ['placeholder' => 'Sem projeto']) ?>
                                </div>
                                <div class="col-12 col-md-6">
                                    <?php $campoBusca('ns_atividade', 'Atividade do projeto', ['placeholder' => 'Escolha o projeto antes']) ?>
                                </div>
                                <div class="col-12 col-sm-6 col-md-4">
                                    <div class="form-group">
                                        <label for="ns_consumidor_final">Consumidor final</label>
                                        <select id="ns_consumidor_final" class="form-control">
                                            <option value="">O do cadastro</option>
                                            <option value="S">Sim</option>
                                            <option value="N">Não</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-12 col-sm-6 col-md-4">
                                    <div class="form-group">
                                        <label for="ns_presenca">Presença do comprador</label>
                                        <select id="ns_presenca" class="form-control">
                                            <option value="">A da empresa</option>
                                            <option value="0">Não se aplica</option>
                                            <option value="1">Presencial</option>
                                            <option value="2">Pela internet</option>
                                            <option value="3">Por telefone</option>
                                            <option value="4">Entrega em domicílio (NFC-e)</option>
                                            <option value="5">Presencial, fora do estabelecimento</option>
                                            <option value="6">Outros</option>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-12 col-md-4">
                                    <div class="form-group">
                                        <label for="ns_tabela">Tabela de preços</label>
                                        <select id="ns_tabela" class="form-control"><option value="">A do cliente</option></select>
                                        <div class="ajuda">Outra tabela que não a do cliente exige a permissão 031.13.</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Devolução: nota de origem e os itens com o saldo que ainda pode ser devolvido -->
                    <div class="card d-none" id="ns_card_devolucao">
                        <div class="card-header"><h2 class="card-title">Nota devolvida</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-8">
                                    <?php $campoBusca('ns_nota_devolvida', 'Nota de origem', ['obrigatorio' => true, 'placeholder' => 'Escolha a nota que está sendo devolvida', 'ajuda' => 'Só notas de entrada do mesmo destinatário, desta empresa.']) ?>
                                </div>
                                <div class="col-12 col-md-4 d-flex align-items-start">
                                    <button type="button" class="btn btn-outline-secondary mt-md-4 w-100" id="ns_trazer_itens" disabled><i class="fas fa-download mr-1"></i> Trazer os itens</button>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Produtos -->
                    <div class="card d-none" id="ns_card_produtos">
                        <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                            <h2 class="card-title mb-0">Produtos</h2>
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="ns_produto_incluir"><i class="fas fa-plus mr-1"></i> Incluir produto</button>
                        </div>
                        <div class="card-body p-0">
                            <div class="d-none" id="ns_lote"><div class="px-3 py-2 border-bottom d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                                <span class="ajuda mb-0" id="ns_lote_texto" aria-live="polite"></span>
                                <div class="btn-group">
                                    <button type="button" class="btn btn-sm btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-layer-group mr-1"></i> <span id="ns_lote_rotulo">Aplicar a todos</span></button>
                                    <div class="dropdown-menu dropdown-menu-right">
                                    <a class="dropdown-item" href="#" data-lote="situacao"><i class="fas fa-gift fa-fw mr-2 text-muted"></i>Situação do item</a>
                                    <a class="dropdown-item" href="#" data-lote="unidade"><i class="fas fa-ruler fa-fw mr-2 text-muted"></i>Unidade de medida</a>
                                    <a class="dropdown-item" href="#" data-lote="cfop"><i class="fas fa-hashtag fa-fw mr-2 text-muted"></i>CFOP</a>
                                    <div class="dropdown-divider"></div>
                                    <a class="dropdown-item" href="#" data-lote="origem"><i class="fas fa-globe-americas fa-fw mr-2 text-muted"></i>Origem da mercadoria</a>
                                    <a class="dropdown-item" href="#" data-lote="icms"><i class="fas fa-balance-scale fa-fw mr-2 text-muted"></i>ICMS</a>
                                    <a class="dropdown-item" href="#" data-lote="ipi"><i class="fas fa-balance-scale fa-fw mr-2 text-muted"></i>IPI</a>
                                    <a class="dropdown-item" href="#" data-lote="pis_cofins"><i class="fas fa-balance-scale fa-fw mr-2 text-muted"></i>PIS/COFINS</a>
                                    <a class="dropdown-item" href="#" data-lote="ibscbs"><i class="fas fa-landmark fa-fw mr-2 text-muted"></i>IBS/CBS</a>
                                    <a class="dropdown-item" href="#" data-lote="regra"><i class="fas fa-undo fa-fw mr-2 text-muted"></i>Voltar à regra fiscal</a>
                                    <a class="dropdown-item" href="#" data-lote="credito_presumido"><i class="fas fa-hand-holding-usd fa-fw mr-2 text-muted"></i>Crédito presumido</a>
                                    <div class="dropdown-divider"></div>
                                    <a class="dropdown-item d-none" href="#" data-lote="rastreabilidade" id="ns_lote_rastreabilidade"><i class="fas fa-route fa-fw mr-2 text-muted"></i>Rastreabilidade da NF-e</a>
                                    <a class="dropdown-item" href="#" data-lote="ordem_compra"><i class="fas fa-file-signature fa-fw mr-2 text-muted"></i>Ordem de compra do cliente</a>
                                    <a class="dropdown-item" href="#" data-lote="drawback" id="ns_lote_drawback"><i class="fas fa-ship fa-fw mr-2 text-muted"></i>Drawback</a>
                                    </div>
                                </div>
                            </div></div>
                            <table class="table grid-padrao mb-0 ns-itens" id="ns_tabela_produtos">
                                <thead>
                                    <tr>
                                        <th class="ns-col-marca"><input type="checkbox" id="ns_marcar_todos" aria-label="Marcar todos os produtos"></th>
                                        <th>Produto</th>
                                        <th class="text-right ns-col-qtd">Qtde</th>
                                        <th class="text-right ns-col-valor">Unitário</th>
                                        <th class="text-right ns-col-valor d-none d-md-table-cell">Desconto</th>
                                        <th class="text-right d-none d-sm-table-cell">Total</th>
                                        <th class="ns-col-acoes"><span class="sr-only">Ações</span></th>
                                    </tr>
                                </thead>
                                <tbody></tbody>
                            </table>
                            <div class="ajuda px-3 py-2 ns-vazio" id="ns_produtos_vazio">Nenhum produto. Use "Incluir produto"<span class="ns-so-devolucao"> ou traga os itens da nota devolvida</span>.</div>
                        </div>
                    </div>

                    <!-- Serviços -->
                    <div class="card d-none" id="ns_card_servicos">
                        <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                            <h2 class="card-title mb-0">Serviços</h2>
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="ns_servico_incluir"><i class="fas fa-plus mr-1"></i> Incluir serviço</button>
                        </div>
                        <div class="card-body p-0">
                            <table class="table grid-padrao mb-0 ns-itens" id="ns_tabela_servicos">
                                <thead>
                                    <tr>
                                        <th>Serviço</th>
                                        <th class="text-right ns-col-qtd">Qtde</th>
                                        <th class="text-right ns-col-valor">Unitário</th>
                                        <th class="text-right ns-col-valor d-none d-md-table-cell">Desconto</th>
                                        <th class="text-right d-none d-sm-table-cell">Total</th>
                                        <th class="ns-col-acoes"><span class="sr-only">Ações</span></th>
                                    </tr>
                                </thead>
                                <tbody></tbody>
                            </table>
                            <div class="ajuda px-3 py-2 ns-vazio" id="ns_servicos_vazio">Nenhum serviço. Use "Incluir serviço".</div>
                            <div class="px-3 py-2 border-top">
                                <div class="custom-control custom-checkbox">
                                    <input type="checkbox" class="custom-control-input" id="ns_subtrair_iss">
                                    <label class="custom-control-label" for="ns_subtrair_iss">Descontar o ISS retido do total da nota e das parcelas</label>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Exportação: só com o destinatário do exterior (UF EX) -->
                    <div class="card d-none" id="ns_card_exportacao">
                        <div class="card-header"><h2 class="card-title">Exportação</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="ns_local_embarque" class="obrigatorio">Local de embarque</label>
                                        <input type="text" id="ns_local_embarque" class="form-control" maxlength="60" placeholder="Porto, aeroporto ou fronteira">
                                    </div>
                                </div>
                                <div class="col-6 col-md-2">
                                    <div class="form-group">
                                        <label for="ns_uf_embarque" class="obrigatorio">UF de embarque</label>
                                        <select id="ns_uf_embarque" class="form-control">
                                            <option value=""></option>
                                            <?php foreach ($ufs as $sigla => $nomeUf): if ($sigla === 'EX') continue; ?>
                                                <option value="<?= esc($sigla) ?>" title="<?= esc($nomeUf) ?>"><?= esc($sigla) ?></option>
                                            <?php endforeach ?>
                                        </select>
                                    </div>
                                </div>
                                <div class="col-6 col-md-4 ns-moeda d-none">
                                    <div class="form-group">
                                        <label for="ns_moeda">Moeda</label>
                                        <select id="ns_moeda" class="form-control"><option value="">Real</option></select>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3 ns-moeda d-none">
                                    <div class="form-group">
                                        <label for="ns_moeda_indice">Cotação</label>
                                        <input type="text" inputmode="decimal" id="ns_moeda_indice" class="form-control text-right" placeholder="0,0000">
                                    </div>
                                </div>
                            </div>
                            <div class="ajuda mb-3">Os itens recebem CFOP 7.xxx. O drawback (ato concessório) é informado em cada item, nas ações (CFOPs 7.127 e 7.211).</div>
                        </div>
                    </div>

                    <!-- Parcelas -->
                    <div class="card d-none" id="ns_card_parcelas">
                        <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                            <h2 class="card-title mb-0" id="ns_parcelas_titulo">Parcelas a receber</h2>
                            <div class="d-flex flex-wrap" style="gap:.35rem">
                                <button type="button" class="btn btn-sm btn-outline-secondary" id="ns_parcelas_editar"><i class="fas fa-pen mr-1"></i> Editar parcelas</button>
                                <button type="button" class="btn btn-sm btn-outline-secondary d-none" id="ns_parcelas_refazer"><i class="fas fa-redo mr-1"></i> Refazer pela forma</button>
                            </div>
                        </div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="ns_forma">Forma de pagamento</label>
                                        <select id="ns_forma" class="form-control"><option value="">Personalizada (parcelas digitadas)</option></select>
                                        <div class="ajuda" id="ns_forma_ajuda">A do cliente vem preenchida. Trocar exige 031.02; sem forma (parcelas digitadas), 031.11.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-6 ns-so-cliente">
                                    <?php $campoBusca('ns_responsavel', 'Responsável financeiro', ['placeholder' => 'O próprio cliente', 'ajuda' => 'Gera também os títulos para outro cliente pagar (permissão 031.14).']) ?>
                                </div>
                                <div class="col-12 col-sm-6 col-md-4 ns-so-cliente">
                                    <div class="form-group">
                                        <label for="ns_adicional">Adicional financeiro</label>
                                        <input type="text" inputmode="decimal" id="ns_adicional" class="form-control text-right" value="0,00">
                                        <div class="ajuda">Soma no total a receber (permissão 031.21).</div>
                                    </div>
                                </div>
                            </div>
                            <div>
                                <table class="table table-sm grid-padrao mb-1" id="ns_tabela_parcelas">
                                    <thead><tr><th class="ns-col-parcela">Parcela</th><th>Vencimento</th><th class="text-right">Valor</th><th class="d-none d-md-table-cell">Tipo</th><th class="ns-col-acoes"><span class="sr-only">Ações</span></th></tr></thead>
                                    <tbody></tbody>
                                </table>
                            </div>
                            <div class="ajuda mb-3" id="ns_parcelas_ajuda">As parcelas seguem a forma de pagamento e o total da nota.</div>
                        </div>
                    </div>

                    <div class="secoes-recolhiveis">
                        <!-- Notas referenciadas -->
                        <div class="card">
                            <div class="card-header">
                                <a data-toggle="collapse" href="#ns_secao_referenciadas" role="button" aria-expanded="false" aria-controls="ns_secao_referenciadas">
                                    <span>Notas referenciadas <small class="d-none d-md-inline">· obrigatórias na complementar e em transações que exigem</small> <span class="badge badge-secondary" id="ns_qtd_referenciadas"></span></span>
                                    <i class="fas fa-angle-down"></i>
                                </a>
                            </div>
                            <div id="ns_secao_referenciadas" class="collapse">
                                <div class="card-body">
                                    <div id="ns_lista_referenciadas"></div>
                                    <button type="button" class="btn btn-sm btn-outline-secondary" id="ns_referenciada_incluir"><i class="fas fa-plus mr-1"></i> Incluir nota referenciada</button>
                                </div>
                            </div>
                        </div>

                        <!-- Transporte e volumes -->
                        <div class="card">
                            <div class="card-header">
                                <a data-toggle="collapse" href="#ns_secao_transporte" role="button" aria-expanded="false" aria-controls="ns_secao_transporte">
                                    <span>Transporte e volumes <small class="d-none d-md-inline">· frete, transportadora, veículo, volumes, seguro e outras despesas</small></span>
                                    <i class="fas fa-angle-down"></i>
                                </a>
                            </div>
                            <div id="ns_secao_transporte" class="collapse">
                                <div class="card-body pb-1">
                                    <div class="row">
                                        <div class="col-12 col-md-4">
                                            <div class="form-group">
                                                <label for="ns_frete">Frete</label>
                                                <select id="ns_frete" class="form-control">
                                                    <option value="">Sem informação</option>
                                                    <option value="C">Por conta do emitente</option>
                                                    <option value="F">Por conta do destinatário</option>
                                                    <option value="T">Por conta de terceiros</option>
                                                    <option value="R">Transporte próprio do emitente</option>
                                                    <option value="D">Transporte próprio do destinatário</option>
                                                    <option value="S">Sem frete</option>
                                                </select>
                                            </div>
                                        </div>
                                        <div class="col-12 col-md-8">
                                            <?php $campoBusca('ns_transportadora', 'Transportadora', ['placeholder' => 'Sem transportadora']) ?>
                                        </div>
                                        <div class="col-6 col-md-3">
                                            <div class="form-group">
                                                <label for="ns_placa">Placa do veículo</label>
                                                <input type="text" id="ns_placa" class="form-control" maxlength="8" autocomplete="off">
                                            </div>
                                        </div>
                                        <div class="col-6 col-md-2">
                                            <div class="form-group">
                                                <label for="ns_uf_placa">UF da placa</label>
                                                <select id="ns_uf_placa" class="form-control">
                                                    <option value=""></option>
                                                    <?php foreach ($ufs as $sigla => $nomeUf): if ($sigla === 'EX') continue; ?>
                                                        <option value="<?= esc($sigla) ?>" title="<?= esc($nomeUf) ?>"><?= esc($sigla) ?></option>
                                                    <?php endforeach ?>
                                                </select>
                                            </div>
                                        </div>
                                        <div class="col-12 col-md-3">
                                            <div class="form-group">
                                                <label for="ns_rntc">RNTC</label>
                                                <input type="text" id="ns_rntc" class="form-control" maxlength="20">
                                            </div>
                                        </div>
                                        <div class="col-6 col-md-2">
                                            <div class="form-group">
                                                <label for="ns_valor_frete">Valor do frete</label>
                                                <input type="text" inputmode="decimal" id="ns_valor_frete" class="form-control text-right ns-valor-total" value="0,00">
                                            </div>
                                        </div>
                                        <div class="col-6 col-md-2">
                                            <div class="form-group">
                                                <label for="ns_valor_seguro">Seguro</label>
                                                <input type="text" inputmode="decimal" id="ns_valor_seguro" class="form-control text-right ns-valor-total" value="0,00">
                                            </div>
                                        </div>
                                        <div class="col-12 col-md-4">
                                            <div class="form-group">
                                                <div class="d-flex justify-content-between align-items-baseline">
                                                    <label for="outras_despesas" class="mb-1">Outras despesas</label>
                                                    <a href="#" role="button" id="btn_composicao_despesas" class="small text-nowrap" title="Montar o valor pelas despesas cadastradas"><i class="fas fa-list-ul mr-1"></i>Composição</a>
                                                </div>
                                                <input type="text" class="form-control text-right" id="outras_despesas" value="0,00" inputmode="decimal" autocomplete="off">
                                                <div class="ajuda" id="resumo_composicao_despesas"></div>
                                            </div>
                                        </div>
                                    </div>
                                    <div class="row">
                                        <div class="col-6 col-md-2">
                                            <div class="form-group">
                                                <label for="ns_vol_quantidade">Volumes</label>
                                                <input type="text" inputmode="numeric" id="ns_vol_quantidade" class="form-control text-right">
                                            </div>
                                        </div>
                                        <div class="col-6 col-md-3">
                                            <div class="form-group">
                                                <label for="ns_vol_especie">Espécie</label>
                                                <input type="text" id="ns_vol_especie" class="form-control" maxlength="30" placeholder="Caixa, fardo…">
                                            </div>
                                        </div>
                                        <div class="col-6 col-md-3">
                                            <div class="form-group">
                                                <label for="ns_vol_marca">Marca</label>
                                                <input type="text" id="ns_vol_marca" class="form-control" maxlength="30">
                                            </div>
                                        </div>
                                        <div class="col-6 col-md-4">
                                            <div class="form-group">
                                                <label for="ns_vol_numero">Numeração</label>
                                                <input type="text" id="ns_vol_numero" class="form-control" maxlength="30">
                                            </div>
                                        </div>
                                        <div class="col-6 col-md-3">
                                            <div class="form-group">
                                                <label for="ns_vol_peso_bruto">Peso bruto (kg)</label>
                                                <input type="text" inputmode="decimal" id="ns_vol_peso_bruto" class="form-control text-right">
                                            </div>
                                        </div>
                                        <div class="col-6 col-md-3">
                                            <div class="form-group">
                                                <label for="ns_vol_peso_liquido">Peso líquido (kg)</label>
                                                <input type="text" inputmode="decimal" id="ns_vol_peso_liquido" class="form-control text-right">
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Observações -->
                        <div class="card">
                            <div class="card-header">
                                <a data-toggle="collapse" href="#ns_secao_observacoes" role="button" aria-expanded="false" aria-controls="ns_secao_observacoes">
                                    <span>Observações <small class="d-none d-md-inline">· da nota e dados adicionais</small></span>
                                    <i class="fas fa-angle-down"></i>
                                </a>
                            </div>
                            <div id="ns_secao_observacoes" class="collapse">
                                <div class="card-body pb-1">
                                    <div class="form-group">
                                        <label for="ns_observacoes">Observações da nota</label>
                                        <textarea id="ns_observacoes" class="form-control" rows="3" maxlength="2000"></textarea>
                                    </div>
                                    <div class="form-group">
                                        <label for="ns_dados_adicionais">Dados adicionais (informações complementares da NF-e)</label>
                                        <textarea id="ns_dados_adicionais" class="form-control" rows="3" maxlength="2000"></textarea>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Totais e conferência (prévia da API) -->
                <div class="col-lg-4 col-xl-3">
                    <div class="card ns-resumo">
                        <div class="card-header"><h2 class="card-title">Totais</h2></div>
                        <div class="card-body">
                            <div class="form-group mb-2">
                                <label for="ns_desconto_geral" class="mb-1">Desconto geral (R$)</label>
                                <input type="text" class="form-control text-right" id="ns_desconto_geral" inputmode="decimal" placeholder="0,00" autocomplete="off">
                                <div class="ajuda">Rateado entre os produtos, além do desconto de cada item.</div>
                            </div>
                            <dl class="row mb-2 small" id="ns_totais">
                                <dt class="col-7 font-weight-normal">Produtos</dt><dd class="col-5 text-right mb-1" data-total="produtos">R$ 0,00</dd>
                                <dt class="col-7 font-weight-normal">Serviços</dt><dd class="col-5 text-right mb-1" data-total="servicos">R$ 0,00</dd>
                                <dt class="col-7 font-weight-normal">Descontos</dt><dd class="col-5 text-right mb-1" data-total="desconto">R$ 0,00</dd>
                                <dt class="col-7 font-weight-normal">Frete, seguro e outras</dt><dd class="col-5 text-right mb-1" data-total="acessorias">R$ 0,00</dd>
                                <dt class="col-7 font-weight-normal">ICMS</dt><dd class="col-5 text-right mb-1" data-total="icms">R$ 0,00</dd>
                                <dt class="col-7 font-weight-normal">ICMS ST</dt><dd class="col-5 text-right mb-1" data-total="st">R$ 0,00</dd>
                                <dt class="col-7 font-weight-normal">IPI</dt><dd class="col-5 text-right mb-1" data-total="ipi">R$ 0,00</dd>
                                <dt class="col-7 font-weight-normal d-none" data-so-servico>ISS</dt><dd class="col-5 text-right mb-1 d-none" data-so-servico data-total="iss">R$ 0,00</dd>
                                <dt class="col-7 font-weight-normal d-none" data-so-servico>ISS retido</dt><dd class="col-5 text-right mb-1 d-none" data-so-servico data-total="iss_retido">R$ 0,00</dd>
                                <dt class="col-7 font-weight-normal d-none" data-so-servico>Retenções descontadas</dt><dd class="col-5 text-right mb-1 d-none" data-so-servico data-total="retencoes">R$ 0,00</dd>
                                <dt class="col-7 font-weight-normal">Adicional financeiro</dt><dd class="col-5 text-right mb-1" data-total="adicional_financeiro">R$ 0,00</dd>
                            </dl>
                            <div class="d-flex justify-content-between align-items-baseline border-top pt-2">
                                <span class="font-weight-bold">Total da nota</span>
                                <span class="h5 mb-0" id="ns_total">R$ 0,00</span>
                            </div>
                            <div class="ajuda mt-1" id="ns_previa_situacao">Escolha a empresa, a transação, o destinatário e os itens para calcular.</div>
                            <div id="ns_previa_problemas" class="mt-2" aria-live="polite"></div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('financial/billings') ?>" class="btn btn-outline-secondary" id="ns_cancelar">Cancelar</a>
                <button type="button" id="ns_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>

<style>
    /* Exclusivo da nota de saída: colunas de digitação dos itens (sem rolagem lateral até 390 px) */
    .nota-saida .ns-itens td { vertical-align: middle; }
    #ns_janela .table td:first-child { white-space: normal; overflow-wrap: anywhere; }
    .nota-saida .ns-col-marca { width: 36px; text-align: center; }
    .nota-saida .ns-col-qtd { width: 90px; }
    .nota-saida .ns-col-valor { width: 120px; }
    .nota-saida .ns-col-acoes { width: 76px; white-space: nowrap; text-align: right; }
    .nota-saida .ns-itens input.form-control { min-width: 0; padding-left: .4rem; padding-right: .4rem; }
    .nota-saida .ns-itens:has(tbody tr) + .ns-vazio { display: none; }
    @media (min-width: 992px) { .nota-saida .ns-resumo { position: sticky; top: 1rem; } }
    @media (max-width: 575.98px) {
        .nota-saida .ns-col-qtd { width: 64px; }
        .nota-saida .ns-col-valor { width: 84px; }
        .nota-saida .ns-col-marca { width: 26px; }
        .nota-saida .ns-itens .grid-titulo, .nota-saida .ns-itens .grid-subtitulo { overflow-wrap: anywhere; }
        .nota-saida .ns-col-acoes { width: 60px; }
        .nota-saida .ns-itens td, .nota-saida .ns-itens th { padding-left: .3rem; padding-right: .3rem; }
        .nota-saida .ns-itens, .nota-saida #ns_tabela_parcelas { table-layout: fixed; width: 100%; }
        .nota-saida .ns-col-parcela { width: 58px; }
        .nota-saida #ns_tabela_parcelas td, .nota-saida #ns_tabela_parcelas th { padding-left: .3rem; padding-right: .3rem; }
        .nota-saida .ns-itens td:first-child { overflow-wrap: anywhere; }
    }
</style>
<?= $this->endSection() ?>
