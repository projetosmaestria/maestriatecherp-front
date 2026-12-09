<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$novo = $method == 'create';
$titulo = $novo ? 'Nova ordem de faturamento' : 'Alterar ordem de faturamento';
$voltar = base_url('general/billing_orders' . ($novo ? '' : '/view/' . esc($id ?? '', 'url')));

/** Campo com busca (plano, item de serviço, NBS, lote, vendedor): texto só de leitura + lupa + limpar. */
$busca = fn(string $id, string $rotulo, string $classe = 'col-12 col-md-6', string $placeholder = 'Nenhum', bool $obrigatorio = false) => '<div class="' . $classe . '" data-campo="' . $id . '"><div class="form-group">
    <label for="' . $id . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>
    <div class="input-group">
        <input type="text" id="' . $id . '_texto" class="form-control campo-busca" readonly placeholder="' . $placeholder . '" data-busca="' . $id . '">
        <div class="input-group-append">
            <button type="button" class="btn btn-outline-secondary" data-busca="' . $id . '" aria-label="Buscar ' . mb_strtolower($rotulo) . '"><i class="fas fa-search"></i></button>
            <button type="button" class="btn btn-outline-secondary" data-limpar="' . $id . '" aria-label="Limpar ' . mb_strtolower($rotulo) . '"><i class="fas fa-times"></i></button>
        </div>
    </div>
</div></div>';

/** Transação, série e plano de um tipo de faturamento (convencional e, com o multifaturamento, garantia, cortesia e assinatura). */
$faturamento = fn(string $tipo, bool $obrigatorio) => '<div class="row" data-faturamento="' . $tipo . '">
    <div class="col-12 col-md-5"><div class="form-group"><label for="' . $tipo . '_transacao"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>Transação</label>
        <select id="' . $tipo . '_transacao" class="form-control campo-transacao" data-tipo="' . $tipo . '"><option value="">Escolha a empresa</option></select></div></div>
    <div class="col-12 col-md-3"><div class="form-group"><label for="' . $tipo . '_serie"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>Série</label>
        <select id="' . $tipo . '_serie" class="form-control campo-serie" data-tipo="' . $tipo . '"><option value="">—</option></select></div></div>
    ' . $busca($tipo . '_plano', 'Plano de contas', 'col-12 col-md-4', 'Nenhum', $obrigatorio) . '
</div>';
?>

