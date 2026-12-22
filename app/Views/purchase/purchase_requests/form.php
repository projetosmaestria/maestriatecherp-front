<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
// Tipo do registro: P (produto, solic_compra), S (serviço, solic_servico) ou N (produto sem cadastro,
// solic_compra_sem_cadastro); na inclusão cada linha escolhe o tipo
$tipo = in_array($tipo ?? 'P', ['S', 'N'], true) ? $tipo : 'P';
$servico = $tipo === 'S';
$semCadastro = $tipo === 'N';
$titulo = $servico
    ? (['edit' => 'Editar solicitação de serviço', 'view' => 'Solicitação de serviço'][$method] ?? 'Solicitação de serviço')
    : ($semCadastro
        ? (['edit' => 'Editar solicitação de produto sem cadastro', 'view' => 'Solicitação de produto sem cadastro'][$method] ?? 'Solicitação de produto sem cadastro')
        : (['create' => 'Nova solicitação', 'edit' => 'Editar solicitação de compra', 'view' => 'Solicitação de compra'][$method] ?? 'Solicitação de compra'));
$numero = isset($id) ? ($servico || $semCadastro ? $tipo . '-' . $id : $id) : null;
$rotaRegistro = 'purchase/purchase_requests/' . ($servico ? 'servico/' : ($semCadastro ? 'sem_cadastro/' : ''));
$avisos = [
    'alterar' => '343.03', 'atender' => '343.06', 'rejeitar' => '343.06', 'aguardar' => '343.06', 'excluir' => '343.04',
    'cotacao' => '029.02', 'abrir-cotacao' => '029.01', 'ver-produto' => '009.01', 'outro' => '343.07', 'associar' => '343.03',
    'vincular' => '343.03', 'desvincular' => '343.03', 'abrir-orcamento' => '027.01', 'abrir-pedido' => '028.01', 'ver-nota' => '033.01',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisos), $avisos)));
?>

