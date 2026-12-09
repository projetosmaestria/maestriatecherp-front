<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$titulo = ['create' => 'Novo parâmetro da API', 'edit' => 'Editar parâmetro da API', 'view' => 'Parâmetro da API'][$method] ?? 'Parâmetro da API';
$abas = [
    'acesso' => ['fa-key', 'Acesso'],
    'permissoes' => ['fa-th-list', 'Permissões'],
    'liberacoes' => ['fa-filter', 'Liberações'],
    'pedidos' => ['fa-shopping-cart', 'Pedidos e produtos'],
    'fila' => ['fa-stream', 'Fila de integração'],
    'faturamento' => ['fa-file-invoice', 'Faturamento de pedido de compra'],
];
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch" title="Token inativo é recusado pela API">
                <input type="checkbox" class="custom-control-input" id="ativo" checked>
                <label class="custom-control-label" for="ativo">Parâmetro ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" <?= isset($id) ? 'data-id="' . esc($id) . '"' : '' ?>>
    <div class="container-fluid">
        <form id="form-parametro-api" novalidate onsubmit="return false" autocomplete="off">
            <div class="alert alert-info d-none" id="aviso_fila" role="status">
                <i class="fas fa-stream mr-1"></i> Este é o parâmetro 1, usado pela fila de integração do Maestria ERP. Ele não pode ser excluído.
            </div>
            <div class="alert alert-danger d-none" id="erros_formulario" role="alert"></div>

            <div class="card card-outline card-primary">
                <div class="card-header p-0 border-bottom-0">
                    <ul class="nav nav-tabs flex-nowrap overflow-auto" role="tablist">
                        <?php foreach ($abas as $chave => [$icone, $rotulo]): ?>
                            <li class="nav-item">
                                <a class="nav-link text-nowrap <?= $chave === 'acesso' ? 'active' : '' ?>" id="aba-<?= $chave ?>-tab" data-toggle="pill" href="#aba-<?= $chave ?>" role="tab" aria-controls="aba-<?= $chave ?>">
                                    <i class="fas <?= $icone ?> mr-1"></i><?= $rotulo ?> <span class="badge badge-light border ml-1 d-none" data-contador="<?= $chave ?>"></span>
                                </a>
                            </li>
                        <?php endforeach ?>
                    </ul>
                </div>
                <div class="card-body">
                    <div class="tab-content">
                        <!-- Acesso -->
                        <div class="tab-pane fade show active" id="aba-acesso" role="tabpanel" aria-labelledby="aba-acesso-tab">
                            <div class="form-row">
                                <div class="form-group col-md-6">
                                    <label for="descricao" class="obrigatorio">Descrição</label>
                                    <input type="text" id="descricao" class="form-control text-uppercase" maxlength="100" placeholder="Ex.: LOJA VIRTUAL, APLICATIVO DE VENDAS">
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="token" class="obrigatorio">Token</label>
                                <div class="input-group">
                                    <input type="password" id="token" class="form-control text-monospace" readonly maxlength="51" aria-describedby="ajuda_token">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btn_mostrar_token" title="Mostrar o token" aria-label="Mostrar o token"><i class="fas fa-eye"></i></button>
                                        <button type="button" class="btn btn-outline-secondary" id="btn_copiar_token" title="Copiar o token"><i class="fas fa-copy mr-1"></i><span class="d-none d-sm-inline">Copiar</span></button>
                                        <button type="button" class="btn btn-outline-primary acao-edicao" id="btn_gerar_token" title="Gerar novo token"><i class="fas fa-sync-alt mr-1"></i><span class="d-none d-sm-inline">Gerar novo</span></button>
                                    </div>
                                </div>
                                <small id="ajuda_token" class="form-text text-muted">É a chave que a integração envia em cada chamada. Ao gerar um novo e salvar, o token anterior para de funcionar na hora.</small>
                            </div>
                            <h6 class="mt-4 mb-2">Autenticação Basic Auth <small class="text-muted">· opcional, quando a integração usa usuário e senha</small></h6>
                            <div class="form-row">
                                <div class="form-group col-md-4">
                                    <label for="usuario">Usuário</label>
                                    <input type="text" id="usuario" class="form-control" maxlength="100" autocomplete="off">
                                </div>
                                <div class="form-group col-md-4">
                                    <label for="senha">Senha</label>
                                    <input type="password" id="senha" class="form-control" maxlength="100" autocomplete="new-password">
                                    <small class="form-text text-muted" id="ajuda_senha">A senha gravada não é exibida. Deixe em branco para manter.</small>
                                </div>
                                <div class="form-group col-md-4 d-flex align-items-center">
                                    <div class="custom-control custom-checkbox d-none" id="grupo_limpar_senha">
                                        <input type="checkbox" class="custom-control-input" id="limpar_senha">
                                        <label class="custom-control-label" for="limpar_senha">Apagar a senha gravada</label>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Permissões -->
                        <div class="tab-pane fade" id="aba-permissoes" role="tabpanel" aria-labelledby="aba-permissoes-tab">
                            <div class="d-flex flex-wrap align-items-center mb-3" style="gap:.5rem">
                                <span class="text-muted small mr-auto">Marque o que o token pode fazer em cada recurso: <b>GET</b> consulta, <b>POST</b> inclui, <b>PUT</b> altera e <b>DELETE</b> exclui.</span>
                                <div class="btn-group btn-group-sm acao-edicao" role="group" aria-label="Marcar permissões">
                                    <button type="button" class="btn btn-outline-secondary" data-predefinido="leitura" title="Só consultas (GET) em todos os recursos">Só consulta</button>
                                    <button type="button" class="btn btn-outline-secondary" data-predefinido="tudo">Marcar tudo</button>
                                    <button type="button" class="btn btn-outline-secondary" data-predefinido="nada">Desmarcar tudo</button>
                                </div>
                            </div>
                            <div id="matriz_permissoes"></div>
                        </div>

                        <!-- Liberações -->
                        <div class="tab-pane fade" id="aba-liberacoes" role="tabpanel" aria-labelledby="aba-liberacoes-tab">
                            <p class="text-muted small">Limite os dados que o token enxerga. Com <b>Permitir todos</b> marcado a lista não é usada.</p>
                            <div class="row" id="listas_liberacao"></div>
                        </div>

                        <!-- Pedidos e produtos -->
                        <div class="tab-pane fade" id="aba-pedidos" role="tabpanel" aria-labelledby="aba-pedidos-tab">
                            <div class="row">
                                <div class="col-md-6">
                                    <fieldset class="border rounded p-3 mb-3">
                                        <legend class="w-auto px-2 h6 mb-0">Situações de pedido de venda</legend>
                                        <p class="small text-muted mb-2">Pedidos de venda nestas situações aparecem para a integração.</p>
                                        <div id="situacoes_venda"></div>
                                    </fieldset>
                                </div>
                                <div class="col-md-6">
                                    <fieldset class="border rounded p-3 mb-3">
                                        <legend class="w-auto px-2 h6 mb-0">Situações de pedido de compra</legend>
                                        <p class="small text-muted mb-2">Pedidos de compra nestas situações aparecem para a integração.</p>
                                        <div id="situacoes_compra"></div>
                                    </fieldset>
                                </div>
                            </div>
                            <div class="form-row">
                                <div class="form-group col-md-4">
                                    <label for="identificacao">Identificar produtos por</label>
                                    <select id="identificacao" class="form-control"></select>
                                    <small class="form-text text-muted">Campo do produto que a integração usa para achar o produto.</small>
                                </div>
                                <div class="form-group col-md-8 d-flex align-items-center">
                                    <div class="custom-control custom-switch">
                                        <input type="checkbox" class="custom-control-input" id="atualizar_cliente">
                                        <label class="custom-control-label" for="atualizar_cliente">Atualizar os dados do cliente ao importar pedido</label>
                                    </div>
                                </div>
                            </div>
                        </div>

                        <!-- Fila de integração -->
                        <div class="tab-pane fade" id="aba-fila" role="tabpanel" aria-labelledby="aba-fila-tab">
                            <div class="custom-control custom-switch mb-3">
                                <input type="checkbox" class="custom-control-input" id="fila_ativa">
                                <label class="custom-control-label" for="fila_ativa">Fila ativa <small class="text-muted">· registra na fila as alterações de produtos, preços, estoque e pedidos para a integração buscar</small></label>
                            </div>
                            <div class="form-row">
                                <div class="form-group col-md-6">
                                    <label for="produto_fila">Produtos que entram na fila</label>
                                    <select id="produto_fila" class="form-control"></select>
                                </div>
                                <div class="form-group col-md-6">
                                    <label for="pedido_fila">Pedidos que entram na fila</label>
                                    <select id="pedido_fila" class="form-control"></select>
                                </div>
                            </div>
                            <div class="row" id="listas_fila"></div>
                        </div>

                        <!-- Faturamento de pedido de compra -->
                        <div class="tab-pane fade" id="aba-faturamento" role="tabpanel" aria-labelledby="aba-faturamento-tab">
                            <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
                                <span class="text-muted small mr-auto">Como faturar, por empresa, os pedidos de compra recebidos pela API e, se quiser, o pedido de venda correspondente. Uma linha por empresa.</span>
                                <button type="button" class="btn btn-sm btn-primary acao-edicao" id="btn_novo_faturamento"><i class="fas fa-plus mr-1"></i> Adicionar empresa</button>
                            </div>
                            <div id="tabela_faturamento"></div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('param/api_parameters') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('470.03') ?> href="<?= base_url('param/api_parameters/edit/' . esc($id)) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('param/api_parameters') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
