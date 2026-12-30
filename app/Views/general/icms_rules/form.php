<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$novo = $method == 'create';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova regra de ICMS', 'edit' => 'Alterar regra de ICMS', 'view' => 'Regra de ICMS'][$method] ?? '';

/** Select vazio que o JS preenche com as opções da API (GET /regra_icms/filtros). */
$select = fn(string $id, string $rotulo, string $classe = 'col-12 col-md-4', string $extra = '') => '<div class="' . $classe . '"><div class="form-group">
    <label for="' . $id . '">' . $rotulo . '</label>
    <select id="' . $id . '" class="form-control" ' . $extra . ' ' . $bloqueio . '></select>
</div></div>';

/** Campo numérico com o sufixo (%, R$). `campo` marca o campo para o JS ligar/desligar pelo tratamento. */
$numero = fn(string $id, string $rotulo, string $classe = 'col-6 col-md-4 col-xl-3', string $sufixo = '%', string $campo = '') => '<div class="' . $classe . '"><div class="form-group" ' . ($campo ? 'data-campo="' . $campo . '"' : '') . '>
    <label for="' . $id . '">' . $rotulo . '</label>
    <div class="input-group">
        ' . ($sufixo === 'R$' ? '<div class="input-group-prepend"><span class="input-group-text">R$</span></div>' : '') . '
        <input type="text" id="' . $id . '" class="form-control text-right numero" inputmode="decimal" placeholder="0,00" ' . $bloqueio . '>
        ' . ($sufixo !== 'R$' ? '<div class="input-group-append"><span class="input-group-text">' . $sufixo . '</span></div>' : '') . '
    </div>
</div></div>';

/** Chave liga/desliga. */
$chave = fn(string $id, string $rotulo, string $campo = '') => '<div class="custom-control custom-switch mb-2" ' . ($campo ? 'data-campo="' . $campo . '"' : '') . '>
    <input type="checkbox" class="custom-control-input" id="' . $id . '" ' . $bloqueio . '>
    <label class="custom-control-label" for="' . $id . '">' . $rotulo . '</label>
</div>';

/** Lista específica (cidades, transações, produtos, CNAEs): contagem, botão Adicionar e a tabela de itens. */
$lista = fn(string $id, string $botao) => '<div class="lista-regra" id="parte_' . $id . '">
    <div class="d-flex justify-content-between align-items-center mb-1">
        <span class="small text-muted" id="qtd_' . $id . '"></span>
        ' . ($leitura ? '' : '<button type="button" class="btn btn-sm btn-outline-primary btn-adicionar" data-lista="' . $id . '"><i class="fas fa-plus mr-1"></i> ' . $botao . '</button>') . '
    </div>
    <div class="table-responsive mb-3"><table class="table table-sm grid-padrao itens-regra mb-0"><tbody id="lista_' . $id . '"></tbody></table></div>
</div>';

/** Texto longo com o menu das marcas que a nota troca por valores (ListBox1 do desktop). */
$textoComMarcas = fn(string $id, string $rotulo, string $campo = '') => '<div class="form-group" ' . ($campo ? 'data-campo="' . $campo . '"' : '') . '>
    <div class="d-flex justify-content-between align-items-end mb-1">
        <label for="' . $id . '" class="mb-0">' . $rotulo . '</label>
        ' . ($leitura ? '' : '<div class="btn-group"><button type="button" class="btn btn-sm btn-link dropdown-toggle p-0" data-toggle="dropdown" aria-expanded="false">Inserir valor da nota</button>
            <div class="dropdown-menu dropdown-menu-right menu-marcas" data-alvo="' . $id . '"></div></div>') . '
    </div>
    <textarea id="' . $id . '" class="form-control" rows="2" maxlength="65000" ' . $bloqueio . '></textarea>
</div>';
?>

