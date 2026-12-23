<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<script>
    window.api_url = "<?= $baseURI ?>";
</script>
<?php
// Etapa 6 do cálculo de impostos: transação, consumidor final e presença (código da NF-e) de GET /pedidos_venda/:id
// ($registro, na edição); o GET /pedido/:id antigo traz a presença no índice do desktop (6 = 9)
$transacaoGravada = isset($registro) && !empty($registro->transacao) ? $registro->transacao : null;
$consumidorFinal = isset($registro) ? ($registro->consumidor_final ?? 'N') : '';
$presencaAtual = isset($registro) && isset($registro->indicador_presenca) ? $registro->indicador_presenca
    : (isset($venda) ? ((int) ($venda->indicador_presenca ?? -1) === 6 ? 9 : ($venda->indicador_presenca ?? null)) : null);
$presencaSel = fn($codigo) => ($presencaAtual !== null && (int) $presencaAtual === $codigo) ? 'selected' : '';
?>

<style>
    video, canvas {
      width: 100%;
      object-fit: cover;
    }
    #overlayCanvas {
      position: absolute;
      top: 0;
      left: 0;
      z-index: 20;
      border-radius: 8px;
      pointer-events: none;
    }
    #result {
      margin-top: 16px;
      font-weight: bold;
      font-size: 1.2em;
      color: darkblue;
      min-height: 1.5em;
      text-align: center;
    }
    .panel-heading a {
        display: inline-block;
        width: 100%;
    }

    .panel-heading a i {
        float: right;
    }

    .card-body .card-header {
        padding: .50rem 1.25rem;
        background: #eee;
    }

    .overlay-spinner {
        position: absolute;
        top: 50%;
        left: 50%;
        margin-top: -1rem;
        margin-left: -1rem;
        z-index: 10;
        background-color: rgba(0, 0, 0, 0);
    }

    .parametro_campo {
        display: none;
    }

    #caminho_fotos {
        display: grid;
        grid-template-columns: repeat(5, minmax(300px, 1fr));
        gap: 10px;
        padding: 10px;
    }

    .grid-item {
        text-align: center;
        border-radius: 8px;
        overflow: hidden;
        background-color: #f5f5f5;
        width: 300px;
        height: 300px;
    }

    .grid-item img {
        width: 100%;
        height: 100%;
        object-fit: contain;
    }

    @media (max-width: 1200px) {
        #caminho_fotos {
            grid-template-columns: repeat(3, 1fr);
        }
    }

    @media (max-width: 800px) {
        #caminho_fotos {
            grid-template-columns: repeat(2, 1fr);
        }
    }

    @media (max-width: 500px) {
        #caminho_fotos {
            grid-template-columns: 1fr;
            overflow: hidden;
        }

        .grid-item {
            width: 100%;
            height: auto;
        }
    }

    body.modal-open {
        overflow: hidden !important;
        touch-action: none;
    }
    body.modal-open .modal {
        touch-action: pan-y;
        overflow-y: auto !important;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior: contain;
    }
    .modal.fade .modal-dialog-scrollable .modal-body,
    .modal .modal-body {
        max-height: calc(100vh - 210px);
        overflow-y: auto !important;
        -webkit-overflow-scrolling: touch;
        overscroll-behavior: contain;
    }
    .modal .list-group {
        -webkit-overflow-scrolling: touch;
        overscroll-behavior: contain;
    }
    .produto_tr .prod_marca_span {
        max-width: 100%;
        white-space: normal !important;
        word-break: break-word;
        overflow-wrap: anywhere;
        text-align: left;
        line-height: 1.25;
        display: inline-block;
    }
    .produto_tr .prod_estq_span {
        max-width: 100%;
        white-space: normal !important;
        word-break: break-word;
        overflow-wrap: anywhere;
        line-height: 1.25;
    }
    .produto_tr .row.no-gutters > div,
    .servico_tr .row.no-gutters > div {
        overflow: hidden;
    }
    .produto_tr .row.no-gutters [class*="produtos_"],
    .servico_tr .row.no-gutters [class*="servicos_"] {
        max-width: 100%;
    }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="row mb-2">
            <div class="col-sm-6">
                <h1 class="m-0">Orçamento</h1>
            </div><!-- /.col -->
            <div class="col-sm-6">
                <ol class="breadcrumb float-sm-right">
                    <li class="breadcrumb-item"><a href="#">Home</a></li>
                    <li class="breadcrumb-item">Orçamento</li>
                    <li class="breadcrumb-item active"><?= (!isset($venda)) ? 'Criar Novo Orçamento' : 'Editar Orçamento' ?></li>
                </ol>
            </div><!-- /.col -->
        </div><!-- /.row -->
    </div><!-- /.container-fluid -->
</div>
<!-- /.content-header -->

