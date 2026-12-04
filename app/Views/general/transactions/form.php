<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Nova transação', 'edit' => 'Editar transação', 'view' => 'Transação'][$method] ?? 'Transação';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, bool $obrigatorio = false, string $ajuda = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . ($obrigatorio ? '' : '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>')
        . '</div>';
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '"' . ($leitura ? ' disabled' : '') . '>' . $botoes . '</div>'
        . ($ajuda ? '<div class="ajuda">' . esc($ajuda) . '</div>' : '')
        . '</div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?> <small class="text-muted" id="titulo_codigo"></small></h1>
            </div>
            <div class="custom-control custom-switch">
                <input type="checkbox" class="custom-control-input" id="ativa" name="ativa" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativa">Transação ativa</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-transacao" novalidate onsubmit="return false" data-modelo-inicial="<?= esc($modelo_inicial ?? '', 'attr') ?>">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <?php if ($method == 'create'): ?>
                <!-- Como criar: copiando uma transação modelo ou em branco (padrões do SAX desktop) -->
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Como criar</h2></div>
                    <div class="card-body pb-1">
                        <div class="row">
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label for="filial_modelo" class="obrigatorio">Empresa</label>
                                    <select class="form-control" id="filial_modelo"><option value="">Carregando...</option></select>
                                </div>
                            </div>
                            <div class="col-12 col-md-8">
                                <div class="form-group">
                                    <label for="modo_criacao">Começar</label>
                                    <select class="form-control" id="modo_criacao" data-segmentos>
                                        <option value="modelo" data-rotulo="De um modelo">A partir de uma transação modelo</option>
                                        <option value="branco" data-rotulo="Em branco">Em branco</option>
                                    </select>
                                    <div class="ajuda">Em branco, a transação começa com os valores iniciais do SAX desktop (tipo Venda).</div>
                                </div>
                            </div>
                            <div class="col-12" id="bloco_modelo"><?= $busca('duplicar_de', 'Copiar as configurações de', 'Escolha a transação modelo', true, 'A nova transação herda todas as configurações do modelo, as relações de CFOP e os grupos de serviço (as liberações por colaborador não são copiadas); depois é só ajustar o que muda abaixo.') ?></div>
                        </div>
                    </div>
                </div>
            <?php else: ?>
                <div class="alert alert-warning d-none" id="aviso_uso" role="status"></div>
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?php if ($method != 'create'): ?>
                            <div class="col-12 col-md-4">
                                <div class="form-group">
                                    <label>Empresa</label>
                                    <div class="form-control-plaintext" id="filial_texto">—</div>
                                    <div class="ajuda">A empresa e o código não mudam depois do cadastro.</div>
                                </div>
                            </div>
                        <?php endif ?>
                        <div class="col-12 col-md-8">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio">Nome</label>
                                <input type="text" class="form-control" id="nome" name="nome" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Único na empresa.</div>
                            </div>
                        </div>
                        <div class="col-12">
                            <div class="form-group">
                                <label for="natureza" class="obrigatorio">Natureza da operação</label>
                                <input type="text" class="form-control" id="natureza" name="natureza" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Texto impresso na nota fiscal.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo</label>
                                <select class="form-control campo-regra" id="tipo" name="tipo" data-campo="tipo" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <?php foreach ($tipos as $valor => $nome): ?>
                                        <option value="<?= $valor ?>"><?= esc($nome) ?></option>
                                    <?php endforeach ?>
                                </select>
                                <div class="ajuda">O tipo define o que fica livre nas demais opções, como no SAX desktop.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="ent_sai" class="obrigatorio">Entrada/Saída</label>
                                <select class="form-control campo-regra" id="ent_sai" name="ent_sai" data-campo="ent_sai" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <option value="E">Entrada</option>
                                    <option value="S">Saída</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="cli_for" class="obrigatorio">Cliente/Fornecedor</label>
                                <select class="form-control campo-regra" id="cli_for" name="cli_for" data-campo="cli_for" <?= $bloqueio ?>>
                                    <option value="">Selecione</option>
                                    <option value="C">Cliente</option>
                                    <option value="F">Fornecedor</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Configurações por aba do SAX desktop (montadas pelo catálogo da API: GET /transacoes/campos) -->
            <p class="text-muted" id="secoes_status"><?= $method == 'create' ? 'Escolha a empresa e o modelo (ou "Em branco") para ver as configurações.' : 'Carregando as configurações...' ?></p>
            <div class="secoes-recolhiveis" id="secoes_transacao"></div>

            <!-- Listas da transação (gravadas junto com ela): CFOP relacional e grupos de serviço aceitos -->
            <div class="secoes-recolhiveis">
                <div class="card" id="card_cfop_relacional">
                    <div class="card-header"><a data-toggle="collapse" href="#secao_cfop_relacional" role="button" aria-expanded="false" aria-controls="secao_cfop_relacional">
                        <span>CFOP relacional (importação de XML) <small class="d-none d-md-inline">· CFOPs do documento recebido ligados a cada regra</small></span><i class="fas fa-angle-down"></i></a></div>
                    <div id="secao_cfop_relacional" class="collapse"><div class="card-body pb-1">
                        <p class="ajuda mt-0">Vale na importação do XML de NF-e ou CT-e recebido com esta transação: o Maestria ERP troca o CFOP do documento pela regra de CFOP ligada a ele aqui. Conta o final de 3 dígitos (5102 e 6102 caem na mesma regra), e cada CFOP do documento pode estar em uma regra só.</p>
                        <div class="alert alert-warning d-none" id="aviso_relacoes_cfop" role="status"></div>
                        <div id="lista_relacoes_cfop"><p class="text-muted mb-2">Carregando...</p></div>
                        <div id="relacoes_sem_regra" class="d-none"></div>
                    </div></div>
                </div>
                <div class="card" id="card_grupos_servico">
                    <div class="card-header"><a data-toggle="collapse" href="#secao_grupos_servico" role="button" aria-expanded="false" aria-controls="secao_grupos_servico">
                        <span>Grupos de serviço aceitos <small class="d-none d-md-inline">· serviços que a nota da transação aceita</small></span><i class="fas fa-angle-down"></i></a></div>
                    <div id="secao_grupos_servico" class="collapse"><div class="card-body pb-2">
                        <p class="ajuda mt-0">Com a lista vazia, a transação aceita serviços de todos os grupos. Só vale com "Aceita serviços" marcado.</p>
                        <div class="fa-etiquetas mb-2" id="lista_grupos_servico"></div>
                        <button type="button" class="btn btn-outline-primary" id="btn_grupo_servico"><i class="fas fa-plus mr-1"></i> Adicionar grupo</button>
                    </div></div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/transactions') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('035.02') ?> href="<?= base_url('general/transactions/create?modelo=' . urlencode($id)) ?>" class="btn btn-outline-primary"><i class="fas fa-copy mr-1"></i> Duplicar</a>
                    <a <?= bloqueio_permissao('035.03') ?> href="<?= base_url('general/transactions/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/transactions') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
