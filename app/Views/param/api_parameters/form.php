<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$titulo = ['create' => 'Novo token da API', 'edit' => 'Editar token da API', 'view' => 'Token da API'][$method] ?? 'Token da API';
$secao = function (string $id, string $titulo, string $resumo = '') {
    return '<div class="card-header"><a data-toggle="collapse" href="#' . $id . '" role="button" aria-expanded="false" aria-controls="' . $id . '">'
        . '<span>' . $titulo . ($resumo ? ' <small class="d-none d-md-inline">· ' . $resumo . '</small>' : '') . '</span><i class="fas fa-angle-down"></i></a></div>';
};
?>

<style>
    .tipo-token-opcoes { display: grid; grid-template-columns: repeat(auto-fit, minmax(16rem, 1fr)); gap: .75rem; }
    .tipo-token-opcoes label { border: 1px solid #d6dde3; border-radius: 10px; padding: .75rem .9rem; cursor: pointer; margin: 0; font-weight: 400; }
    .tipo-token-opcoes input:checked + label { border-color: #1e1d3f; box-shadow: 0 0 0 2px rgba(30, 29, 63, .25); }
    .tipo-token-opcoes input:focus-visible + label { outline: 2px solid #1e1d3f; outline-offset: 2px; }
    .tipo-token-opcoes b { display: block; margin-bottom: .15rem; }
    .token-novo { font-size: 1rem; word-break: break-all; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch" title="Token inativo é recusado pela API">
                <input type="checkbox" class="custom-control-input" id="ativo" checked>
                <label class="custom-control-label" for="ativo">Token ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" <?= isset($id) ? 'data-id="' . esc($id) . '"' : '' ?>
    <?= bloqueio_permissao('470.05', 'data-aviso-token') ?> <?= bloqueio_permissao('470.03', 'data-aviso-alterar') ?>>
    <div class="container-fluid">
        <form id="form-parametro-api" novalidate onsubmit="return false" autocomplete="off">
            <div class="alert alert-info d-none" id="aviso_fila" role="status">
                <i class="fas fa-stream mr-1"></i> Este é o parâmetro 1, usado pelo Maestria ERP, pelo aplicativo e pela fila de integração. Ele continua como token de aplicação e não pode ser excluído.
            </div>
            <div class="alert alert-danger d-none" id="erros_formulario" role="alert"></div>

            <!-- Identificação e tipo -->
            <div class="card">
                <div class="card-body">
                    <div class="form-row">
                        <div class="form-group col-md-6">
                            <label for="descricao" class="obrigatorio">Descrição</label>
                            <input type="text" id="descricao" class="form-control" maxlength="100" placeholder="Ex.: Loja virtual, Aplicativo de vendas">
                            <div class="campo-alerta d-none" id="alerta_descricao">Informe a descrição.</div>
                        </div>
                    </div>
                    <div class="form-group mb-0" id="grupo_tipo_novo">
                        <label>Tipo do token</label>
                        <div class="tipo-token-opcoes" role="radiogroup" aria-label="Tipo do token">
                            <div>
                                <input type="radio" class="sr-only" name="tipo" id="tipo_integracao" value="INTEGRACAO" checked>
                                <label for="tipo_integracao"><b><i class="fas fa-plug mr-1"></i> Integração</b>
                                    <span class="ajuda">Para loja virtual, marketplace e outros sistemas. O token entra como um usuário de integração e pode fazer o que as permissões e as filiais desse usuário permitem.</span></label>
                            </div>
                            <div>
                                <input type="radio" class="sr-only" name="tipo" id="tipo_aplicacao" value="APLICACAO">
                                <label for="tipo_aplicacao"><b><i class="fas fa-mobile-alt mr-1"></i> Aplicação</b>
                                    <span class="ajuda">Para programas em que a pessoa faz login com o próprio usuário (como o Maestria ERP e o aplicativo). O token só identifica o programa.</span></label>
                            </div>
                        </div>
                    </div>
                    <div class="d-none" id="grupo_tipo_atual">
                        <label class="d-block">Tipo do token</label>
                        <div class="d-flex flex-wrap align-items-center" style="gap:.75rem">
                            <span id="selo_tipo"></span>
                            <span class="ajuda mb-0" id="ajuda_tipo"></span>
                            <button type="button" class="btn btn-outline-primary btn-sm d-none" id="btn_converter">
                                <i class="fas fa-exchange-alt mr-1"></i> Converter em token de integração
                            </button>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Usuário de integração -->
            <div class="card d-none" id="card_integracao">
                <div class="card-header"><h3 class="card-title">Usuário de integração</h3></div>
                <div class="card-body">
                    <div class="form-row align-items-end">
                        <div class="form-group col-md-6">
                            <label for="colaborador_id" class="obrigatorio">Usuário</label>
                            <select id="colaborador_id" class="form-control"><option value="">Escolha o usuário de integração</option></select>
                            <div class="campo-alerta d-none" id="alerta_colaborador">Escolha o usuário de integração (ou crie um).</div>
                        </div>
                        <div class="form-group col-md-6 d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-outline-primary acao-edicao" id="btn_novo_colaborador"><i class="fas fa-user-plus mr-1"></i> Criar usuário de integração</button>
                            <a class="btn btn-outline-secondary d-none" id="link_permissoes" target="_blank" rel="noopener"><i class="fas fa-user-shield mr-1"></i> Permissões</a>
                            <a class="btn btn-outline-secondary d-none" id="link_colaborador" target="_blank" rel="noopener"><i class="fas fa-external-link-alt mr-1"></i> Abrir cadastro</a>
                        </div>
                    </div>
                    <div class="campo-alerta d-none" id="alerta_usuario_situacao"></div>
                    <p class="ajuda mb-0">O token pode fazer o que as permissões deste usuário permitem (Cadastros &gt; Colaboradores &gt; Configurar Permissões), só nas empresas liberadas a ele (Liberação de filial). Usuário de integração não entra no Maestria ERP, no aplicativo nem no desktop. Um usuário pode servir a vários tokens.</p>
                </div>
            </div>

            <!-- Token -->
            <div class="card">
                <div class="card-header"><h3 class="card-title">Token</h3></div>
                <div class="card-body">
                    <div id="token_aplicacao_novo" class="d-none">
                        <label for="token">Token</label>
                        <div class="input-group">
                            <input type="text" id="token" class="form-control text-monospace" readonly maxlength="51">
                            <div class="input-group-append">
                                <button type="button" class="btn btn-outline-secondary" id="btn_copiar_token_novo"><i class="fas fa-copy mr-1"></i><span class="d-none d-sm-inline">Copiar</span></button>
                                <button type="button" class="btn btn-outline-primary" id="btn_sortear_token"><i class="fas fa-sync-alt mr-1"></i><span class="d-none d-sm-inline">Gerar outro</span></button>
                            </div>
                        </div>
                        <p class="ajuda mb-0">Gerado ao acaso: 25 letras ou números, um ponto e mais 25. Vale depois de salvar.</p>
                    </div>
                    <div id="token_integracao_novo" class="d-none">
                        <p class="mb-0"><i class="fas fa-info-circle text-primary mr-1"></i> O token é gerado ao salvar e aparece <b>uma única vez</b>, para você copiar e entregar à integração. O Maestria ERP guarda só uma assinatura dele: depois ninguém consegue vê-lo de novo (se ele se perder, gere um novo).</p>
                    </div>
                    <div id="token_existente" class="d-none">
                        <div class="form-row align-items-end">
                            <div class="form-group col-lg-7">
                                <label for="token_mascarado">Token</label>
                                <div class="input-group">
                                    <input type="text" id="token_mascarado" class="form-control text-monospace" readonly>
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btn_mostrar_token"><i class="fas fa-eye mr-1"></i><span class="d-none d-sm-inline">Mostrar</span></button>
                                        <button type="button" class="btn btn-outline-secondary d-none" id="btn_copiar_token"><i class="fas fa-copy mr-1"></i><span class="d-none d-sm-inline">Copiar</span></button>
                                    </div>
                                </div>
                            </div>
                            <div class="form-group col-lg-5">
                                <button type="button" class="btn btn-outline-danger" id="btn_novo_token"><i class="fas fa-sync-alt mr-1"></i> Gerar novo token</button>
                            </div>
                        </div>
                        <div class="campo-alerta d-none" id="aviso_anterior"></div>
                        <p class="ajuda mb-1" id="ajuda_token_existente"></p>
                        <p class="ajuda mb-0" id="ultimo_uso"></p>
                    </div>
                </div>
            </div>

            <!-- Segurança (integração) -->
            <div class="card d-none" id="card_seguranca">
                <div class="card-header"><h3 class="card-title">Segurança do acesso</h3></div>
                <div class="card-body">
                    <div class="form-row">
                        <div class="form-group col-sm-6 col-lg-3">
                            <label for="validade">Validade</label>
                            <input type="date" id="validade" class="form-control">
                            <p class="ajuda">Opcional. Depois desta data a API recusa o token. Os supervisores são avisados no sino 15 dias antes.</p>
                        </div>
                        <div class="form-group col-sm-6 col-lg-3">
                            <label for="limite_minuto">Limite de chamadas por minuto</label>
                            <input type="number" id="limite_minuto" class="form-control" min="1" max="10000" step="1">
                            <p class="ajuda" id="ajuda_limite">Vazio: o padrão da API. Acima do limite a API responde "muitas requisições" e pede para tentar de novo em alguns segundos.</p>
                        </div>
                        <div class="form-group col-lg-6">
                            <label for="ips_permitidos">IPs permitidos</label>
                            <textarea id="ips_permitidos" class="form-control text-monospace" rows="2" maxlength="1000" placeholder="Ex.: 200.150.10.20, 177.20.0.0/16"></textarea>
                            <p class="ajuda">Opcional. Só aceita chamadas destes endereços (separe por vírgula ou espaço; aceita faixas como 177.20.0.0/16). Vazio: qualquer endereço.</p>
                        </div>
                    </div>
                    <div class="form-row">
                        <div class="form-group col-sm-6 col-lg-3 mb-0">
                            <label for="direto_ate">Aceitar o token direto até</label>
                            <input type="date" id="direto_ate" class="form-control">
                        </div>
                        <div class="col-sm-6 col-lg-9 d-flex align-items-end">
                            <p class="ajuda mb-0">A forma segura é a integração trocar o token por um acesso de 1 hora (<code>POST /auth/integracao</code>) e usar esse acesso nas chamadas. Até esta data o token enviado direto em cada chamada ainda é aceito, para dar tempo de ajustar a integração. Vazio: só com a troca.</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card d-none" id="card_rotas">
                    <?= $secao('secao_rotas', 'O que o token de integração pode acessar', 'recursos da API e a permissão de cada um') ?>
                    <div id="secao_rotas" class="collapse">
                        <div class="card-body">
                            <p class="ajuda">Cada chamada confere a permissão do usuário de integração, igual a uma pessoa usando a tela. Recursos fora desta lista são recusados para tokens de integração.</p>
                            <div class="form-group mb-2">
                                <input type="search" id="busca_rotas" class="form-control" placeholder="Procurar recurso" aria-label="Procurar recurso">
                            </div>
                            <div class="table-responsive" id="tabela_rotas"></div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <?= $secao('secao_basic', 'Basic Auth', 'usuário e senha usados por integrações antigas da API do desktop') ?>
                    <div id="secao_basic" class="collapse">
                        <div class="card-body">
                            <div class="form-row">
                                <div class="form-group col-md-4">
                                    <label for="usuario">Usuário</label>
                                    <input type="text" id="usuario" class="form-control" maxlength="100" autocomplete="off">
                                </div>
                                <div class="form-group col-md-4" id="grupo_senha">
                                    <label for="senha">Senha</label>
                                    <input type="password" id="senha" class="form-control" maxlength="100" autocomplete="new-password">
                                    <p class="ajuda" id="ajuda_senha">A senha gravada não é exibida. Deixe em branco para manter.</p>
                                </div>
                                <div class="form-group col-md-4 d-flex align-items-center">
                                    <div class="custom-control custom-checkbox d-none" id="grupo_limpar_senha">
                                        <input type="checkbox" class="custom-control-input" id="limpar_senha">
                                        <label class="custom-control-label" for="limpar_senha">Apagar a senha gravada</label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <?= $secao('secao_pedidos', 'Pedidos e produtos', 'situações dos pedidos, identificação do produto, dados do cliente') ?>
                    <div id="secao_pedidos" class="collapse">
                        <div class="card-body">
                            <div class="row">
                                <div class="col-md-6">
                                    <label class="d-block">Situações de pedido de venda</label>
                                    <p class="ajuda">Pedidos de venda nestas situações aparecem para a integração.</p>
                                    <div id="situacoes_venda" class="mb-3"></div>
                                </div>
                                <div class="col-md-6">
                                    <label class="d-block">Situações de pedido de compra</label>
                                    <p class="ajuda">Pedidos de compra nestas situações aparecem para a integração.</p>
                                    <div id="situacoes_compra" class="mb-3"></div>
                                </div>
                            </div>
                            <div class="form-row">
                                <div class="form-group col-md-4">
                                    <label for="identificacao">Identificar produtos por</label>
                                    <select id="identificacao" class="form-control"></select>
                                    <p class="ajuda">Campo do produto que a integração usa para achar o produto.</p>
                                </div>
                                <div class="form-group col-md-8 d-flex align-items-center">
                                    <div class="custom-control custom-switch">
                                        <input type="checkbox" class="custom-control-input" id="atualizar_cliente">
                                        <label class="custom-control-label" for="atualizar_cliente">Atualizar os dados do cliente ao importar pedido</label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <?= $secao('secao_fila', 'Fila de integração', 'o que entra na fila, setores de estoque e tabelas de preço') ?>
                    <div id="secao_fila" class="collapse">
                        <div class="card-body">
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
                    </div>
                </div>

                <div class="card">
                    <?= $secao('secao_faturamento', 'Faturamento de pedido de compra', 'transação, série e plano por empresa') ?>
                    <div id="secao_faturamento" class="collapse">
                        <div class="card-body">
                            <div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
                                <span class="ajuda mb-0 mr-auto">Como faturar, por empresa, os pedidos de compra recebidos pela API e, se quiser, o pedido de venda correspondente. Uma linha por empresa.</span>
                                <button type="button" class="btn btn-sm btn-primary acao-edicao" id="btn_novo_faturamento"><i class="fas fa-plus mr-1"></i> Adicionar empresa</button>
                            </div>
                            <div id="tabela_faturamento"></div>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('param/api_parameters') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('470.03') ?> href="<?= base_url('param/api_parameters/edit/' . esc($id)) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('param/api_parameters') ?>" class="btn btn-outline-secondary" id="btn_cancelar">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