<style>
    /* Produtos da solicitação: um cartão por produto (a inclusão aceita vários; cada um vira uma solicitação) */
    .item-solicitacao { border: 1px solid var(--tn-borda); border-radius: var(--tn-raio-campo); padding: .75rem .75rem .25rem; margin-bottom: .75rem; background: var(--tn-cartao); }
    .item-solicitacao .form-group { margin-bottom: .5rem; }
    .item-solicitacao .is-solicitacao-aviso { font-size: .8rem; }
    .item-solicitacao .item-tipo { margin-bottom: .5rem; }
    body.tela-nova .item-solicitacao .form-control.item-data-urgente { border-color: #dc3545; color: #b02a37; font-weight: 600; }
    .item-solicitacao .anexos-servico { border-top: 1px dashed var(--tn-borda); padding-top: .5rem; margin-bottom: .5rem; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= $titulo ?><?= $numero !== null ? ' <small class="text-muted">nº ' . esc($numero) . '</small>' : '' ?></h1>
                <p id="solicitacao_subtitulo"><?= $method == 'create' ? 'O que precisa ser comprado ou contratado, quanto e para quando' : '' ?></p>
            </div>
            <div class="tela-acoes" id="selos_solicitacao"></div>
        </div>
    </div>
</div>

<div class="content tela" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <form id="form-solicitacao" novalidate onsubmit="return false">
            <?php if (isset($id)): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <input type="hidden" id="tipo_registro" value="<?= $tipo ?>">
            <datalist id="unidades_servico">
                <option value="UN">Unidade</option><option value="H">Hora</option><option value="DIA">Dia</option>
                <option value="M²">Metro quadrado</option><option value="M">Metro</option><option value="VB">Verba</option>
            </datalist>
            <datalist id="unidades_produto">
                <option value="UN">Unidade</option><option value="PC">Peça</option><option value="CX">Caixa</option><option value="KG">Quilo</option>
                <option value="M">Metro</option><option value="M²">Metro quadrado</option><option value="L">Litro</option><option value="KIT">Kit</option>
            </datalist>

            <div class="alert alert-light border d-none" id="aviso_situacao" role="status"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados da solicitação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                </select>
                                <div class="ajuda">Empresa que vai comprar os produtos ou contratar os serviços.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-xl-5">
                            <div class="form-group">
                                <label for="solicitante-texto" class="obrigatorio">Solicitante</label>
                                <div class="input-group">
                                    <input type="hidden" id="solicitante_id">
                                    <span id="solicitante-texto" class="form-control<?= $leitura ? ' bg-light' : '' ?>" tabindex="0" role="button" aria-label="Solicitante"></span>
                                    <?php if (! $leitura): ?>
                                        <div class="input-group-append"><button type="button" id="solicitante-buscar" class="btn btn-default" title="Escolher outro solicitante"><i class="fa fa-search"></i></button></div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">Quem precisa da compra: recebe o aviso quando ela for atendida ou rejeitada.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-xl-3">
                            <div class="form-group">
                                <label for="data">Data</label>
                                <input type="date" id="data" class="form-control" disabled>
                            </div>
                        </div>
                        <div class="col-12 col-md-9 col-xl-9">
                            <div class="form-group">
                                <label for="retrabalho-texto">Retrabalho</label>
                                <div class="input-group">
                                    <input type="hidden" id="retrabalho_id">
                                    <span id="retrabalho-texto" class="form-control<?= $leitura ? ' bg-light' : '' ?>" tabindex="0" role="button" aria-label="Retrabalho"></span>
                                    <?php if (! $leitura): ?>
                                        <div class="input-group-append"><button type="button" id="retrabalho-buscar" class="btn btn-default" title="Buscar"><i class="fa fa-search"></i></button></div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda">Opcional: o retrabalho que precisa desta compra<?= $method == 'create' ? ' (vale para todos os itens)' : '' ?>. Passa para o orçamento gerado.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title"><?= $method == 'create' ? 'Produtos e serviços' : ($servico ? 'Serviço' : ($semCadastro ? 'Produto sem cadastro' : 'Produto')) ?> <small class="text-muted" id="resumo_itens"></small></h2></div>
                <div class="card-body pb-2">
                    <div id="lista_itens"></div>
                    <?php if ($method == 'create'): ?>
                        <p class="ajuda mb-2">Cada linha vira uma solicitação. Produto: a data esperada já vem com o prazo de compra (do produto, do grupo ou da empresa) e, antes dele, a compra é urgente e pede a justificativa; a observação é obrigatória (para que é a compra); se o produto ainda não está no cadastro, use "Não achei o produto" e descreva o que precisa (o comprador cota e cadastra). Serviço: descreva o escopo (o que deve ser feito); se não achar o serviço no cadastro, descreva-o e o comprador associa ao cadastro.</p>
                        <button type="button" class="btn btn-light border" id="btn_adicionar_item"><i class="fas fa-plus mr-1"></i> Adicionar produto</button>
                        <button type="button" class="btn btn-light border" id="btn_adicionar_servico"><i class="fas fa-tools mr-1"></i> Adicionar serviço</button>
                    <?php endif ?>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="card d-none" id="card_andamento">
                    <div class="card-header"><h2 class="card-title">Andamento</h2></div>
                    <div class="card-body pb-1" id="andamento"></div>
                </div>
                <?php // Compra (orçamento/pedido ligado pela cotação ou vínculo direto) e Faturamento (notas de entrada do pedido): situação calculada pela API ?>
                <div class="card d-none" id="card_compra">
                    <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                        <h2 class="card-title mr-auto">Compra</h2>
                        <?php if ($leitura): ?>
                            <button type="button" id="btn_vincular" class="btn btn-sm btn-outline-secondary d-none" <?= bloqueio_permissao('343.03') ?>><i class="fas fa-link mr-1"></i> Vincular a orçamento/pedido</button>
                            <button type="button" id="btn_desvincular" class="btn btn-sm btn-outline-danger d-none" <?= bloqueio_permissao('343.03') ?>><i class="fas fa-unlink mr-1"></i> Desvincular</button>
                        <?php endif ?>
                    </div>
                    <div class="card-body pb-1" id="compra"></div>
                </div>
                <div class="card d-none" id="card_faturamento">
                    <div class="card-header"><h2 class="card-title">Faturamento</h2></div>
                    <div class="card-body pb-1" id="faturamento"></div>
                </div>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('purchase/purchase_requests') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <div class="btn-group dropup">
                        <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false"><i class="fas fa-ellipsis-h mr-1"></i> Mais ações</button>
                        <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
                    </div>
                    <a <?= bloqueio_permissao('343.03') ?> href="<?= base_url($rotaRegistro . 'edit/' . $id) ?>" id="btn_editar" class="btn btn-primary d-none"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url(isset($id) ? $rotaRegistro . 'view/' . $id : 'purchase/purchase_requests') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