<?= $this->include('general/billing_orders/estilos') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div><h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1></div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-ordem-de-faturamento', 'as ordens de faturamento') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" data-id="<?= esc($id ?? '') ?>">
    <div class="container-fluid">
        <form id="form-cadastro" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Faturamento</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-5"><div class="form-group">
                            <label for="empresa" class="obrigatorio">Empresa</label>
                            <select id="empresa" class="form-control"><option value="">Carregando...</option></select>
                        </div></div>
                        <div class="col-6 col-md-3"><div class="form-group">
                            <label for="venc_contrato" class="obrigatorio">Vencimento dos contratos</label>
                            <input type="month" id="venc_contrato" class="form-control">
                        </div></div>
                        <div class="col-6 col-md-4"><div class="form-group">
                            <label for="cadastro">Cadastro</label>
                            <input type="text" id="cadastro" class="form-control" disabled>
                        </div></div>
                    </div>
                    <div id="bloco_multi" class="d-none">
                        <ul class="nav nav-tabs mb-3" role="tablist">
                            <li class="nav-item"><a class="nav-link active" data-toggle="tab" href="#aba_convencional" role="tab">Convencional</a></li>
                            <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#aba_garantia" role="tab">Garantia</a></li>
                            <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#aba_cortesia" role="tab">Cortesia</a></li>
                            <li class="nav-item"><a class="nav-link" data-toggle="tab" href="#aba_assinatura" role="tab">Assinatura</a></li>
                        </ul>
                    </div>
                    <div class="tab-content">
                        <div class="tab-pane fade show active" id="aba_convencional" role="tabpanel"><?= $faturamento('convencional', true) ?></div>
                        <div class="tab-pane fade" id="aba_garantia" role="tabpanel"><?= $faturamento('garantia', false) ?></div>
                        <div class="tab-pane fade" id="aba_cortesia" role="tabpanel"><?= $faturamento('cortesia', false) ?></div>
                        <div class="tab-pane fade" id="aba_assinatura" role="tabpanel"><?= $faturamento('assinatura', false) ?></div>
                    </div>
                    <div class="row d-none" id="bloco_servico">
                        <?= $busca('item_servico', 'Item da lista de serviços', 'col-12 col-md-6', 'Nenhum', true) ?>
                        <div class="col-12 col-md-6 d-none bloco-nbs"><div class="form-group">
                            <label for="tributacao_municipio">Código de tributação do município</label>
                            <select id="tributacao_municipio" class="form-control"><option value="0">Nenhum</option></select>
                        </div></div>
                        <div class="col-12 d-none bloco-nbs"><div class="custom-control custom-checkbox mb-2">
                            <input type="checkbox" class="custom-control-input" id="utilizar_nbs"><label class="custom-control-label" for="utilizar_nbs">Usar o item da NBS informado aqui ao faturar</label>
                        </div></div>
                        <?= $busca('item_servico_nbs', 'Item da NBS', 'col-12 col-md-6 bloco-nbs d-none') ?>
                    </div>
                    <div class="row d-none" id="bloco_utilizacao">
                        <div class="col-12 col-md-5"><div class="form-group">
                            <label for="tipo_utilizacao" class="obrigatorio">Tipo de utilização dos serviços</label>
                            <select id="tipo_utilizacao" class="form-control"></select>
                        </div></div>
                    </div>
                    <div class="row d-none" id="bloco_destinatario">
                        <div class="col-12 col-md-5"><div class="form-group">
                            <label for="destinatario">Destinatário da nota (ordem de recebimentos)</label>
                            <select id="destinatario" class="form-control"><option value="CLIENTE">Cliente</option><option value="RESPONSAVEL">Responsável financeiro</option></select>
                        </div></div>
                    </div>
                    <div class="d-flex flex-wrap align-items-center mb-3" style="gap: .5rem 1.5rem">
                        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="agrupar"><label class="custom-control-label" for="agrupar">Agrupar pedidos do mesmo cliente numa nota</label></div>
                        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="nao_faturar_frete"><label class="custom-control-label" for="nao_faturar_frete">Não faturar o frete</label></div>
                        <div class="custom-control custom-checkbox"><input type="checkbox" class="custom-control-input" id="considerar_frete_recebimento" checked disabled><label class="custom-control-label" for="considerar_frete_recebimento">Considerar o frete no recebimento</label></div>
                    </div>
                    <div id="avisos_transacao" class="alert alert-warning d-none small"></div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Contratos / pedidos da ordem</h2></div>
                <div class="card-body pb-1">
                    <div id="aviso_alteracao" class="alert alert-light border d-none mb-3"></div>
                    <div id="parte_busca">
                        <div class="form-group">
                            <label class="d-block">Tipo</label>
                            <div class="btn-group btn-group-toggle flex-wrap" data-toggle="buttons" id="tipos_selecao" role="group" aria-label="Tipo de seleção"></div>
                        </div>
                        <div class="row">
                            <div class="col-12 col-md-4 col-xl-3"><div class="form-group">
                                <label for="filtro_empresa">Empresa dos pedidos</label>
                                <select id="filtro_empresa" class="form-control"></select>
                            </div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label for="emissao_de" id="rotulo_emissao">Cadastro de</label><input type="date" id="emissao_de" class="form-control"></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label for="emissao_ate">até</label><input type="date" id="emissao_ate" class="form-control"></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label for="baixa_de" id="rotulo_baixa">Data do pedido de</label><input type="date" id="baixa_de" class="form-control"></div></div>
                            <div class="col-6 col-md-2"><div class="form-group"><label for="baixa_ate">até</label><input type="date" id="baixa_ate" class="form-control"></div></div>
                        </div>
                        <div class="row">
                            <div class="col-6 col-md-2 d-none bloco-recebimentos"><div class="form-group"><label for="vencimento_de">Vencimento de</label><input type="date" id="vencimento_de" class="form-control"></div></div>
                            <div class="col-6 col-md-2 d-none bloco-recebimentos"><div class="form-group"><label for="vencimento_ate">até</label><input type="date" id="vencimento_ate" class="form-control"></div></div>
                            <?= $busca('lote', 'Lote de pedidos (fechado)', 'col-12 col-md-4 d-none bloco-lote', 'Todos os lotes fechados') ?>
                            <?= $busca('vendedor', 'Vendedor', 'col-12 col-md-4', 'Todos') ?>
                            <div class="col-6 col-md-2"><div class="form-group"><label for="id_interna">ID interna</label><input type="search" id="id_interna" class="form-control" autocomplete="off"></div></div>
                            <div class="col-6 col-md-3"><div class="form-group"><label for="texto_pedidos">Cliente, pedido ou documento</label><input type="search" id="texto_pedidos" class="form-control" autocomplete="off"></div></div>
                        </div>
                        <div class="d-flex flex-wrap align-items-center mb-3">
                            <span class="small text-muted" id="ajuda_serie">Com a série escolhida, só aparecem os pedidos dessa série ou sem série (como o desktop).</span>
                            <button type="button" class="btn btn-outline-primary ml-auto" id="btn_buscar"><i class="fas fa-search mr-1"></i> Buscar</button>
                        </div>
                    </div>
                    <div class="totais-ordem mb-2" id="totais_selecao" aria-live="polite"></div>
                    <div class="table-responsive mb-3" style="max-height: 34rem">
                        <table class="table table-sm grid-padrao mb-0 tabela-pedidos" id="tabela_selecao">
                            <thead id="cabecalho_selecao"></thead>
                            <tbody id="lista_selecao"></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="barra-acoes">
                <a href="<?= $voltar ?>" class="btn btn-outline-secondary ml-auto">Cancelar</a>
                <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
