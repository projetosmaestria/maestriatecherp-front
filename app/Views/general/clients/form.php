<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo cliente', 'edit' => 'Editar cliente', 'view' => 'Cliente'][$method] ?? 'Cliente';

/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '', string $permissao = '') use ($leitura) {
    $botoes = $leitura ? '' : '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>'
        . '</div>';
    return '<div class="form-group"' . ($permissao ? ' data-permissao="' . $permissao . '"' : '') . '>'
        . '<label for="' . $campo . '_texto">' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '" name="' . $campo . '" value="0">'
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
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Cliente ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela"
    data-pode-vendedor="<?= has_permission('001.14') ? 1 : 0 ?>"
    data-pode-documento="<?= has_permission('001.15') ? 1 : 0 ?>"
    data-pode-rede="<?= has_permission('001.35') ? 1 : 0 ?>"
    data-pode-contatos="<?= has_permission('001.06') ? 1 : 0 ?>"
    <?= bloqueio_permissao('001.14', 'data-aviso-vendedor') ?>
    <?= bloqueio_permissao('001.15', 'data-aviso-documento') ?>
    <?= bloqueio_permissao('001.35', 'data-aviso-rede') ?>
    <?= bloqueio_permissao('001.06', 'data-aviso-contatos') ?>>
    <div class="container-fluid">
        <form id="form-cliente" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <!-- Identificação -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-3">
                            <div class="form-group">
                                <label class="obrigatorio">Tipo de pessoa</label>
                                <div>
                                    <div class="custom-control custom-radio custom-control-inline">
                                        <input type="radio" id="tipo_j" name="tipo" value="J" class="custom-control-input" checked <?= $bloqueio ?>>
                                        <label class="custom-control-label" for="tipo_j">Jurídica</label>
                                    </div>
                                    <div class="custom-control custom-radio custom-control-inline">
                                        <input type="radio" id="tipo_f" name="tipo" value="F" class="custom-control-input" <?= $bloqueio ?>>
                                        <label class="custom-control-label" for="tipo_f">Física</label>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="doc" class="obrigatorio"><span class="rotulo-pj">CNPJ</span><span class="rotulo-pf d-none">CPF</span></label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="doc" name="doc" inputmode="numeric" autocomplete="off" maxlength="18" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append rotulo-pj">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_receita" title="Consultar CNPJ na Receita"><i class="fas fa-search mr-1"></i> Receita</button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="campo-alerta" id="doc_alerta"></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-5">
                            <div class="form-group">
                                <label for="rg"><span class="rotulo-pj">Inscrição estadual</span><span class="rotulo-pf d-none">RG</span></label>
                                <input type="text" class="form-control text-uppercase" id="rg" name="rg" maxlength="20" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda rotulo-pj">Deixe "ISENTO" quando o cliente não tiver inscrição.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-7">
                            <div class="form-group">
                                <label for="nome" class="obrigatorio"><span class="rotulo-pj">Razão social</span><span class="rotulo-pf d-none">Nome</span></label>
                                <input type="text" class="form-control text-uppercase" id="nome" name="nome" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-5">
                            <div class="form-group">
                                <label for="apelido"><span class="rotulo-pj">Nome fantasia</span><span class="rotulo-pf d-none">Apelido</span></label>
                                <input type="text" class="form-control text-uppercase" id="apelido" name="apelido" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Contato -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Contato</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="telefone">Telefone comercial</label>
                                <input type="tel" class="form-control campo-telefone" id="telefone" name="telefone" maxlength="15" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="celular">Celular</label>
                                <input type="tel" class="form-control campo-telefone" id="celular" name="celular" maxlength="15" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-4">
                            <div class="form-group">
                                <label for="telefone_res">Telefone residencial</label>
                                <input type="tel" class="form-control campo-telefone" id="telefone_res" name="telefone_res" maxlength="15" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="email">E-mail</label>
                                <input type="email" class="form-control text-lowercase" id="email" name="email" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="email_fiscal">E-mail fiscal (NF-e)</label>
                                <input type="text" class="form-control text-lowercase" id="email_fiscal" name="email_fiscal" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">Recebe o XML e o DANFE. Separe vários e-mails com ponto e vírgula.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4">
                            <div class="form-group">
                                <label for="site">Site</label>
                                <input type="text" class="form-control text-lowercase" id="site" name="site" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Endereço -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Endereço</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-3">
                            <div class="form-group">
                                <label for="cep">CEP</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="cep" name="cep" inputmode="numeric" maxlength="9" autocomplete="off" <?= $bloqueio ?>>
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_cep" title="Buscar endereço pelo CEP"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-md-7">
                            <div class="form-group">
                                <label for="endereco">Endereço</label>
                                <input type="text" class="form-control text-uppercase" id="endereco" name="endereco" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-4 col-md-2">
                            <div class="form-group">
                                <label for="numero">Número</label>
                                <input type="text" class="form-control text-uppercase" id="numero" name="numero" maxlength="10" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-8 col-md-5">
                            <div class="form-group">
                                <label for="complemento">Complemento</label>
                                <input type="text" class="form-control text-uppercase" id="complemento" name="complemento" maxlength="100" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-12 col-md-7">
                            <div class="form-group">
                                <label for="bairro">Bairro</label>
                                <input type="text" class="form-control text-uppercase" id="bairro" name="bairro" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-8 col-md-5">
                            <div class="form-group">
                                <label for="cidade">Cidade</label>
                                <input type="text" class="form-control text-uppercase" id="cidade" name="cidade" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-4 col-md-2">
                            <div class="form-group">
                                <label for="estado">UF</label>
                                <select class="form-control" id="estado" name="estado" <?= $bloqueio ?>>
                                    <option value=""></option>
                                    <?php foreach ($estados as $sigla => $nome): ?>
                                        <option value="<?= esc($sigla) ?>"><?= esc($sigla) ?></option>
                                    <?php endforeach ?>
                                    <option value="EX">EX</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-2">
                            <div class="form-group">
                                <label for="codigo_ibge">Código IBGE</label>
                                <input type="text" class="form-control" id="codigo_ibge" name="codigo_ibge" inputmode="numeric" maxlength="7" autocomplete="off" <?= $bloqueio ?>>
                            </div>
                        </div>
                        <div class="col-6 col-md-3">
                            <div class="form-group">
                                <label for="pais">País (código)</label>
                                <input type="text" class="form-control" id="pais" name="pais" maxlength="50" autocomplete="off" <?= $bloqueio ?>>
                                <div class="ajuda">1058 = Brasil.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Comercial -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Comercial</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6"><?= $busca('vendedor_id', 'Vendedor', 'Sem vendedor', 'Alterar o vendedor exige a permissão Alterar vendedor (001.14).') ?></div>
                        <div class="col-12 col-md-6"><?= $busca('rede_grupo_id', 'Rede/grupo', 'Sem rede/grupo', 'Alterar a rede/grupo exige a permissão 001.35.') ?></div>
                        <div class="col-12">
                            <div class="form-group">
                                <label>Sub-regiões</label>
                                <div id="lista_subregioes" class="d-flex flex-wrap align-items-center" style="gap:.4rem">
                                    <span class="text-muted" id="subregioes_vazio">Nenhuma sub-região.</span>
                                </div>
                                <?php if (!$leitura): ?>
                                    <button type="button" class="btn btn-sm btn-outline-secondary mt-2" id="btn_add_subregiao"><i class="fas fa-plus mr-1"></i> Adicionar sub-região</button>
                                <?php endif ?>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Contatos -->
            <div class="card">
                <div class="card-header d-flex align-items-center">
                    <h2 class="card-title">Contatos</h2>
                    <?php if (!$leitura): ?>
                        <button type="button" class="btn btn-sm btn-outline-primary ml-auto" id="btn_add_contato"><i class="fas fa-plus mr-1"></i> Adicionar contato</button>
                    <?php endif ?>
                </div>
                <div class="card-body pb-1">
                    <p class="text-muted mb-2" id="contatos_vazio">Nenhum contato cadastrado.</p>
                    <div id="lista_contatos"></div>
                    <?php if (!$leitura): ?>
                        <p class="ajuda">Incluir, alterar ou remover contatos exige a permissão Contatos (001.06).</p>
                    <?php endif ?>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis">
                    <!-- Todas as informações (somente leitura) -->
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_informacoes" role="button" aria-expanded="false" aria-controls="secao_informacoes">
                                <span>Todas as informações <small class="d-none d-md-inline">· crédito, fiscal, cobrança, entrega e demais (somente consulta)</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_informacoes" class="collapse">
                            <div class="card-body">
                                <div class="campo-busca-icone mb-3" style="max-width:420px">
                                    <i class="fas fa-search" aria-hidden="true"></i>
                                    <input type="search" id="busca_informacao" class="form-control" autocomplete="off" placeholder="Buscar informação">
                                </div>
                                <p class="text-muted mb-0" id="informacoes_status">Carregando...</p>
                                <div id="lista_informacoes"></div>
                            </div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('general/clients') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <button type="button" id="btn_empresa" class="btn btn-outline-secondary d-none" <?= bloqueio_permissao('001.03') ?>><i class="fas fa-building mr-1"></i> Transformar em empresa</button>
                    <a <?= bloqueio_permissao('001.03') ?> href="<?= base_url('general/clients/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/clients') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