<!-- Main content -->
<div class="content">
    <div class="container-fluid">
        <div class="row">
            <div class="col-md-12">
                <div class="card card-default">
                    <div class="card-header">
                        <h3 class="card-title"><?= (!isset($venda)) ? 'Criando Novo Orçamento' : 'Editando Orçamento id ' . $venda->codigo ?></h3>
                    </div>

                    <div class="card-body">
                        <form id="desc-form" class="needs-validation" onSubmit="return false" novalidate>

                            <?php if (session()->get('user_data')['tipo'] == "T"): ?>
                                <input type="hidden" id="status" value="4">
                                <input type="hidden" id="tecnico_id" value="<?= session()->get('user_data')['id'] ?>">
                            <?php endif ?>

                            <input type="hidden" id="decimal_prod_unit" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->decimal_prod_unit : '2' ?>">
                            <input type="hidden" id="decimal_prod_qtde" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->decimal_prod_qtde : '1' ?>">
                            <input type="hidden" id="decimal_prod_unit_compras" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->decimal_prod_unit_compras : '2' ?>">
                            <input type="hidden" id="decimal_prod_qtde_compras" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->decimal_prod_qtde_compras : '1' ?>">
                            <input type="hidden" id="decimal_prod_unit_vendas" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->decimal_prod_unit_vendas : '2' ?>">
                            <input type="hidden" id="decimal_prod_qtde_vendas" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->decimal_prod_qtde_vendas : '1' ?>">
                            <input type="hidden" id="cobranca_frete" value="<?= (isset($venda) && isset($venda->filial)) ? $venda->filial->cobranca_frete : '1' ?>">

                            <div class="<?= (session()->get('user_data')['tipo'] != "T") ? '' : 'd-none' ?>">
                                <div class="form-group has-error">
                                    <label for="codigo">Código</label>
                                    <input type="text" class="form-control" id="codigo" name="codigo" value="<?= (isset($venda)) ? $venda->codigo : '' ?>" readonly>
                                </div>

                                <div class="form-group has-error">
                                    <label for="id_interna">Id. Interna</label>
                                    <input type="text" class="form-control" id="id_interna" name="id_interna" value="<?= (isset($venda)) ? $venda->id_interna : '' ?>">
                                </div>

                                <div class="form-group has-error">
                                    <label for="filial">Empresa <span class="text-danger font-weight-bold">*</span></label>
                                    <input type="hidden" id="filial_id" name="filial_id" value="<?= (isset($venda->filial)) ? $venda->filial->codigo : '' ?>">

                                    <div class="input-group">
                                        <!-- <input type="search" class="form-control" id="filial" name="filial" placeholder="Busque uma empresa" value="<?= (isset($venda->filial)) ? $venda->filial->razao_social : '' ?>" required> -->
                                        <span class="form-control span_input" id="filial"><?= (isset($venda->filial)) ? $venda->filial->razao_social : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="filial_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>

                                    <p id="empresa_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>

                                <div class="form-group has-error">
                                    <label for="data_cadastro">Data de Cadastro</label>
                                    <input type="date" class="form-control" id="data_cadastro" name="data_cadastro" value="<?= (isset($venda)) ? $venda->data_cadastro : date('Y-m-d') ?>" readonly>
                                </div>

                                <div class="form-group has-error">
                                    <label for="hora_cadastro">Hora de Cadastro <span class="text-danger font-weight-bold">*</span></label>
                                    <input type="time" class="form-control" id="hora_cadastro" name="hora_cadastro" value="<?= (isset($venda)) ? $venda->hora_cadastro : date('H:i:s') ?>" readonly>
                                </div>

                                <!-- Cliente -->
                                <div class="form-group has-error">
                                    <label for="cliente">Cliente <span class="text-danger font-weight-bold">*</span></label>
                                    <input type="hidden" id="cliente_id" name="cliente_id" value="<?= (isset($venda->cliente)) ? $venda->cliente->codigo : '' ?>">

                                    <div class="input-group">
                                        <span class="form-control span_input" id="cliente"><?= (isset($venda->cliente)) ? $venda->cliente->nome : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="cliente_btn" class="btn btn-default span_input">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>

                                    <p id="cliente_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>

                                <!-- Contato -->
                                <div class="form-group has-error">
                                    <label for="contato">Contato</label>
                                    <input type="text" class="form-control" id="contato" name="contato" value="<?= (isset($venda)) ? $venda->contato : '' ?>">
                                </div>

                                <!-- Vendedor -->
                                <div class="form-group has-error">
                                    <label for="vendedor">Vendedor <span class="text-danger font-weight-bold">*</span></label>
                                    <input type="hidden" id="vendedor_id" name="vendedor_id" value="<?= (isset($venda->vendedor)) ? $venda->vendedor->codigo : '' ?>">

                                    <div class="input-group">
                                        <span class="form-control span_input" id="vendedor"><?= (isset($venda->vendedor)) ? $venda->vendedor->apelido : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="vendedor_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>

                                    <p id="vendedor_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>

                                <div class="form-group has-error">
                                    <label for="setor">Setor de estoque <span class="text-danger font-weight-bold">*</span></label>
                                    <input type="hidden" id="setor_id" name="setor_id" class="form-control" value="<?= (isset($venda->setor)) ? $venda->setor->codigo : '' ?>">

                                    <div class="input-group">
                                        <span class="form-control span_input" id="setor"><?= (isset($venda->setor)) ? $venda->setor->nome : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="setor_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>

                                    <p id="setor_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>

                                <div class="parametro_campo" id="campo_centro_custo">
                                    <div class="form-group has-error">
                                        <label for="centro_custo">Centro de custo</label>
                                        <input type="hidden" id="centro_custo_id" name="centro_custo_id" class="form-control" value="<?= (isset($venda->centro_custo)) ? $venda->centro_custo->codigo : '' ?>">

                                        <div class="input-group">
                                            <span class="form-control span_input" id="centro_custo"><?= (isset($venda->centro_custo)) ? $venda->centro_custo->nome : '' ?></span>
                                            <div class="input-group-append">
                                                <button type="button" id="centro_custo_btn" class="btn btn-default">
                                                    <i class="fa fa-search"></i>
                                                </button>
                                            </div>
                                        </div>

                                        <p id="centro_custo_p" class="text-danger"></p>
                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                    </div>
                                </div>

                                <?php /* Projeto e atividade: só com o módulo Projetos liberado (sales_modules/projeto.js lê GET /pedidos_venda/parametros), ou quando o registro já tem projeto */ ?>
                                <?php $temProjeto = !empty($venda->projeto) && is_object($venda->projeto); ?>
                                <?php $temAtividade = !empty($venda->atividade) && is_object($venda->atividade); ?>
                                <?php foreach ([['projeto', 'Projeto', $temProjeto ? $venda->projeto : null, 'projeto_obrigatorio'], ['atividade', 'Atividade do projeto', $temAtividade ? $venda->atividade : null, 'atividade_obrigatoria']] as [$campo, $rotulo, $valor, $marca]) : ?>
                                <div class="<?= $temProjeto ? '' : 'd-none' ?>" id="campo_<?= $campo ?>">
                                    <div class="form-group">
                                        <label for="<?= $campo ?>"><?= $rotulo ?> <span class="text-danger d-none" id="<?= $marca ?>">*</span></label>
                                        <input type="hidden" id="<?= $campo ?>_id" name="<?= $campo ?>_id" value="<?= $valor ? esc($valor->codigo) : '' ?>">
                                        <div class="input-group">
                                            <span class="form-control span_input" id="<?= $campo ?>"><?= $valor ? esc($valor->codigo . ' - ' . $valor->descricao) : '' ?></span>
                                            <div class="input-group-append">
                                                <button type="button" id="<?= $campo ?>_btn" class="btn btn-default" aria-label="Buscar <?= mb_strtolower($rotulo) ?>">
                                                    <i class="fa fa-search"></i>
                                                </button>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                                <?php endforeach; ?>

                                <div class="parametro_campo" id="campo_tipo_pedido">
                                    <div class="form-group has-error">
                                        <label for="tipo_pedido">Tipo de pedido</label>
                                        <input type="hidden" id="tipo_pedido_id" name="tipo_pedido_id" class="form-control" value="<?= (isset($venda->tipo_pedido)) ? $venda->tipo_pedido->codigo : '' ?>">

                                        <div class="input-group">
                                            <span class="form-control span_input" id="tipo_pedido"><?= (isset($venda->tipo_pedido)) ? $venda->tipo_pedido->tipo : '' ?></span>
                                            <div class="input-group-append">
                                                <button type="button" id="tipo_pedido_btn" class="btn btn-default">
                                                    <i class="fa fa-search"></i>
                                                </button>
                                            </div>
                                        </div>

                                        <p id="tipo_pedido_p" class="text-danger"></p>
                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                    </div>
                                </div>

                                <!-- Tabela de Preços -->
                                <div class="form-group has-error">
                                    <label for="tabela">Tabela de Preços</label>
                                    <input type="hidden" id="tabela_id" name="tabela_id" class="form-control" value="<?= (isset($venda->tabela)) ? $venda->tabela->codigo : '' ?>">

                                    <div class="input-group">
                                        <?php /* Trocar a tabela do orçamento exige 017.36 (como o desktop) */ ?>
                                        <span class="form-control span_input" id="tabela" <?= bloqueio_permissao('017.36') ?>><?= (isset($venda->tabela)) ? $venda->tabela->descricao : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="tabela_btn" class="btn btn-default" <?= bloqueio_permissao('017.36') ?>>
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>

                                    <p id="tabela_p" class="text-danger"></p>
                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                </div>

                                <!-- Transação (oculta quando a empresa tem a transação padrão) -->
                                <div class="form-group" id="grupo_transacao">
                                    <label for="transacao">Transação</label>
                                    <select class="form-control" id="transacao">
                                        <option value="">Sem transação (escolha antes de finalizar)</option>
                                        <?php if ($transacaoGravada): ?>
                                            <option value="<?= (int) $transacaoGravada->codigo ?>" selected><?= esc($transacaoGravada->codigo . ' - ' . $transacaoGravada->nome) ?></option>
                                        <?php endif ?>
                                    </select>
                                    <input type="hidden" id="transacao_parametro" value="">
                                    <input type="hidden" id="transacao_gravada" value="<?= $transacaoGravada ? (int) $transacaoGravada->codigo : '' ?>" data-nome="<?= esc($transacaoGravada->nome ?? '') ?>">
                                    <input type="hidden" id="filial_gravada" value="<?= isset($venda->filial) ? esc((string) $venda->filial->codigo) : '' ?>">
                                    <input type="hidden" id="tipo_venda" value="<?= esc($tipoVenda ?? '1') ?>">
                                    <?php /* Pedido aprovado: só dados gerais (a API recusa itens e parcelas); versão para a alteração simultânea */ ?>
                                    <input type="hidden" id="modo_edicao" value="<?= ($edicao ?? 'completo') === 'dados_gerais' ? 'dados_gerais' : 'completo' ?>">
                                    <input type="hidden" id="versao" value="<?= esc($registro->versao ?? '') ?>">
                                    <small class="ajuda d-block" id="transacao_ajuda"></small>
                                </div>

                                <!-- Data de Prev. Entrega -->
                                <div class="form-group has-error">
                                    <label for="previsao_entrega">Data de Prev. Entrega</label>
                                    <input type="date" class="form-control" id="previsao_entrega" name="previsao_entrega" value="<?= (isset($venda)) ? $venda->previsao_entrega : '' ?>">
                                </div>

                                <?php /* Validade só do orçamento: vazia no novo = a padrão da empresa; mudar exige 017.66 */ ?>
                                <?php if ((string) ($tipoVenda ?? '1') !== '3'): ?>
                                <?php $semValidade = bloqueio_permissao('017.66') ?>
                                <div class="form-group has-error">
                                    <label for="data_validade">Validade</label>
                                    <input type="date" class="form-control" id="data_validade" name="data_validade" onchange="this.setAttribute('data-alterada', 'S')" value="<?= isset($venda) && ($venda->data_validade ?? '') > '1900-01-01' ? esc($venda->data_validade) : '' ?>" <?= $semValidade ? 'readonly ' . $semValidade : '' ?>>
                                    <?php if (!isset($venda)): ?><small class="ajuda d-block">Em branco, vale a validade padrão da empresa.</small><?php endif ?>
                                </div>
                                <?php endif ?>

                                <?= view('sales/includes/endereco_entrega', ['registro' => $registro ?? null, 'tipoVenda' => $tipoVenda ?? '1', 'edicao' => $edicao ?? 'completo', 'ver' => false]) ?>

                                <!-- Dados complementares -->
                                <div class="parametro_campo" id="campo_complemento">
                                    <div class="form-group has-error">
                                        <label for="complemento">Dados complementares</label>
                                        <input type="text" class="form-control" id="complemento" value="<?= (isset($venda)) ? $venda->complemento : '' ?>">
                                    </div>
                                </div>

                                <!-- Série -->
                                <div class="parametro_campo" id="campo_serie">
                                    <div class="form-group has-error">
                                        <label for="serie">Série</label>
                                        <select class="form-control" id="serie"></select>
                                    </div>
                                </div>
                            </div>


                            <!-- Tabela Produtos -->
                            <div class="card card-default parametro_campo" id="campo_bloco_produtos">
                                <div class="card-header">
                                    Produtos
                                    <div class="btn-group text-right">
                                        <button type="button" class="btn btn-sm btn-default dropdown-toggle" data-toggle="dropdown">
                                            Compras anteriores
                                        </button>
                                        <!-- <div class="dropdown-menu">
                                                    <button type="button" class="dropdown-item" id="produtosComprasCliente">Cliente</button>
                                                    <button type="button" class="dropdown-item" id="produtosComprasRede">Rede</button>
                                                </div> -->
                                    </div>
                                </div>
                                <div class="card-body">
                                    <ul class="list-group" id="lista-produtos">
                                        <?php
                                        $total_desconto = 0;
                                        $total_produtos = 0;
                                        $qtde_produtos = 0;
                                        if (isset($venda->produtos)) {
                                            foreach ($venda->produtos as $produto) {
                                                $codProduto = isset($produto->produto->codigo) ? $produto->produto->codigo : $produto->codigo;
                                                $descProduto = isset($produto->produto->descricao) ? $produto->produto->descricao : (isset($produto->descricao) ? $produto->descricao : '');
                                                $marcaProduto = isset($produto->produto->marca->descricao) ? $produto->produto->marca->descricao : (isset($produto->produto->marca_nome) ? $produto->produto->marca_nome : (isset($produto->marca) ? $produto->marca : ''));
                                                $estoqueProduto = isset($produto->produto->estoque_real) ? $produto->produto->estoque_real : (isset($produto->estoque) ? $produto->estoque : '');
                                                if (is_array($estoqueProduto)) {
                                                    $estoqueProduto = '';
                                                }
                                                $qtde = isset($produto->quantidade) ? $produto->quantidade : 1;
                                                $preco = isset($produto->unitario) ? $produto->unitario : 0;
                                                $desconto_unit = ($qtde > 0 && isset($produto->desconto)) ? ($produto->desconto / $qtde) : 0;
                                                $per_desc = ($preco > 0) ? ($desconto_unit / $preco * 100) : 0;
                                                $totItem = ($preco * $qtde) - (isset($produto->desconto) ? $produto->desconto : 0);
                                                $total_produtos += $totItem;
                                                $qtde_produtos += $qtde;
                                        ?>
                                            <li class="list-group-item p-3 mb-2 shadow-sm rounded border produto_tr" id="<?= $codProduto ?>" data-marca="<?= htmlspecialchars((string)$marcaProduto) ?>" data-estoque="<?= htmlspecialchars((string)$estoqueProduto) ?>" style="background: #fff;">
                                                <input type="hidden" class="produtos_id" value="<?= $codProduto ?>">
                                                <input type="hidden" class="produtos_seq" value="<?= $produto->sequencia ?>">
                                                <input type="hidden" class="produtos_item_unid" value="<?= (int) ($produto->item_unid ?? 0) ?: '' ?>" data-gravada="1">

                                                <!-- Topo: Foto, Info Principal e Ações -->
                                                <div class="d-flex align-items-start justify-content-between">
                                                    <div class="d-flex align-items-start" style="gap: 12px; flex: 1; min-width: 0; margin-right: 8px;">
                                                        <img class="produto_img img-thumbnail flex-shrink-0" src="<?= $baseURI ?>/produto/foto/<?= $codProduto ?>" style="width: 60px; height: 60px; object-fit: contain; border-radius: 8px;" onerror="this.onerror=null; this.src='/dist/img/no-image.png';">
                                                        <div style="flex: 1; min-width: 0;">
                                                            <div class="text-muted small">Cód: <span class="prod_cod_span font-weight-bold text-dark"><?= $codProduto ?></span></div>
                                                            <div class="font-weight-bold prod_desc_span" style="font-size: 0.95rem; line-height: 1.3; word-break: break-word; overflow-wrap: break-word; white-space: normal;"><?= $descProduto ?></div>
                                                            <div class="mt-1 d-flex flex-wrap align-items-center" style="gap: 4px; max-width: 100%;">
                                                                <?php if (!empty($marcaProduto) && $marcaProduto !== '-'): ?>
                                                                    <span class="badge badge-light border text-muted px-2 py-1 prod_marca_span" style="font-size: 0.75rem; max-width: 100%; white-space: normal; word-break: break-word; overflow-wrap: anywhere; text-align: left; line-height: 1.25; display: inline-block;" title="Marca: <?= htmlspecialchars((string)$marcaProduto) ?>">
                                                                        <i class="fas fa-tag mr-1 text-secondary"></i><?= $marcaProduto ?>
                                                                    </span>
                                                                <?php endif; ?>
                                                                <?php if ($estoqueProduto !== '' && $estoqueProduto !== null): ?>
                                                                    <span class="badge badge-info font-weight-normal px-2 py-1 prod_estq_span" style="font-size: 0.75rem; max-width: 100%; white-space: normal; word-break: break-word; overflow-wrap: anywhere; line-height: 1.25;">
                                                                        Estoque: <?= is_numeric($estoqueProduto) ? number_format((float)$estoqueProduto, isset($venda->filial) ? $venda->filial->decimal_prod_qtde_vendas : 2, ",", ".") : $estoqueProduto ?>
                                                                    </span>
                                                                <?php endif; ?>
                                                            </div>
                                                        </div>
                                                    </div>
                                                    <!-- Menu Ações -->
                                                    <div class="dropdown">
                                                        <button type="button" class="btn btn-sm btn-light text-muted border-0 shadow-none" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" style="padding: 4px 8px;">
                                                            <i class="fas fa-ellipsis-v"></i>
                                                        </button>
                                                        <div class="dropdown-menu dropdown-menu-right shadow-sm border" role="menu">
                                                            <a class="dropdown-item text-primary" href="javascript:void(0)" id="editar_produto-<?= $codProduto ?>">
                                                                <i class="fas fa-edit mr-2"></i>Editar
                                                            </a>
                                                            <a class="dropdown-item text-info" href="javascript:void(0)" id="impostos_produto-<?= $codProduto ?>">
                                                                <i class="fas fa-percent mr-2"></i>Impostos
                                                            </a>
                                                            <div class="dropdown-divider my-1"></div>
                                                            <a class="dropdown-item text-danger" href="javascript:void(0)" id="remover_produto-<?= $codProduto ?>">
                                                                <i class="fas fa-trash-alt mr-2"></i>Excluir
                                                            </a>
                                                        </div>
                                                    </div>
                                                </div>

                                                <!-- Divisor sutil -->
                                                <hr class="my-2" style="border-top: 1px dashed #e9ecef;">

                                                <!-- Grade de Valores Financeiros -->
                                                <div class="row text-center no-gutters pt-1">
                                                    <div class="col-3 border-right pr-1">
                                                        <span class="text-muted d-block small" style="font-size: 0.75rem;">Qtd <span class="produtos_unidade"><?= esc($produto->unidade ?? '') ?></span></span>
                                                        <span class="font-weight-bold text-dark produtos_qtd" style="font-size: 0.85rem;"><?= number_format($qtde, isset($venda->filial) ? $venda->filial->decimal_prod_qtde_vendas : 2, ",", ".") ?></span>
                                                    </div>
                                                    <div class="col-3 border-right px-1">
                                                        <span class="text-muted d-block small" style="font-size: 0.75rem;">Unitário</span>
                                                        <span class="produtos_preco" style="font-size: 0.85rem;"><?= number_format($preco, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") ?></span>
                                                    </div>
                                                    <div class="col-3 border-right px-1" style="overflow: hidden;">
                                                        <span class="text-muted d-block small text-truncate" style="font-size: 0.75rem;">Desc.</span>
                                                        <span class="text-danger d-block" style="font-size: 0.82rem; line-height: 1.2;">
                                                            <span class="produtos_desc font-weight-bold d-block text-truncate"><?= number_format((float) ($produto->desconto ?? 0), 2, ",", ".") ?></span>
                                                            <span class="d-block text-muted text-truncate" style="font-size: 0.72rem;">(<span class="produtos_p_desc"><?= number_format($per_desc, 2, ",", ".") ?></span>%)</span>
                                                        </span>
                                                    </div>
                                                    <div class="col-3 pl-1">
                                                        <span class="text-muted d-block small" style="font-size: 0.75rem;">Total</span>
                                                        <span class="font-weight-bold text-success produtos_total" style="font-size: 0.9rem;"><?= number_format($totItem, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") ?></span>
                                                    </div>
                                                </div>
                                            </li>
                                        <?php
                                            }
                                        }
                                        ?>
                                    </ul>

                                    <div id="total_produtos_div" style="<?= (isset($venda->produtos) && count($venda->produtos) > 0) ? '' : 'display:none' ?>">
                                        <label>Total:</label>
                                        <span id="total_produtos_lista">R$ <?= number_format($total_produtos, 2, ',', '.') ?></span>
                                    </div>

                                    <div class="btn-group mt-2">
                                        <button type="button" id="btnModalProduto" class="btn btn-s btn-default">
                                            <i class="fas fa-plus"></i> Adicionar
                                        </button>

                                        <!-- <button type="button" id="btnModalPadronizado" class="btn btn-s btn-default">
                                                    <i class="fas fa-plus"></i> padronizado
                                                </button> -->
                                    </div>

                                </div>
                            </div>

                            <!-- Card Serviços -->
                            <div class="card card-default parametro_campo" id="campo_bloco_servicos">
                                <div class="card-header">
                                    Serviços
                                    <div class="btn-group ml-2">
                                        <button type="button" class="btn btn-default" id="servicosComprasCliente">Compras pelo cliente</button>
                                    </div>
                                </div>
                                <div class="card-body">
                                    <ul class="list-group" id="lista-servicos">
                                        <?php
                                        $total_desconto_serv = 0;
                                        $total_serv = 0;
                                        if (isset($venda->servicos) && count($venda->servicos) > 0) {
                                            foreach ($venda->servicos as $servico) {
                                                $codServ = isset($servico->servico->codigo) ? $servico->servico->codigo : $servico->codigo;
                                                $descServ = isset($servico->servico->aplicacao) ? $servico->servico->aplicacao : (isset($servico->aplicacao) ? $servico->aplicacao : (isset($servico->servico->descricao) ? $servico->servico->descricao : ''));
                                                $qtdServ = isset($servico->quantidade) ? $servico->quantidade : 1;
                                                $precoServ = isset($servico->unitario) ? $servico->unitario : 0;
                                                $descServVal = isset($servico->desconto) ? $servico->desconto : 0;
                                                $perDescServ = ($precoServ > 0) ? ($descServVal / $precoServ * 100) : 0;
                                                $totServItem = ($precoServ - $descServVal) * $qtdServ;
                                                $total_serv += $totServItem;
                                                $total_desconto_serv += ($descServVal * $qtdServ);
                                        ?>
                                                <li class="list-group-item p-3 mb-2 shadow-sm rounded border servico_tr" id="<?= $servico->sequencia ?>" style="background: #fff;">
                                                    <input type="hidden" class="servicos_id" value="<?= $codServ ?>">
                                                    <input type="hidden" class="servicos_seq" value="<?= $servico->sequencia ?>">

                                                    <!-- Topo: Ícone, Info Principal e Ações -->
                                                    <div class="d-flex align-items-start justify-content-between">
                                                        <div class="d-flex align-items-start" style="gap: 12px; flex: 1; min-width: 0; margin-right: 8px;">
                                                            <div class="d-flex align-items-center justify-content-center bg-light text-secondary rounded flex-shrink-0 border" style="width: 60px; height: 60px; border-radius: 8px;">
                                                                <i class="fas fa-tools fa-2x text-secondary"></i>
                                                            </div>
                                                            <div style="flex: 1; min-width: 0;">
                                                                <div class="text-muted small">Cód: <span class="servico_cod_span font-weight-bold text-dark"><?= $codServ ?></span></div>
                                                                <div class="font-weight-bold servico_desc_span" style="font-size: 0.95rem; line-height: 1.3; word-break: break-word; overflow-wrap: break-word; white-space: normal;"><?= $descServ ?></div>
                                                                <div class="mt-1 d-flex flex-wrap align-items-center" style="gap: 4px;">
                                                                    <span class="badge badge-light border text-muted px-2 py-1" style="font-size: 0.75rem;">
                                                                        Seq: <b class="servico_sequencia"><?= $servico->sequencia ?></b>
                                                                    </span>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <!-- Menu Ações -->
                                                        <div class="dropdown">
                                                            <button type="button" class="btn btn-sm btn-light text-muted border-0 shadow-none" data-toggle="dropdown" aria-haspopup="true" aria-expanded="false" style="padding: 4px 8px;">
                                                                <i class="fas fa-ellipsis-v"></i>
                                                            </button>
                                                            <div class="dropdown-menu dropdown-menu-right shadow-sm border" role="menu">
                                                                <a class="dropdown-item editar_servico text-primary" href="javascript:void(0)" id="editar_servico_<?= $servico->sequencia ?>">
                                                                    <i class="fas fa-edit mr-2"></i>Editar
                                                                </a>
                                                                <div class="dropdown-divider my-1"></div>
                                                                <a class="dropdown-item remover_servico text-danger" href="javascript:void(0)" id="remover_servico_<?= $servico->sequencia ?>">
                                                                    <i class="fas fa-trash-alt mr-2"></i>Excluir
                                                                </a>
                                                            </div>
                                                        </div>
                                                    </div>

                                                    <!-- Divisor sutil -->
                                                    <hr class="my-2" style="border-top: 1px dashed #e9ecef;">

                                                    <!-- Grade de Valores Financeiros -->
                                                    <div class="row text-center no-gutters pt-1">
                                                        <div class="col-3 border-right pr-1">
                                                            <span class="text-muted d-block small" style="font-size: 0.75rem;">Qtd</span>
                                                            <span class="font-weight-bold text-dark servicos_qtd" style="font-size: 0.85rem;"><?= number_format($qtdServ, isset($venda->filial) ? $venda->filial->decimal_prod_qtde_vendas : 2, ",", ".") ?></span>
                                                        </div>
                                                        <div class="col-3 border-right px-1">
                                                            <span class="text-muted d-block small" style="font-size: 0.75rem;">Unitário</span>
                                                            <span class="servicos_preco" style="font-size: 0.85rem;"><?= number_format($precoServ, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") ?></span>
                                                        </div>
                                                        <div class="col-3 border-right px-1" style="overflow: hidden;">
                                                            <span class="text-muted d-block small text-truncate" style="font-size: 0.75rem;">Desc.</span>
                                                            <span class="text-danger d-block" style="font-size: 0.82rem; line-height: 1.2;">
                                                                <span class="servicos_desc font-weight-bold d-block text-truncate"><?= number_format($descServVal, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") ?></span>
                                                                <span class="d-block text-muted text-truncate" style="font-size: 0.72rem;">(<span class="servicos_p_desc"><?= number_format($perDescServ, 2, ",", ".") ?></span>%)</span>
                                                            </span>
                                                        </div>
                                                        <div class="col-3 pl-1">
                                                            <span class="text-muted d-block small" style="font-size: 0.75rem;">Total</span>
                                                            <span class="font-weight-bold text-success servicos_total" style="font-size: 0.9rem;"><?= number_format($totServItem, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") ?></span>
                                                        </div>
                                                    </div>
                                                </li>
                                        <?php
                                            }
                                        }
                                        ?>
                                    </ul>

                                    <div id="total_servicos_div" style="<?= (isset($venda->servicos) && count($venda->servicos) > 0) ? '' : 'display:none' ?>">
                                        <label>Total:</label>
                                        <span id="total_servicos_lista">R$ <span id="servicos_total"><?= number_format($total_serv, 2, ',', '.') ?></span></span>
                                        <span id="servicos_desc" style="display:none;"><?= number_format($total_desconto_serv, 2, ',', '.') ?></span>
                                    </div>

                                    <div class="btn-group mt-2">
                                        <button id="btnModalServico" type="button" class="btn btn-s btn-default">
                                            <i class="fas fa-plus"></i> Adicionar
                                        </button>
                                    </div>
                                </div>
                            </div>


                            <div class="<?= (session()->get('user_data')['tipo'] != "T") ? '' : 'd-none' ?>">
                                <!-- Collapse Observações -->
                                <div class="panel-group">
                                    <div class="panel panel-default card">
                                        <div class="panel-heading card-header">
                                            <h5 class="panel-title"><a data-toggle="collapse" href="#collapseObservacoes">Observações, consumidor final e presença <span id="iColObservacoes"><i class="fas fa-angle-down"></i></span></a></h5>
                                        </div>
                                        <div id="collapseObservacoes" class="panel-collapse collapse card-body">
                                            <div class="panel-body">
                                                <!-- Observações -->
                                                <div class="form-group has-error">
                                                    <label for="observacoes">Observação (1)</label>
                                                    <textarea class="form-control" id="observacoes"><?= (isset($venda)) ? $venda->observacoes : '' ?></textarea>
                                                </div>
                                                <div class="form-group has-error">
                                                    <label for="observacoes2">Observação (2)</label>
                                                    <textarea class="form-control" id="observacoes2"><?= (isset($venda)) ? $venda->observacoes2 : '' ?></textarea>
                                                </div>

                                                <!-- Indicador de presença -->
                                                <div class="form-group has-error">
                                                    <label for="indicador_presenca">Indicador de presença do comprador</label>
                                                    <select class="form-control" id="indicador_presenca">
                                                        <option value="0" <?= $presencaSel(0) ?>>0 - Não se aplica</option>
                                                        <option value="1" <?= $presencaSel(1) ?>>1 - Operação presencial</option>
                                                        <option value="2" <?= $presencaSel(2) ?>>2 - Operação não presencial, pela internet</option>
                                                        <option value="3" <?= $presencaSel(3) ?>>3 - Operação não presencial, teleatendimento</option>
                                                        <option value="4" <?= $presencaSel(4) ?>>4 - NFC-e em operação com entrega a domicílio</option>
                                                        <option value="5" <?= $presencaSel(5) ?>>5 - Operação presencial, fora do estabelecimento</option>
                                                        <option value="9" <?= $presencaSel(9) ?>>9 - Operação não presencial, outros</option>
                                                    </select>
                                                </div>

                                                <!-- Consumidor final (padrão do cadastro do cliente) -->
                                                <div class="form-group">
                                                    <label for="consumidor_final">Consumidor final</label>
                                                    <select class="form-control" id="consumidor_final" data-segmentos>
                                                        <option value="S" <?= $consumidorFinal === 'S' ? 'selected' : '' ?>>Sim</option>
                                                        <option value="N" <?= $consumidorFinal !== 'S' ? 'selected' : '' ?>>Não</option>
                                                    </select>
                                                    <small class="ajuda d-block">Vem do cadastro do cliente. Muda o cálculo dos impostos (ex.: IPI na base do ICMS, DIFAL).</small>
                                                </div>

                                                <div class="parametro_campo" id="campo_intermediador_marketplace">
                                                    <div class="form-group has-error">
                                                        <label for="intermediador_marketplace_id">Marketplace/Intermediador <span id="intermediador_marketplace_span" class="text-danger font-weight-bold" style="display:none">*</span></label>
                                                        <input type="hidden" id="intermediador_marketplace_id" value="<?= (isset($venda->intermediador_marketplace)) ? $venda->intermediador_marketplace->codigo : '' ?>">

                                                        <div class="input-group">
                                                            <span class="form-control span_input" id="intermediador_marketplace"><?= (isset($venda->intermediador_marketplace)) ? $venda->intermediador_marketplace->nome_fantasia : '' ?></span>
                                                            <div class="input-group-append">
                                                                <button type="button" id="intermediador_marketplace_btn" class="btn btn-default">
                                                                    <i class="fa fa-search"></i>
                                                                </button>
                                                            </div>
                                                        </div>

                                                        <p id="intermediador_marketplace_p" class="text-danger"></p>
                                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                                    </div>
                                                </div>

                                                <div class="parametro_campo" id="campo_intermediador_pagamento">
                                                    <div class="form-group has-error">
                                                        <label for="intermediador_pagamento_id">Intermediador de pagamentos <span id="intermediador_pagamentos_span" class="text-danger font-weight-bold" style="display:none">*</span></label>
                                                        <input type="hidden" id="intermediador_pagamento_id" value="<?= (isset($venda->intermediador_pagamento)) ? $venda->intermediador_pagamento->codigo : '' ?>">

                                                        <div class="input-group">
                                                            <span class="form-control span_input" id="intermediador_pagamento"><?= (isset($venda->intermediador_pagamento)) ? $venda->intermediador_pagamento->nome_fantasia : '' ?></span>
                                                            <div class="input-group-append">
                                                                <button type="button" id="intermediador_pagamento_btn" class="btn btn-default">
                                                                    <i class="fa fa-search"></i>
                                                                </button>
                                                            </div>
                                                        </div>

                                                        <p id="intermediador_pagamento_p" class="text-danger"></p>
                                                        <div class="invalid-feedback">Por favor preencha o campo!</div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- collapse Frete -->
                                <div class="panel-group">
                                    <div class="panel panel-default card">
                                        <div class="panel-heading card-header">
                                            <h5 class="panel-title">
                                                <a data-toggle="collapse" href="#collapseFrete">Frete <span id="iColFrete"><i class="fas fa-angle-down"></i></span></a>
                                            </h5>
                                        </div>
                                        <div id="collapseFrete" class="panel-collapse collapse card-body">
                                            <div class="panel-body">

                                                <!-- Modalidade de frete -->
                                                <div class="form-group has-error">
                                                    <label for="frete">Modalidade do frete</label>
                                                    <select class="form-control" id="frete">
                                                        <option value="S" <?= isset($venda) ? ($venda->frete == 'S' ? 'selected' : '') : '' ?>>Sem frete</option>
                                                        <option value="C" <?= isset($venda) ? ($venda->frete == 'C' ? 'selected' : '') : '' ?>>Por conta do Emitente (C.I.F.)</option>
                                                        <option value="F" <?= isset($venda) ? ($venda->frete == 'F' ? 'selected' : '') : '' ?>>Por conta do destinatário (F.O.B.)</option>
                                                        <option value="T" <?= isset($venda) ? ($venda->frete == 'T' ? 'selected' : '') : '' ?>>Por conta de terceiros</option>
                                                        <option value="R" <?= isset($venda) ? ($venda->frete == 'R' ? 'selected' : '') : '' ?>>Pelo próprio rementente</option>
                                                        <option value="D" <?= isset($venda) ? ($venda->frete == 'D' ? 'selected' : '') : '' ?>>Pelo próprio destinatário</option>
                                                    </select>
                                                </div>

                                                <div class="form-group has-error">
                                                    <label for="transportadora">Transportadora</label>
                                                    <input type="hidden" id="transportadora_id" value="<?= (isset($venda->transportadora)) ? $venda->transportadora->codigo : '' ?>">

                                                    <div class="input-group">
                                                        <span class="form-control span_input" id="transportadora"><?= (isset($venda->transportadora)) ? $venda->transportadora->nome_fantasia : '' ?></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="transportadora_btn" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <p id="intermediador_marketplace_p" class="text-danger"></p>
                                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                                </div>

                                                <div class="form-group has-error">
                                                    <label for="quantidade">Quantidade</label>
                                                    <input type="number" class="form-control" id="quantidade" value="<?= isset($venda) ? $venda->quantidade : '' ?>">
                                                </div>

                                                <div class="form-group has-error">
                                                    <label for="quantidade_fiscal">Qtd/fiscal</label>
                                                    <input type="number" class="form-control" id="quantidade_fiscal" value="<?= isset($venda) ? $venda->quantidade_fiscal : '' ?>">
                                                </div>

                                                <div class="form-group has-error">
                                                    <label for="especie">Espécie</label>
                                                    <input type="text" class="form-control" id="especie" value="<?= isset($venda) ? $venda->especie : '' ?>">
                                                </div>

                                                <div class="form-group has-error">
                                                    <label for="marca">Marca</label>
                                                    <input type="text" class="form-control" id="marca" value="<?= isset($venda) ? $venda->marca : '' ?>">
                                                </div>

                                                <div class="form-group has-error">
                                                    <label for="numero">Número</label>
                                                    <input type="text" class="form-control" id="numero" value="<?= isset($venda) ? $venda->numero : '' ?>">
                                                </div>

                                                <div class="form-group has-error">
                                                    <label for="valor_frete">Valor do frete</label>
                                                    <input type="text" class="form-control decimalUnitVendas frete_seguro" value="<?= isset($venda) ? number_format($venda->valor_frete, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>" id="valor_frete">
                                                </div>

                                                <div class="form-group has-error">
                                                    <label for="valor_seguro">Valor do seguro</label>
                                                    <input type="text" class="form-control decimalUnitVendas frete_seguro" value="<?= isset($venda) ? number_format($venda->valor_seguro, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>" id="valor_seguro">
                                                </div>


                                                <!-- Veículo -->
                                                <label>Veículo</label>
                                                <table class="table table-sm table-bordered table-striped">
                                                    <thead>
                                                        <tr>
                                                            <th>Placa</th>
                                                            <th>Estado</th>
                                                            <th>RNTC (ANTT)</th>
                                                            </td>
                                                    </thead>
                                                    <tbody>
                                                        <tr>
                                                            <td><input type="text" id="placa_veiculo" value="<?= isset($venda) ? $venda->placa_veiculo : '' ?>" placeholder="Placa" class="form-control"></td>
                                                            <td>
                                                                <select id="estado_veiculo" class="form-control">
                                                                    <?= get_uf_option(isset($venda) ? $venda->estado_veiculo : '') ?>
                                                                </select>
                                                            </td>
                                                            <td><input type="text" id="rntc_veiculo" value="<?= isset($venda) ? $venda->rntc_veiculo : '' ?>" placeholder="RNTC (ANTT)" class="form-control"></td>
                                                            </td>
                                                        <tr>
                                                            <td><input type="text" id="placa_reboque_1" value="<?= isset($venda) ? $venda->placa_reboque_1 : '' ?>" placeholder="Placa" class="form-control"></td>
                                                            <td>
                                                                <select id="estado_reboque_1" class="form-control">
                                                                    <?= get_uf_option(isset($venda) ? $venda->estado_reboque_1 : '') ?>
                                                                </select>
                                                            </td>
                                                            <td><input type="text" id="rntc_reboque_1" value="<?= isset($venda) ? $venda->rntc_reboque_1 : '' ?>" placeholder="RNTC (ANTT)" class="form-control"></td>
                                                            </td>
                                                        <tr>
                                                            <td><input type="text" id="placa_reboque_2" value="<?= isset($venda) ? $venda->placa_reboque_2 : '' ?>" placeholder="Placa" class="form-control"></td>
                                                            <td>
                                                                <select id="estado_reboque_2" class="form-control">
                                                                    <?= get_uf_option(isset($venda) ? $venda->estado_reboque_2 : '') ?>
                                                                </select>
                                                            </td>
                                                            <td><input type="text" id="rntc_reboque_2" value="<?= isset($venda) ? $venda->rntc_reboque_2 : '' ?>" placeholder="RNTC (ANTT)" class="form-control"></td>
                                                            </td>
                                                    </tbody>
                                                </table>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- collapse Totais -->
                                <div class="panel-group">
                                    <div class="panel panel-default card">
                                        <div class="panel-heading card-header">
                                            <h5 class="panel-title"><a data-toggle="collapse" href="#collapseTotais">Totais <span id="iColTotais"><i class="fas fa-angle-down"></i></span></a></h5>
                                        </div>
                                        <div id="collapseTotais" class="panel-collapse collapse card-body">
                                            <div class="panel-body">

                                                <!-- Tributos -->
                                                <div class="card">
                                                    <div class="card-header">
                                                        <div class="form-check">
                                                            <input class="form-check-input" type="checkbox" id="tributos" <?= isset($venda) ? ($venda->tributos == 'S' ? 'checked' : '') : 'checked' ?>>
                                                            <label for="tributos" class="form-check-label mb-2">Tributos</label>
                                                        </div>
                                                    </div>
                                                    <div id="dvTributos" class="card-body">
                                                        <!-- Tributos Federais -->
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Tributos Federais
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="base_ipi">Base de IPI</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="base_ipi" value="<?= (isset($venda)) ? number_format($venda->base_ipi, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="total_ipi">Valor de IPI</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="total_ipi" value="<?= (isset($venda)) ? number_format($venda->total_ipi, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <div class="form-check">
                                                                                <input class="form-check-input" type="checkbox" id="subtr_irff" <?= (isset($venda) && $venda->subtr_irff == 'S') ? 'checked' : '' ?>>
                                                                                <label for="subtr_irff" class="form-check-label mb-2">Total de IRRF</label>
                                                                            </div>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="irrf" value="<?= (isset($venda)) ? number_format($venda->irrf, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>" <?= (!isset($venda) || $venda->subtr_irff == 'N') ? 'readonly' : '' ?>>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <div class="form-check">
                                                                                <input class="form-check-input" type="checkbox" id="subtr_inss" <?= (isset($venda) && $venda->subtr_inss == 'S') ? 'checked' : '' ?>>
                                                                                <label for="subtr_inss" class="form-check-label mb-2">Total de INSS</label>
                                                                            </div>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="inss" value="<?= (isset($venda)) ? number_format($venda->inss, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>" <?= (!isset($venda) || $venda->subtr_inss == 'N') ? 'readonly' : '' ?>>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="confins_dest">Valor de CONFINS</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="confins_dest" value="<?= (isset($venda)) ? number_format($venda->confins_dest, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="pis_dest">Valor de PIS/PASEP</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="pis_dest" value="<?= (isset($venda)) ? number_format($venda->pis_dest, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="csll_dest">Total de CSLL</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="csll_dest" value="<?= (isset($venda)) ? number_format($venda->csll_dest, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <!-- Tributos Estaduais -->
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Tributos Estaduais
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="base_icms">Base de ICMS</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="base_icms" value="<?= (isset($venda)) ? number_format(0, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="valor_icms">Valor de ICMS</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="valor_icms" value="<?= (isset($venda)) ? number_format(0, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="valor_icms_sub">Valor de ICMS/ST</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="valor_icms_sub" value="<?= (isset($venda)) ? number_format($venda->valor_icms_sub, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="base_icms_sub">Base de ICMS/ST</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="base_icms_sub" value="<?= (isset($venda)) ? number_format($venda->base_icms_sub, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="valor_icms_rec">Valor de ICMS/Recolhimento</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="valor_icms_rec" value="<?= (isset($venda)) ? number_format($venda->valor_icms_rec, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="base_fcp">Base de FCP</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="base_fcp" value="<?= (isset($venda)) ? number_format($venda->base_fcp, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="valor_fcp">FCP</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="valor_fcp" value="<?= (isset($venda)) ? number_format($venda->valor_fcp, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="valor_difal">DIFAL</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="valor_difal">
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                        <!-- Tributos Municipais -->
                                                        <div class="card">
                                                            <div class="card-header">
                                                                Tributos Municipais
                                                            </div>
                                                            <div class="card-body">
                                                                <div class="row">
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="base_issqn">Base de cálculo ISSQN</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="base_issqn" value="<?= (isset($venda)) ? number_format($venda->base_issqn, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="issqn">Total de ISSQN</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="issqn" value="<?= (isset($venda)) ? number_format($venda->issqn, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-sm-3">
                                                                        <div class="form-group has-error">
                                                                            <label for="issqn_retido">Total de ISSQN retido</label>
                                                                            <input type="text" class="form-control decimalUnitVendas" id="issqn_retido" value="<?= (isset($venda)) ? number_format($venda->issqn_retido, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <!-- Despesas -->
                                                <div class="card">
                                                    <div class="card-header">
                                                        Despesas
                                                    </div>
                                                    <div class="card-body">
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="frete_seguro">Frete + Seguro</label>
                                                                    <input type="text" class="form-control decimalUnitVendas total_geral" id="frete_seguro" value="<?= (isset($venda)) ? number_format($venda->valor_frete + $venda->valor_seguro, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="outras_despesas">Outras despesas</label>
                                                                    <input type="text" class="form-control decimalUnitVendas total_geral" id="outras_despesas" value="<?= (isset($venda)) ? number_format($venda->outras_despesas, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <!-- Produtos -->
                                                <div class="card">
                                                    <div class="card-header">
                                                        Produtos
                                                    </div>
                                                    <div class="card-body">
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="qtde_produtos">Quantidade total</label>
                                                                    <input type="text" class="form-control decimalQtdeVendas" id="qtde_produtos" readonly>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="total_produtos">Total bruto </label>
                                                                    <input type="text" class="form-control decimalUnitVendas" id="total_produtos" value="<?= (isset($venda)) ? number_format($venda->total_produtos, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>" readonly>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="per_desconto_produto">% desconto </label>
                                                                    <input type="text" class="form-control decimalUnitVendas" id="per_desconto_produto" value="<?= (isset($venda)) ? number_format($venda->per_desconto_produto, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                    <span class="per_desc_max"></span>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="desconto_produto">Total de desconto </label>
                                                                    <input type="text" class="form-control decimalUnitVendas total_geral" id="desconto_produto" value="<?= (isset($venda)) ? number_format($venda->desconto_produto, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                <!-- Serviços -->
                                                <div class="card">
                                                    <div class="card-header">
                                                        Serviços
                                                    </div>
                                                    <div class="card-body">
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="qtde_servicos">Quantidade total</label>
                                                                    <input type="text" class="form-control decimalQtdeVendas" id="qtde_servicos" readonly>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="total_servico">Total bruto </label>
                                                                    <input type="text" class="form-control decimalUnitVendas" id="total_servico" value="<?= (isset($venda)) ? number_format($venda->total_servico, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>" readonly>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="per_desconto_servico">% desconto </label>
                                                                    <input type="text" class="form-control decimalUnitVendas" id="per_desconto_servico" value="<?= (isset($venda)) ? number_format($venda->per_desconto_servico, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                    <span class="per_desc_max"></span>
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="desconto_servico">Total de desconto </label>
                                                                    <input type="text" class="form-control decimalUnitVendas total_geral" id="desconto_servico" value="<?= (isset($venda)) ? number_format($venda->desconto_servico, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                                <!-- Orçamento -->
                                                <div class="card">
                                                    <div class="card-header">
                                                        Orçamento
                                                    </div>
                                                    <div class="card-body">
                                                        <div class="row">
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="adic_financeiro">Adicional financeiro</label>
                                                                    <input type="text" class="form-control decimalUnitVendas total_geral" id="adic_financeiro" value="<?= (isset($venda)) ? number_format($venda->adic_financeiro, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ",", ".") : '0,00' ?>">
                                                                </div>
                                                            </div>
                                                            <div class="col-sm-3">
                                                                <div class="form-group has-error">
                                                                    <label for="total_geral">Total de orçamento</label>
                                                                    <input type="text" class="form-control decimalUnitVendas" id="total_geral" value="<?= isset($venda) ? number_format($venda->total_geral, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ',', '.') : '0,00' ?>" readonly>
                                                                </div>
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </div>

                                <!-- Collapse Parcelas -->
                                <div class="panel-group">
                                    <div class="panel panel-default card">
                                        <div class="panel-heading card-header">
                                            <h5 class="panel-title"><a data-toggle="collapse" href="#collapseParcelas">Parcelas <span id="iColParcelas"><i class="fas fa-angle-down"></i></span></a></h5>
                                        </div>
                                        <div id="collapseParcelas" class="panel-collapse collapse card-body">
                                            <div class="panel-body">
                                                <div class="mb-4">
                                                    <label for="forma_pagamento_id">Forma de pagamento <span class="text-danger font-weight-bold">*</span></label>
                                                    <input type="hidden" id="forma_pagamento_id" name="forma_pagamento_id" class="form-control" value="<?= (isset($venda->forma_pagamento)) ? $venda->forma_pagamento->codigo : '' ?>">

                                                    <div class="input-group">
                                                        <span class="form-control span_input" id="forma_pagamento"><?= (isset($venda->forma_pagamento)) ? $venda->forma_pagamento->descricao : '' ?></span>
                                                        <div class="input-group-append">
                                                            <button type="button" id="forma_pagamento_btn" class="btn btn-default">
                                                                <i class="fa fa-search"></i>
                                                            </button>
                                                        </div>
                                                    </div>

                                                    <p id="forma_pagamento_p" class="text-danger"></p>
                                                    <div class="invalid-feedback">Por favor preencha o campo!</div>
                                                </div>

                                                <ul class="list-group" id="tb_parcelas">
                                                    <?php
                                                    if (isset($venda) && count($venda->parcelas) > 0) {
                                                        $semana = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado'];

                                                        $cnt = 0;
                                                        foreach ($venda->parcelas as $parcela) {
                                                            $data_inicio = new DateTime();
                                                            $data_fim = new DateTime($parcela->vencimento);
                                                            $dateInterval = $data_inicio->diff($data_fim);
                                                    ?>
                                                            <li class="list-group-item p-3 mb-2 shadow-sm rounded border parcelas_item" style="background: #fff;">
                                                                <input type="hidden" id="parcela_tp_receb_<?= $parcela->parcela ?>" value="<?= $parcela->tipo_receb->codigo ?>">
                                                                <input type="hidden" class="parcelas_seq" value="<?= $parcela->parcela ?>">

                                                                <!-- Topo da Parcela: Badge e Prazo -->
                                                                <div class="d-flex align-items-center justify-content-between mb-2">
                                                                    <span class="badge badge-primary px-2 py-1" style="font-size: 0.82rem; font-weight: 600;">
                                                                        <i class="fas fa-file-invoice-dollar mr-1"></i> Parcela <?= $parcela->parcela ?>
                                                                    </span>
                                                                    <span class="text-muted small">
                                                                        <i class="far fa-clock mr-1 text-secondary"></i>Prazo: <b id="parcela_span_<?= $cnt ?>" class="text-dark"><?= $dateInterval->days + 1 ?></b> dias
                                                                    </span>
                                                                </div>

                                                                <!-- Linha 1: Valor e Vencimento lado a lado -->
                                                                <div class="form-row">
                                                                    <div class="col-6">
                                                                        <label class="small text-muted mb-1 font-weight-bold">Valor</label>
                                                                        <div class="input-group input-group-sm">
                                                                            <div class="input-group-prepend">
                                                                                <span class="input-group-text bg-light font-weight-bold">R$</span>
                                                                            </div>
                                                                            <input id="valor_parcela_<?= $cnt ?>" class="form-control form-control-sm decimalUnitVendas parcelas_valor font-weight-bold text-dark" value="<?= number_format($parcela->valor, isset($venda->filial) ? $venda->filial->decimal_prod_unit_vendas : 2, ',', '.') ?>">
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-6">
                                                                        <label class="small text-muted mb-1 font-weight-bold">Vencimento</label>
                                                                        <div class="input-group input-group-sm">
                                                                            <div class="input-group-prepend">
                                                                                <span class="input-group-text bg-light"><i class="far fa-calendar-alt text-primary"></i></span>
                                                                            </div>
                                                                            <input id="parcela_vencimento_<?= $cnt ?>" type="date" class="form-control form-control-sm parcelas_vencimento" value="<?= $parcela->vencimento ?>">
                                                                        </div>
                                                                    </div>
                                                                </div>

                                                                <!-- Linha 2: Tipo de Recebimento e Dia da Semana -->
                                                                <div class="form-row mt-2 align-items-end">
                                                                    <div class="col-7">
                                                                        <label class="small text-muted mb-1 font-weight-bold">Tipo de Recebimento</label>
                                                                        <div class="input-group input-group-sm">
                                                                            <div class="input-group-prepend">
                                                                                <span class="input-group-text bg-light"><i class="fas fa-money-check-alt text-secondary"></i></span>
                                                                            </div>
                                                                            <select id='parcela_tipo_recebimento_<?= $cnt ?>' class='form-control form-control-sm parcelas_tipo_recebimento'>
                                                                                <option value="<?= $parcela->tipo_receb->codigo ?>"><?= $parcela->tipo_receb->nome ?></option>
                                                                            </select>
                                                                        </div>
                                                                    </div>
                                                                    <div class="col-5">
                                                                        <div class="p-1 px-2 rounded bg-light border text-truncate" style="height: 31px; display: flex; align-items: center;">
                                                                            <span class="small text-muted text-truncate" style="font-size: 0.78rem;">
                                                                                <i class="far fa-calendar-check text-info mr-1"></i><span id="parcela_semana_<?= $cnt ?>" class="font-weight-bold text-dark"><?= $semana[date('w', strtotime($parcela->vencimento))] ?></span>
                                                                            </span>
                                                                        </div>
                                                                    </div>
                                                                </div>
                                                            </li>
                                                    <?php
                                                            $cnt++;
                                                        }
                                                    }
                                                    ?>
                                                </ul>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>

                            <!-- Grid Photos -->
                            <div class="col-md-12" id="div_fotos">
                                <div class="card card-default">
                                    <div class="card-header">
                                        <h3 class="card-title">
                                            Fotos da Ordem de Serviço
                                        </h3>
                                    </div>
                                    <div class="card-body">
                                        <div class="row">
                                            <div class="col-md-3 mb-3">
                                                <div id="caminho_fotos"></div>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <!-- Exibição da Foto Grande -->
                            <!-- Lightbox para exibição da imagem ampliada -->
                            <div id="lightbox" style="display: none; position: fixed; top: 0; left: 0; width: 100%; height: 100%; background: rgba(0,0,0,0.8); justify-content: center; align-items: center; z-index: 99999;">
                                <div style="position: relative;">
                                    <button id="close-lightbox" style="position: absolute; top: 10px; right: 10px; background: rgba(0, 0, 0, 0.5); border: none; outline: none; font-size: 1.5625rem; color: white; cursor: pointer; border-radius: 50%; width: 35px; height: 35px; display: flex; align-items: center; justify-content: center;"><i class="bi bi-x"></i></button>
                                    <img id="lightbox-img" src="" style="max-width: 95vw; max-height: 95vh; border: 5px solid white; display: block;">
                                </div>
                            </div>

                            <?php if (session()->get('user_data')['tipo'] == "T"): ?>
                                <div class="form-check">
                                    <input class="form-check-input" type="checkbox" name="imprimir" id="imprimir">
                                    <label for="imprimir" class="form-check-label mb-2">Imprimir via</label>
                                </div>
                            <?php endif ?>

                            <!-- Total com os impostos calculados pela API e os avisos do cálculo -->
                            <div class="border rounded p-2 mb-2 bg-light">
                                <div class="d-flex justify-content-between"><span class="text-muted">Impostos e retenções</span><span>R$ <span id="impostos_total_texto">0,00</span></span></div>
                                <div class="d-flex justify-content-between"><strong>Total</strong><strong>R$ <span id="total_geral_barra"><?= isset($venda) ? number_format($venda->total_geral, 2, ',', '.') : '0,00' ?></span></strong></div>
                            </div>
                            <div id="avisos_impostos" class="alert alert-warning small d-none" role="status" aria-live="polite"></div>

                            <button type="button" id="salvar_btn" class="btn btn-primary mr-2">Salvar</button>

                            <?php // como no aplicativo: sem 017.11 o botão não aparece ?>
                            <?php if (session()->get('user_data')['tipo'] != "T" && has_permission('017.11')): ?>
                                <button type="button" id="salvar_finalizar_btn" class="btn btn-secondary">Salvar e finalizar</button>
                            <?php endif ?>
                        </form>
                    </div>

                    <!-- /.card-body -->
                    <div class="overlay d-none">
                        <i class="fas fa-2x fa-sync fa-spin"></i>
                    </div>
                </div>
                <!-- /.card -->
            </div>
        </div>
    </div>
    <!-- /.container-fluid -->
</div>
<!-- /.container -->


<!-- Empresas -->
<div class="modal fade" id="modal-empresa" tabindex="-1" role="dialog" aria-labelledby="modal-empresa">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Empresas</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-empresas" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-empresas">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Modal Cliente -->
<div class="modal fade" id="modal-cliente" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Clientes</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-clientes" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-clientes">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Vendedor -->
<div class="modal fade" id="modal-vendedor" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Vendedor</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-vendedores" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-vendedores">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Setor de estoque -->
<div class="modal fade" id="modal-setEstoque" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <input type="hidden" name="sales_id" id="sale_id" value="">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="overlay d-none">
                <i class="fas fa-3x fa-sync fa-spin"></i>
            </div>
            <div class="modal-header">
                <h5 class="modal-title"></h5>
                <button type="button" class="close" data-bs-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-setor_estoque" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-setor_estoque">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-bs-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Centro de custo -->
<div class="modal fade" id="modal-centro_custo" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Centro de custo</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-centro_custo" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-centro_custo">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Tipo pedido -->
<div class="modal fade" id="modal-tipo_pedido" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Tipo de pedido</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-tipo_pedido" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-tipo_pedido">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Produto -->
<div class="modal fade" id="modal-produto" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true" data-aviso-unitario="<?= esc(aviso_permissao('017.61'), 'attr') ?>" data-aviso-tabela="<?= esc(aviso_permissao('017.36'), 'attr') ?>" data-aviso-unidade="<?= esc(aviso_permissao('017.65'), 'attr') ?>">
    <div class="modal-dialog modal-xl" role="document">

        <div class="modal-content">

            <div class="modal-header">
                <h5 class="modal-title">Produto</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <button type="button" id="close_camera" class="btn btn-default btn-sm" style="display: none; margin-bottom: 10px;">Fechar Câmera</button>
                <video id="video" autoplay muted playsinline style="width: 100%;display: none;"></video>
                <canvas id="canvasProcessed" style="display: none;"></canvas>
                <canvas id="overlayCanvas" style="position: absolute; top: 0; left: 0;"></canvas>
                <button id="send_to_backend" style="display: none;">𝄃𝄂𝄀𝄁𝄃𝄂𝄂𝄃 Ler Código de Barras</button>

                <div class="row">
                    <div class="col-sm-12">
                        <div class="form-group has-error">
                            <label for="tabela_ref">Tabela de Preços</label>
                            <div class="row">
                                <div class="col-sm-10">
                                    <div class="input-group">
                                        <input type="hidden" id="m_tabela" class="form-control" value="<?= (isset($venda->tabela)) ? $venda->tabela->codigo : '' ?>">
                                        <span class="form-control span_input" id="tabela_ref"><?= (isset($venda->tabela)) ? $venda->tabela->descricao : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="m_tabela_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="m_tabela_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <input type="hidden" id="produto_id">
                            <label for="m_produto">Produto</label>
                            <div class="row">
                                <div class="col-sm-12">
                                    <div class="input-group">
                                        <span class="form-control span_input" id="produto"></span>
                                        <div class="input-group-append">
                                            <button type="button" id="produto_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                            <button type="button" id="produto_btn_codbarras" class="btn btn-default">
                                                <i class="fa fa-barcode"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="produto_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_quantidade">Quantidade</label>
                            <input type="text" class="form-control modalProdutoInput" id="m_quantidade" name="m_quantidade" placeholder="Quantidade" min="1">
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_unidade">Unidade</label>
                            <select class="form-control" id="m_unidade" disabled></select>
                            <small class="ajuda d-block" id="m_unidade_ajuda"></small>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_preco">Preço</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_preco" name="m_preco" placeholder="Preço">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_per_desc">% de desc</label>
                            <div class="input-group">
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_per_desc" name="m_per_desc" placeholder="% de desconto">
                                <div class="input-group-prepend">
                                    <span class="input-group-text">%</span>
                                </div>
                            </div>
                            <span class="per_desc_max"></span>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_desconto">Desc. Unit.</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_desconto" name="m_desconto" placeholder="Desconto">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="m_total">Total</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_total" name="m_total" placeholder="Total" readonly>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row align-items-center mb-2">
                    <div class="col-4 col-sm-3 text-center">
                        <img id="produto_img" src="" class="img-thumbnail" style="max-height: 90px; max-width: 100%; object-fit: contain; display: none;" onerror="this.onerror=null; this.src='/dist/img/no-image.png';">
                    </div>
                    <div class="col-8 col-sm-9">
                        <p id="produto_ref" class="mb-1 font-weight-bold" style="word-break: break-word; overflow-wrap: break-word; white-space: normal;"></p>
                        <p id="marca_ref" class="mb-1 text-muted small" style="display: none;"></p>
                        <p id="estoque_ref" class="mb-1 text-muted small" style="display: none;"></p>
                        <p id="preco_ref" class="mb-1 text-muted"></p>
                        <!-- Preço para o cliente: de onde veio, mínimo e desconto máximo (preco_venda.js) -->
                        <div id="preco_origem"></div>
                        <div id="preco_alerta" class="alert alert-danger py-2 px-3 small mb-2" role="alert" style="display:none"></div>
                    </div>
                </div>
                <div class="modal-footer">
                    <input type="hidden" id="position">
                    <button type="button" id="btnProdutoAdd" class="btn btn-primary">Adicionar</button>
                    <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
                </div>
            </div>
        </div>
    </div>
</div>

<!-- Add Produtos -->
<div class="modal fade" id="modal-addProduto" tabindex="-1" role="dialog" aria-labelledby="modalAddProdutoLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modalAddProdutoLabel">Produtos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="form-group mb-2">
                    <div class="input-group input-group-sm">
                        <input type="text" id="m_busca-addProduto" class="form-control" placeholder="Buscar código, descrição, cód. barras, marca...">
                        <div class="input-group-append">
                            <button type="button" id="btnLimparBuscaMobile" class="btn btn-default" title="Limpar busca">
                                <i class="fas fa-times"></i>
                            </button>
                        </div>
                    </div>
                    <small class="form-text text-muted mt-1">
                        <i class="fas fa-info-circle text-primary"></i> Busca por código, descrição, cód. barras, cód. interno ou marca. Para busca exata, digite o código seguido de caractere especial (ex: <code>10.</code> ou <code>10#</code>).
                    </small>
                </div>

                <ul class="list-group mb-3" id="lista-addProduto">
                    <li class="list-group-item text-center py-4">
                        <div class="spinner-border spinner-border-sm text-primary"></div> Carregando produtos...
                    </li>
                </ul>

                <!-- Paginação Mobile -->
                <div id="m_paginacao_container" class="border-top pt-2">
                    <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap">
                        <div id="m_produtos_info" class="text-muted small">Mostrando 0 de 0 produtos</div>
                        <div class="d-flex align-items-center">
                            <label for="m_produtos_limit" class="small text-muted mb-0 mr-1">Por pág.:</label>
                            <select id="m_produtos_limit" class="form-control form-control-sm" style="width: auto; height: 28px; padding: 2px 6px;">
                                <option value="10" selected>10</option>
                                <option value="25">25</option>
                                <option value="50">50</option>
                            </select>
                        </div>
                    </div>
                    <nav aria-label="Navegação de produtos" class="d-flex justify-content-center">
                        <ul class="pagination pagination-sm mb-0">
                            <li class="page-item" id="btnPagPrimeira">
                                <a class="page-link" href="javascript:void(0)" title="Primeira página"><i class="fas fa-angle-double-left"></i></a>
                            </li>
                            <li class="page-item" id="btnPagAnterior">
                                <a class="page-link" href="javascript:void(0)" title="Página anterior"><i class="fas fa-angle-left"></i></a>
                            </li>
                            <li class="page-item disabled" id="btnPagAtual">
                                <span class="page-link text-dark font-weight-bold" id="textoPagAtual">Página 1 de 1</span>
                            </li>
                            <li class="page-item" id="btnPagProxima">
                                <a class="page-link" href="javascript:void(0)" title="Próxima página"><i class="fas fa-angle-right"></i></a>
                            </li>
                            <li class="page-item" id="btnPagUltima">
                                <a class="page-link" href="javascript:void(0)" title="Última página"><i class="fas fa-angle-double-right"></i></a>
                            </li>
                        </ul>
                    </nav>
                </div>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Produto Impostos -->
<div class="modal fade" id="modal-impostos" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Impostos</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">

                <!-- Tributos Federais -->
                <div class="card">
                    <div class="card-header">
                        Tributos Federais
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de IPI</label>
                                    <span id="m_base_ipi"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de IPI</label>
                                    <span id="m_valor_ipi"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Regra PIS / CONFINS</label>
                                    <span id="m_regra_pis_cofins"></span>
                                </div>
                            </div>

                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de PIS</label>
                                    <span id="m_aliquota_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de PIS</label>
                                    <span id="m_incidencia_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de PIS</label>
                                    <span id="m_base_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de PIS</label>
                                    <span id="m_valor_pis"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>CST PIS</label>
                                    <span id="m_cst_pis"></span>
                                </div>
                            </div>


                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de COFINS</label>
                                    <span id="m_aliquota_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de COFINS</label>
                                    <span id="m_incidencia_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de COFINS</label>
                                    <span id="m_base_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de COFINS</label>
                                    <span id="m_valor_cofins"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>CST COFINS</label>
                                    <span id="m_cst_cofins"></span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <!-- Tributos Estaduais -->
                <div class="card">
                    <div class="card-header">
                        Tributos Estaduais
                    </div>
                    <div class="card-body">
                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Regra ICMS</label>
                                    <span id="m_regra_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de ICMS</label>
                                    <span id="m_aliquota_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de ICMS</label>
                                    <span id="m_incidencia_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de ICMS</label>
                                    <span id="m_base_icms"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de ICMS</label>
                                    <span id="m_valor_icms"></span>
                                </div>
                            </div>

                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de ICMS Subtração</label>
                                    <span id="m_aliquota_icms_subtracao"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de ICMS Subtração</label>
                                    <span id="m_incidencia_icms_subtracao"></span>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de ICMS ST</label>
                                    <span id="m_aliquota_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Incidência de ICMS ST</label>
                                    <span id="m_incidencia_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Margem de ICMS ST</label>
                                    <span id="m_margem_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Pauta de ICMS ST</label>
                                    <span id="m_pauta_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de ICMS ST</label>
                                    <span id="m_base_icmsst"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de ICMS ST</label>
                                    <span id="m_valor_icmsst"></span>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Regra FCP</label>
                                    <span id="m_regra_fcp"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Alíquota de FCP</label>
                                    <span id="m_aliquota_fcp"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Base de FCP</label>
                                    <span id="m_base_fcp"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group has-error">
                                    <label>Valor de FCP</label>
                                    <span id="m_valor_fcp"></span>
                                </div>
                            </div>
                        </div>

                        <div class="row">
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label>Alíquota de DIFAL</label>
                                    <span id="m_aliquota_difal"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label>Base de DIFAL</label>
                                    <span id="m_base_difal"></span>
                                </div>
                            </div>
                            <div class="col-sm-3">
                                <div class="form-group">
                                    <label>Valor de DIFAL</label>
                                    <span id="m_valor_difal"></span>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>


            </div>
            <div class="modal-footer">
                <input type="hidden" id="position">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Padronizado -->
<div class="modal fade" id="modal-padronizado" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Padronizado</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <!-- <div class="row">
                    <div class="col-sm-12">
                        <div class="form-group has-error">
                            <label for="tabela_ref">Tabela de Preços</label>
                            <div class="row">
                                <div class="col-sm-2">
                                    <div class="input-group">
                                        <input type="text" id="mp_tabela" class="form-control" value="<?= (isset($venda->tabela)) ? $venda->tabela->codigo : '' ?>">
                                        <div id="mp_tabela_spin" class="input-group-append" style="display:none">
                                            <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-sm-10">
                                    <div class="input-group">
                                        <span class="form-control span_input" id="mp_tabela_ref"><?= (isset($venda->tabela)) ? $venda->tabela->descricao : '' ?></span>
                                        <div class="input-group-append">
                                            <button type="button" id="mp_tabela_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p id="mp_tabela_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                </div> -->

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="mp_padronizado">Padronizado</label>
                            <div class="row">
                                <div class="col-sm-12">
                                    <div class="input-group">
                                        <input type="text" id="padronizado_id" class="form-control">
                                        <div class="input-group-append">
                                            <button type="button" id="padronizado_btn" class="btn btn-default">
                                                <i class="fa fa-search"></i>
                                            </button>
                                        </div>
                                    </div>
                                    <div id="padronizado_spin" class="input-group-append" style="display:none">
                                        <div class="spinner-border spinner-border-sm mt-2 ml-2" role="status"></div>
                                    </div>
                                </div>
                            </div>
                            <p id="padronizado_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="mp_quantidade">Quantidade</label>
                            <input type="text" class="form-control modalPadronizadoInput decimalQtdeVendas" id="mp_quantidade" name="mp_quantidade" placeholder="Quantidade" min="1">
                        </div>
                    </div>
                </div>

                <!-- <div class="row">
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_preco">Preço</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_preco" name="mp_preco" placeholder="Preço">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_per_desc">% de desc</label>
                            <div class="input-group">
                            <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_per_desc" name="mp_per_desc" placeholder="% de desconto">
                                <div class="input-group-prepend">
                                    <span class="input-group-text">%</span>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_desconto">Desconto</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_desconto" name="mp_desconto" placeholder="Desconto">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-3">
                        <div class="form-group">
                            <label for="mp_total">Total</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalPadronizadoInput decimalUnitVendas" id="mp_total" name="mp_total" placeholder="Total" readonly>
                            </div>
                        </div>
                    </div>
                </div> -->

                <div class="row">
                    <div class="col-sm-12">
                        <p id="padronizado_ref">
                        <p>
                        <p id="mp_preco_ref">
                        <p>
                    </div>
                </div>
            </div>
            <div class="modal-footer">
                <input type="hidden" id="position">
                <button type="button" id="btnPadronizadoAdd" class="btn btn-primary">Adicionar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Servico -->
<div class="modal fade" id="modal-servico" tabindex="0" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Serviço</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group has-error">
                            <label for="m_servico">Serviço</label>
                            <div class="input-group">
                                <input type="text" id="servico_id" class="form-control">
                                <div class="input-group-append">
                                    <button type="button" id="servico_btn" class="btn btn-default">
                                        <i class="fa fa-search"></i>
                                    </button>
                                </div>
                            </div>
                            <p id="servico_p" class="text-danger"></p>
                            <div class="invalid-feedback">Por favor preencha o campo!</div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_qtd">Quantidade</label>
                            <input type="text" class="form-control modalProdutoInput decimalQtdeVendas" id="m_servico_qtd" placeholder="Quantidade">
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_preco">Preço</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_servico_preco" placeholder="Preço">
                            </div>
                        </div>
                    </div>
                </div>

                <div class="row">
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_per_desc">% de desc</label>
                            <div class="input-group">
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_servico_per_desc" placeholder="% de desconto">
                                <div class="input-group-prepend">
                                    <span class="input-group-text">%</span>
                                </div>
                            </div>
                            <span class="per_desc_max"></span>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_desconto">Desc. Unit.</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_servico_desconto" placeholder="Desconto">
                            </div>
                        </div>
                    </div>
                    <div class="col-sm-4">
                        <div class="form-group">
                            <label for="m_servico_total">Total</label>
                            <div class="input-group">
                                <div class="input-group-append">
                                    <span class="input-group-text">R$</span>
                                </div>
                                <input type="text" class="form-control modalProdutoInput decimalUnitVendas" id="m_servico_total" placeholder="Total" readonly>
                            </div>
                        </div>
                    </div>
                </div>

                <p id="servico_ref" class="mb-1 font-weight-bold" style="word-break: break-word; overflow-wrap: break-word; white-space: normal;"></p>
                <p id="servico_preco_ref" class="mb-1 text-muted"></p>
            </div>
            <div class="modal-footer">
                <button type="button" id="btnServicoAdd" class="btn btn-primary">Adicionar</button>
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Produtos/Serviços das ultimas compras -->
<div class="modal fade" id="modal-produtos_servicos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title" id="modal_title-produtos_servicos">Produtos comprados pelo cliente</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-produtos_servicos" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Pedido</th>
                            <th>Data</th>
                            <th>Quantidade</th>
                        </tr>
                    </thead>
                    <tbody></tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Tabela de preços -->
<div class="modal fade" id="modal-tabela_precos" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Tabela de preços</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-tabela_precos" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-tabela_precos">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Marketplace Intermediador -->
<div class="modal fade" id="modal-marketplace" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Intermediador/Marketplace</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-marketplace" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-marketplace">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Intermediador de pagamento -->
<div class="modal fade" id="modal-inter_pagamento" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Intermediador de pagamento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-inter_pagamento" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-inter_pagamento">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Transportadora -->
<div class="modal fade" id="modal-transportadora" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Transportadora</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-transportadora" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-transportadora">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Forma de pagamento -->
<div class="modal fade" id="modal-forma_pagamento" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-scrollable" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Forma de pagamento</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <div class="mb-2">
                    <input type="text" id="m_busca-forma_pagamento" class="form-control form-control-sm" placeholder="Buscar">
                </div>

                <ul class="list-group" id="lista-forma_pagamento">
                    <li class="list-group-item">
                        <div class="spinner-border spinner-border-sm"></div>
                    </li>
                </ul>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Add Padronizados -->
<div class="modal fade" id="modalAddPadronizado" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Padronizado</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-add_padronizado" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Preço</th>
                        </tr>
                    </thead>
                    <tbody></tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- Add Servicos -->
<div class="modal fade" id="modalAddServico" tabindex="-1" role="dialog" aria-labelledby="exampleModalLabel" aria-hidden="true">
    <div class="modal-dialog modal-xl" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title">Serviço</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Close">
                    <span aria-hidden="true">&times;</span>
                </button>
            </div>
            <div class="modal-body">
                <table id="datatable-add_servico" class="table" style="cursor:pointer">
                    <thead>
                        <tr>
                            <th>Cód.</th>
                            <th>Descrição</th>
                            <th>Grade</th>
                            <th>Preço</th>
                        </tr>
                    </thead>
                    <tbody>
                    </tbody>
                </table>
            </div>
            <div class="modal-footer">
                <button type="button" class="btn btn-default" data-dismiss="modal">Fechar</button>
            </div>
        </div>
    </div>
</div>

<!-- <script type="module" src='/dist/js/pages/sales_mobile.js'></script> -->

<script>
    window.userId = <?= json_encode(session('user_data')['id'] ?? null) ?>;
    window.getSalesRedirectUrl = function(subpath) {
        subpath = (subpath !== undefined && subpath !== null ? String(subpath) : 'general/sales').replace(/^\/+/, '');
        var origin = window.location.origin;
        var pathname = window.location.pathname || '';
        var match = pathname.match(/^(.*?)(?:\/general)?\/sales(?:\/|$)/i);
        if (match && typeof match[1] === 'string') {
            var prefix = match[1].replace(/\/+$/, '');
            return origin + (prefix ? prefix : '') + (subpath ? '/' + subpath : '');
        }
        var segments = pathname.replace(/^\/+|\/+$/g, '').split('/');
        var systemRoutes = ['sales', 'general', 'auth', 'admin', 'financial', 'purchase', 'products', 'dashboard', 'ppcp', 'param'];
        if (segments.length > 0 && segments[0] && systemRoutes.indexOf(segments[0].toLowerCase()) === -1) {
            return origin + '/' + segments[0] + (subpath ? '/' + subpath : '');
        }
        return origin + (subpath ? '/' + subpath : '');
    };
    window.salesRedirectUrl = window.getSalesRedirectUrl('general/sales');
    window.salesWorkOrderRedirectUrl = window.getSalesRedirectUrl('general/sales/work_order');
    window.appBaseUrl = window.getSalesRedirectUrl('').replace(/\/+$/, '') + '/';
</script>

<?= $this->endSection() ?>