<style>
    .prioridade-regra { display: inline-flex; align-items: center; justify-content: center; width: 1.6rem; height: 1.6rem; border-radius: 50%; font-weight: 600; font-size: .8rem; }
    .prioridade-1 { background: #fde8e8; color: #b42318; }
    .prioridade-2 { background: #fff4e0; color: #9a5b00; }
    .prioridade-3 { background: #e8f1fb; color: #1d5fa8; }
    .itens-regra td { vertical-align: middle; }
    .ufs-grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(4.2rem, 1fr)); gap: .1rem .5rem; }
    .origens-grade { display: grid; grid-template-columns: repeat(auto-fill, minmax(320px, 1fr)); gap: .15rem 1rem; }
    .tipos-produto { display: grid; grid-template-columns: repeat(auto-fill, minmax(210px, 1fr)); gap: .15rem 1rem; }
    .tela .obrigatorio::after { content: " *"; color: #d33; }
    .campo-desligado { opacity: .5; }
    .menu-marcas { max-height: 18rem; overflow-y: auto; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes" id="selos_regra"></div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>" data-copiar="<?= (int) ($copiar ?? 0) ?>"
    <?= bloqueio_permissao('034.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('034.02', 'data-aviso-copiar') ?> <?= bloqueio_permissao('034.04', 'data-aviso-excluir') ?>>
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="alert alert-warning py-2 small d-none" id="aviso_sem_uf">Esta regra não tem UF gravada e por isso não entra no cálculo (nem no desktop). Ao salvar, ela passa a valer para as UFs marcadas aqui.</div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">Regra</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" id="descricao" class="form-control" maxlength="100" autocomplete="off" placeholder="Ex.: VENDA DENTRO DO ESTADO" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <?= $select('empresa', 'Empresa', 'col-12 col-sm-6 col-lg-3') ?>
                        <?= $select('tipo_transacao', 'Tipo de transação', 'col-12 col-sm-6 col-lg-3') ?>
                    </div>
                    <?= $chave('inverter', 'Inverter emitente e destinatário (a condição do emitente vale para quem recebe; ex.: compras)') ?>
                    <p class="ajuda mt-0" id="ajuda_prioridade"></p>
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-xl-6">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title" id="titulo_emitente">Emitente</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('uf_emitente', 'UF', 'col-12 col-md-6') ?>
                                <?= $select('regime_emitente', 'Regime tributário', 'col-12 col-md-6') ?>
                                <?= $select('suframa_emitente', 'SUFRAMA', 'col-12 col-md-6') ?>
                                <?= $select('atividade_emitente', 'Tipo de empresa', 'col-12 col-md-6') ?>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-xl-6">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title" id="titulo_destinatario">Destinatário</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $select('contribuinte', 'Contribuinte', 'col-12 col-md-6') ?>
                                <?= $select('consumidor_final', 'Consumidor final', 'col-12 col-md-6') ?>
                                <?= $select('regime_destinatario', 'Regime tributário', 'col-12 col-md-6') ?>
                                <?= $select('suframa_destinatario', 'SUFRAMA', 'col-12 col-md-6') ?>
                                <?= $select('atividade_destinatario', 'Tipo de empresa', 'col-12 col-md-6') ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">UFs e cidades do destinatário</h2></div>
                <div class="card-body pb-1">
                    <?= $chave('todas_ufs', 'Todas as UFs') ?>
                    <div class="ufs-grade mb-3" id="ufs_destino"></div>
                    <div class="row"><?= $select('aplic_local', 'Cidades', 'col-12 col-md-6') ?></div>
                    <?= $lista('local', 'Adicionar cidade') ?>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Origem da mercadoria</h2></div>
                <div class="card-body pb-1">
                    <?= $chave('todas_origens', 'Todas as origens') ?>
                    <div class="origens-grade mb-3" id="origens"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Transações</h2></div>
                <div class="card-body pb-1">
                    <div class="row"><?= $select('aplic_trans', 'Tipo de aplicação', 'col-12 col-md-6') ?></div>
                    <?= $lista('trans', 'Adicionar transação') ?>
                    <p class="ajuda" id="aviso_trans_ocultas" style="display:none"></p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Produtos</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('aplic_prod', 'Tipo de aplicação', 'col-12 col-lg-7') ?>
                        <?= $select('lista_produto', 'Específica por', 'col-12 col-lg-5') ?>
                    </div>
                    <?= $lista('prod', 'Adicionar') ?>
                    <div id="parte_condicional">
                        <div class="row" id="campos_condicional"></div>
                        <label class="small obrigatorio mb-1">Tipos de produto</label>
                        <div class="tipos-produto mb-3" id="tipos_produto"></div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Atividades (CNAE) do cliente</h2></div>
                <div class="card-body pb-1">
                    <div class="row"><?= $select('aplic_ativ', 'Tipo de aplicação', 'col-12 col-md-6') ?></div>
                    <p class="ajuda mt-0">O percentual de CTM de cada CNAE é usado no cálculo do ST pela carga tributária média.</p>
                    <?= $lista('ativ', 'Adicionar CNAE') ?>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">ICMS</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('tratamento', '<span id="rotulo_tratamento">CST</span>', 'col-12 col-lg-8') ?>
                        <?= $select('creditar', 'Creditar o ICMS', 'col-6 col-lg-4') ?>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_tratamento">Os campos que o tratamento não usa ficam desligados; ao trocar o tratamento eles são zerados, como no desktop.</p>
                    <div class="row">
                        <?= $numero('aliquota', 'Alíquota', 'col-6 col-md-4 col-xl-2', '%', 'aliquota') ?>
                        <?= $numero('incidencia', 'Incidência (base)', 'col-6 col-md-4 col-xl-2', '%', 'incidencia') ?>
                        <?= $numero('recolhido', 'Recolhido', 'col-6 col-md-4 col-xl-2', '%', 'recolhido') ?>
                        <?= $numero('diferimento', 'Diferimento', 'col-6 col-md-4 col-xl-2', '%', 'diferimento') ?>
                        <?= $numero('monofasico', 'Monofásico (por unidade)', 'col-6 col-md-4 col-xl-2', 'R$', 'monofasico') ?>
                        <div class="col-6 col-md-4 col-xl-2"><div class="form-group">
                            <label for="indice_ecf">Índice ECF</label>
                            <input type="text" id="indice_ecf" class="form-control text-uppercase" maxlength="2" autocomplete="off" <?= $bloqueio ?>>
                        </div></div>
                    </div>
                    <?= $chave('mensal', 'Usar a alíquota mensal do Simples Nacional (tabela de alíquotas do ICMS por mês)', 'mensal') ?>
                    <?= $chave('desoneracao', 'Usar a desoneração do ICMS', 'desoneracao') ?>
                    <?= $chave('subtrai_desconto', 'Subtrair o desconto (explícito) da base do ICMS') ?>
                    <?= $chave('frete_base', 'Frete na base do ICMS') ?>
                    <div id="parte_importacao" class="border rounded p-2 mb-3">
                        <div class="small font-weight-bold mb-1">Importação <span class="text-muted font-weight-normal" id="ajuda_importacao">(só com o emitente do exterior: UF "EX")</span></div>
                        <?= $chave('pis_base', 'PIS na base do ICMS') ?>
                        <?= $chave('cofins_base', 'COFINS na base do ICMS') ?>
                        <?= $chave('ii_base', 'II na base do ICMS') ?>
                        <?= $chave('calculo_importacao', 'Usar o cálculo de importação') ?>
                        <?= $chave('total_nf_base', 'Total da nota igual à base do ICMS') ?>
                    </div>
                    <?= $textoComMarcas('justificativa', 'Justificativa (alíquota, incidência e diferimento)', 'justificativa') ?>
                </div>
            </div>

            <div class="card" id="card_st">
                <div class="card-header"><h2 class="card-title">ICMS/ST (substituição tributária)</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $numero('aliquota_st', 'Alíquota', 'col-6 col-md-4 col-xl-2', '%', 'st') ?>
                        <?= $numero('incidencia_st', 'Incidência', 'col-6 col-md-4 col-xl-2', '%', 'st') ?>
                        <?= $numero('mva', 'M.V.A.', 'col-6 col-md-4 col-xl-2', '%', 'st') ?>
                        <?= $select('aplicacao_mva', 'Aplicar a M.V.A. como', 'col-6 col-md-4 col-xl-3', 'data-grupo-st') ?>
                        <?= $select('calculo_st', 'Cálculo do ST', 'col-12 col-md-4 col-xl-3', 'data-grupo-st') ?>
                    </div>
                    <div class="row">
                        <?= $select('base_st', 'Base do ICMS/ST', 'col-6 col-md-4 col-xl-3', 'data-grupo-st') ?>
                        <?= $select('creditar_st', 'Creditar o ICMS/ST', 'col-6 col-md-4 col-xl-3') ?>
                    </div>
                    <?= $chave('soma_ipi_st', 'Somar o IPI na base do ICMS/ST', 'st') ?>
                    <?= $chave('soma_fcp_st', 'Somar o FCP na base do ICMS/ST', 'st') ?>
                    <?= $textoComMarcas('justificativa_st', 'Justificativa da substituição tributária', 'st') ?>
                    <div class="border rounded p-2 mb-3" id="parte_presumido">
                        <div class="small font-weight-bold mb-1">ICMS presumido (ICMS próprio para subtração do ST)</div>
                        <div class="row">
                            <?= $numero('aliquota_presumido', 'Alíquota', 'col-6 col-md-4 col-xl-2', '%', 'presumido') ?>
                            <?= $numero('incidencia_presumido', 'Incidência', 'col-6 col-md-4 col-xl-2', '%', 'presumido') ?>
                        </div>
                        <?= $chave('soma_ipi_presumido', 'Somar o IPI na base do ICMS presumido', 'presumido') ?>
                        <p class="ajuda mb-0" id="ajuda_presumido"></p>
                    </div>
                </div>
            </div>

            <div class="card" id="card_credito_presumido">
                <div class="card-header"><h2 class="card-title">Crédito presumido (benefício fiscal)</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4 col-xl-3"><div class="form-group">
                            <label for="credito_presumido_codigo">Código do benefício</label>
                            <input type="text" id="credito_presumido_codigo" class="form-control text-uppercase" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                        </div></div>
                        <?= $numero('credito_presumido_percentual', 'Percentual', 'col-12 col-md-4 col-xl-3') ?>
                    </div>
                    <p class="ajuda mt-0" id="ajuda_credito_presumido">Código do benefício fiscal da UF (8 ou 10 letras e números) e percentual do crédito, confirmados com a contabilidade. Não é o ICMS presumido do ST. A nota ainda não usa estes dados sozinha: informe o crédito nos produtos da nota de saída.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">DIFAL (diferencial de alíquota)</h2></div>
                <div class="card-body pb-1">
                    <?= $chave('calcular_difal', 'Calcular o DIFAL pela alíquota informada aqui') ?>
                    <div class="row" id="campos_difal">
                        <?= $numero('aliquota_difal', 'Alíquota interna do destino', 'col-6 col-md-4 col-xl-3') ?>
                        <?= $numero('incidencia_difal', 'Incidência', 'col-6 col-md-4 col-xl-3') ?>
                        <?= $select('base_difal', 'Base do DIFAL', 'col-12 col-md-4 col-xl-3') ?>
                    </div>
                    <p class="ajuda mt-0">O DIFAL só existe para destinatário consumidor final não contribuinte de outra UF.</p>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados adicionais da nota</h2></div>
                <div class="card-body pb-1">
                    <?= $textoComMarcas('dados_adicionais', 'Texto') ?>
                </div>
            </div>

            <?php if (!$leitura): ?>
                <?= $this->include('includes/regra_imposto_vigencia') ?>
            <?php endif ?>

            <?php if (!$novo): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/icms_rules') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-light border dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_regra"></div>
                    </div>
                    <a <?= bloqueio_permissao('034.03') ?> href="<?= base_url('general/icms_rules/edit/' . ($id ?? '')) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Alterar</a>
                <?php else: ?>
                    <?php if ($novo): ?>
                        <button type="button" class="btn btn-outline-secondary mr-auto" id="btn_copiar_regra"><i class="fas fa-copy mr-1"></i> Copiar de outra regra</button>
                    <?php endif ?>
                    <a href="<?= base_url('general/icms_rules' . ($novo ? '' : '/view/' . ($id ?? ''))) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_simular_regra" class="btn btn-outline-primary d-none"><i class="fas fa-calculator mr-1"></i> Simular</button>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
