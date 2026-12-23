<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Cadastro de MDF-e (SAX desktop: VENDAS/form_cadastro/u_cadastroMDFE.pas, "MDF-e Manifesto de Documentos Fiscais").
 * Página única: os dados essenciais em cards e os complementares em seções recolhíveis. Os dados vêm da API
 * (/mdfe/cadastro/*, /mdfe/:id/edicao) e a gravação é POST/PUT /mdfe. Não transmite: a transmissão é
 * na tela do MDF-e ou na lista, depois de gravar.
 */
$editar = $method === 'edit';
$titulo = $editar ? 'Alterar MDF-e' : 'Novo MDF-e';
$campo = fn(string $id, string $rotulo, string $classes = 'col-12 col-md-6 col-xl-3', string $extra = '', bool $obrigatorio = false, string $tipo = 'text') =>
    '<div class="' . $classes . '"><div class="form-group"><label for="' . $id . '"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
    . '<input type="' . $tipo . '" id="' . $id . '" class="form-control" ' . $extra . '></div></div>';
$select = fn(string $id, string $rotulo, string $classes = 'col-12 col-md-6 col-xl-3', bool $obrigatorio = false, string $extra = '') =>
    '<div class="' . $classes . '"><div class="form-group"><label for="' . $id . '"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
    . '<select id="' . $id . '" class="custom-select" ' . $extra . '></select></div></div>';
$proprietario = fn(string $p) =>
    $campo("{$p}_prop_nome", 'Proprietário (nome ou razão social)', 'col-12 col-xl-4', 'maxlength="100"', true)
    . $campo("{$p}_prop_documento", 'CPF/CNPJ', 'col-12 col-md-6 col-xl-2', 'inputmode="numeric" maxlength="18"', true)
    . $campo("{$p}_prop_ie", 'Inscrição estadual', 'col-12 col-md-6 col-xl-2', 'maxlength="20" placeholder="ou ISENTO"', true)
    . $campo("{$p}_prop_rntrc", 'RNTRC', 'col-6 col-md-4 col-xl-1', 'inputmode="numeric" maxlength="8"', $p === 'reboque')
    . $select("{$p}_prop_uf", 'UF', 'col-6 col-md-4 col-xl-1', true, 'data-ufs')
    . $select("{$p}_prop_tipo", 'Tipo de proprietário', 'col-12 col-md-4 col-xl-2', true);
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1 id="titulo_mdfe"><?= $titulo ?><?= $editar ? ' <small class="text-muted">nº <span id="titulo_numero"></span></small>' : '' ?></h1>
                <small class="text-muted">Grava o manifesto. Depois, transmita para a SEFAZ na tela do MDF-e.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-mdf-e', 'o cadastro de MDF-e') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" <?= bloqueio_permissao('033.20', 'data-aviso-transmitir') ?>>
    <div class="container-fluid">
        <form id="form-mdfe" novalidate onsubmit="return false">
            <?php if ($editar): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <div class="alert alert-light border small" role="note">
                <i class="fas fa-info-circle text-info mr-1"></i>
                Depois de gravar, transmita, imprima o DAMDFE, encerre e cancele na tela do MDF-e. Só é possível alterar MDF-e não transmitido ou rejeitado.
            </div>

            <!-- Emissão -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Emissão</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('empresa', 'Empresa', 'col-12 col-md-6 col-xl-3', true) ?>
                        <?= $select('transacao', 'Transação', 'col-12 col-md-6 col-xl-3', true) ?>
                        <?= $select('serie', 'Série', 'col-6 col-md-4 col-xl-2', true) ?>
                        <div class="col-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="numero">Número</label>
                                <input type="text" id="numero" class="form-control" inputmode="numeric" maxlength="9" placeholder="Automático" disabled>
                                <small class="ajuda" id="ajuda_numero"></small>
                            </div>
                        </div>
                        <?= $campo('data_emissao', 'Data de emissão', 'col-12 col-md-4 col-xl-2', '', true, 'date') ?>
                        <div class="col-12 col-md-6 col-xl-4">
                            <div class="form-group">
                                <label for="vendedor_texto">Vendedor/comprador</label>
                                <div class="input-group">
                                    <input type="text" id="vendedor_texto" class="form-control" readonly placeholder="Nenhum"><input type="hidden" id="vendedor">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-light border" id="btn_vendedor" aria-label="Escolher o vendedor"><i class="fas fa-search"></i></button>
                                        <button type="button" class="btn btn-light border" id="btn_vendedor_limpar" aria-label="Limpar o vendedor"><i class="fas fa-times"></i></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Transporte -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Transporte</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('emitente', 'Tipo de emitente', 'col-12 col-xl-6', true) ?>
                        <?= $select('transportador', 'Tipo de transportador', 'col-12 col-md-6 col-xl-3', true) ?>
                        <?= $select('modal', 'Tipo de transporte', 'col-12 col-md-6 col-xl-3', true) ?>
                        <?= $select('unidade_carga', 'Unidade de carga', 'col-12 col-md-4 col-xl-3', true) ?>
                        <?= $campo('rntrc', 'RNTRC', 'col-6 col-md-4 col-xl-2', 'inputmode="numeric" maxlength="8"', true) ?>
                        <?= $campo('codigo_porto', 'Código de agendamento no porto', 'col-6 col-md-4 col-xl-3', 'maxlength="16"') ?>
                    </div>
                    <p class="ajuda mb-2" id="ajuda_emitente"></p>
                </div>
            </div>

            <!-- Percurso -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Percurso</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('carregamento_uf', 'UF de carregamento', 'col-4 col-md-2', true, 'data-ufs') ?>
                        <?= $select('carregamento_municipio', 'Cidade de carregamento', 'col-8 col-md-6 col-xl-4', true) ?>
                        <?= $campo('carregamento_cep', 'CEP de carregamento', 'col-12 col-md-4 col-xl-2', 'inputmode="numeric" maxlength="9"') ?>
                    </div>
                    <div class="row">
                        <?= $select('descarregamento_uf', 'UF de descarregamento', 'col-4 col-md-2', true, 'data-ufs') ?>
                        <?= $select('descarregamento_municipio', 'Cidade de descarregamento', 'col-8 col-md-6 col-xl-4', true) ?>
                        <?= $campo('descarregamento_cep', 'CEP de descarregamento', 'col-12 col-md-4 col-xl-2', 'inputmode="numeric" maxlength="9"') ?>
                        <div class="col-12 col-xl-4 d-flex align-items-center">
                            <div class="custom-control custom-switch mb-3">
                                <input type="checkbox" class="custom-control-input" id="carga_fracionada">
                                <label class="custom-control-label" for="carga_fracionada">Carga fracionada (várias cidades de descarregamento)</label>
                            </div>
                        </div>
                    </div>
                    <div class="form-group d-none" id="grupo_fracionada">
                        <label for="fracionada_municipio">Outras cidades de descarregamento <small class="text-muted">(todas da UF de descarregamento)</small></label>
                        <div class="input-group">
                            <select id="fracionada_municipio" class="custom-select"></select>
                            <div class="input-group-append"><button type="button" class="btn btn-outline-primary" id="btn_fracionada_adicionar"><i class="fas fa-plus mr-1"></i> Adicionar</button></div>
                        </div>
                        <div class="mt-2" id="lista_fracionada"></div>
                    </div>
                    <div class="form-group">
                        <label for="trajeto_uf">UFs do percurso <small class="text-muted">(por onde o veículo passa entre o carregamento e o descarregamento, na ordem)</small></label>
                        <div class="input-group" style="max-width: 22rem">
                            <select id="trajeto_uf" class="custom-select" data-ufs></select>
                            <div class="input-group-append"><button type="button" class="btn btn-outline-primary" id="btn_trajeto_adicionar"><i class="fas fa-plus mr-1"></i> Adicionar</button></div>
                        </div>
                        <div class="mt-2" id="lista_trajeto"></div>
                    </div>
                </div>
            </div>

            <!-- Documentos -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Documentos referenciados</h2>
                    <div class="d-flex flex-wrap ml-auto" style="gap:.5rem">
                        <button type="button" class="btn btn-outline-primary btn-sm" id="btn_doc_nfe"><i class="fas fa-file-invoice mr-1"></i> Adicionar NF-e</button>
                        <button type="button" class="btn btn-outline-primary btn-sm" id="btn_doc_cte"><i class="fas fa-truck mr-1"></i> Adicionar CT-e</button>
                    </div>
                </div>
                <div class="card-body pb-1">
                    <div class="form-group">
                        <label for="doc_chave">Chave de acesso de documento de terceiro</label>
                        <div class="input-group" style="max-width: 44rem">
                            <input type="text" id="doc_chave" class="form-control text-monospace" inputmode="numeric" maxlength="54" placeholder="44 dígitos da NF-e ou do CT-e">
                            <div class="input-group-append"><button type="button" class="btn btn-outline-primary" id="btn_doc_chave"><i class="fas fa-plus mr-1"></i> Adicionar</button></div>
                        </div>
                        <small class="ajuda" id="ajuda_documentos"></small>
                    </div>
                </div>
                <div class="card-body p-0" id="lista_documentos"></div>
            </div>

            <!-- Carga -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Carga</h2>
                    <button type="button" class="btn btn-outline-secondary btn-sm ml-auto" id="btn_recalcular"><i class="fas fa-calculator mr-1"></i> Recalcular pelos documentos</button>
                </div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $campo('carga_valor', 'Valor total da carga (R$)', 'col-12 col-md-4 col-xl-2', 'inputmode="decimal"', true) ?>
                        <?= $campo('carga_peso', 'Peso bruto total', 'col-8 col-md-4 col-xl-2', 'inputmode="decimal"', true) ?>
                        <?= $select('carga_unidade', 'Unidade', 'col-4 col-md-4 col-xl-1', true) ?>
                        <?= $select('carga_tipo', 'Tipo de carga', 'col-12 col-md-6 col-xl-3', true) ?>
                        <?= $campo('carga_produto', 'Produto predominante', 'col-12 col-md-6 col-xl-3', 'maxlength="50"', true) ?>
                        <?= $campo('carga_ncm', 'NCM do produto', 'col-12 col-md-4 col-xl-1', 'inputmode="numeric" maxlength="8"') ?>
                    </div>
                    <p class="ajuda mb-2" id="resumo_documentos"></p>
                </div>
            </div>

            <!-- Veículo -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Veículo</h2>
                    <button type="button" class="btn btn-outline-primary btn-sm ml-auto" id="btn_veiculo"><i class="fas fa-search mr-1"></i> Buscar no cadastro de veículos</button>
                </div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $campo('veiculo_placa', 'Placa', 'col-6 col-md-3 col-xl-2', 'maxlength="8" placeholder="ABC1D23" autocapitalize="characters"', true) ?>
                        <?= $select('veiculo_uf', 'UF da placa', 'col-6 col-md-3 col-xl-1', true, 'data-ufs') ?>
                        <?= $campo('veiculo_renavam', 'RENAVAM', 'col-12 col-md-6 col-xl-2', 'inputmode="numeric" maxlength="11"', true) ?>
                        <?= $campo('veiculo_tara', 'Tara (kg)', 'col-6 col-md-3 col-xl-1', 'inputmode="numeric"', true) ?>
                        <?= $campo('veiculo_peso', 'Capacidade (kg)', 'col-6 col-md-3 col-xl-2', 'inputmode="numeric"') ?>
                        <?= $select('veiculo_carroceria', 'Carroceria', 'col-12 col-md-3 col-xl-2', true) ?>
                        <?= $select('veiculo_rodado', 'Rodado', 'col-12 col-md-3 col-xl-2', true) ?>
                        <?= $campo('veiculo_lacre', 'Número do lacre', 'col-12 col-md-6 col-xl-3', 'maxlength="60"') ?>
                    </div>
                    <div class="custom-control custom-switch mb-3">
                        <input type="checkbox" class="custom-control-input" id="veiculo_proprio" checked>
                        <label class="custom-control-label" for="veiculo_proprio">Veículo pertence ao emitente</label>
                    </div>
                    <div class="row d-none" id="grupo_veiculo_prop"><?= $proprietario('veiculo') ?></div>
                    <div id="aviso_abertos" aria-live="polite"></div>
                </div>
            </div>

            <!-- Condutores -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0 obrigatorio">Condutores</h2>
                    <button type="button" class="btn btn-outline-primary btn-sm ml-auto" id="btn_condutor_buscar"><i class="fas fa-search mr-1"></i> Buscar colaborador</button>
                </div>
                <div class="card-body pb-1">
                    <div class="row align-items-end">
                        <?= $campo('condutor_nome', 'Nome do condutor', 'col-12 col-md-6 col-xl-5', 'maxlength="100"') ?>
                        <?= $campo('condutor_cpf', 'CPF', 'col-8 col-md-4 col-xl-2', 'inputmode="numeric" maxlength="14"') ?>
                        <div class="col-4 col-md-2"><div class="form-group"><button type="button" class="btn btn-outline-primary btn-block" id="btn_condutor_adicionar"><i class="fas fa-plus mr-1"></i> Adicionar</button></div></div>
                    </div>
                </div>
                <div class="card-body p-0" id="lista_condutores"></div>
            </div>

            <!-- Dicas do que a SEFAZ costuma exigir neste MDF-e (form/dicas.js); quem confere é a API -->
            <div class="alert alert-info d-none" id="dicas_sefaz" role="status"></div>

            <!-- Seções complementares -->
            <div class="secoes-recolhiveis" id="secoes_mdfe">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_reboque" role="button" aria-expanded="false" aria-controls="secao_reboque">
                            <span>Reboque <small class="d-none d-md-inline">· placa, RENAVAM, tara, capacidade e proprietário</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_reboque" class="collapse">
                        <div class="card-body pb-1">
                            <div class="d-flex flex-wrap align-items-center justify-content-between mb-2" style="gap:.5rem">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="tem_reboque">
                                    <label class="custom-control-label" for="tem_reboque">Veículo possui reboque</label>
                                </div>
                                <button type="button" class="btn btn-outline-primary btn-sm" id="btn_reboque" disabled><i class="fas fa-search mr-1"></i> Buscar no cadastro de veículos</button>
                            </div>
                            <div id="grupo_reboque" class="d-none">
                                <div class="row">
                                    <?= $campo('reboque_placa', 'Placa', 'col-6 col-md-3 col-xl-2', 'maxlength="8" placeholder="ABC1D23" autocapitalize="characters"', true) ?>
                                    <?= $select('reboque_uf', 'UF', 'col-6 col-md-3 col-xl-1', true, 'data-ufs') ?>
                                    <?= $campo('reboque_renavam', 'RENAVAM', 'col-12 col-md-6 col-xl-2', 'inputmode="numeric" maxlength="11"', true) ?>
                                    <?= $campo('reboque_tara', 'Tara (kg)', 'col-6 col-md-3 col-xl-2', 'inputmode="numeric"', true) ?>
                                    <?= $campo('reboque_capacidade', 'Capacidade (kg)', 'col-6 col-md-3 col-xl-2', 'inputmode="numeric"', true) ?>
                                    <?= $select('reboque_carroceria', 'Carroceria', 'col-12 col-md-6 col-xl-3', true) ?>
                                </div>
                                <div class="custom-control custom-switch mb-3">
                                    <input type="checkbox" class="custom-control-input" id="reboque_proprio" checked>
                                    <label class="custom-control-label" for="reboque_proprio">Reboque pertence ao emitente</label>
                                </div>
                                <div class="row d-none" id="grupo_reboque_prop"><?= $proprietario('reboque') ?></div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_seguros" role="button" aria-expanded="false" aria-controls="secao_seguros">
                            <span>Seguros da carga <small class="d-none d-md-inline">· responsável, seguradora, apólice e averbação</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_seguros" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row align-items-end">
                                <?= $select('seguro_responsavel', 'Responsável pelo seguro', 'col-12 col-md-4 col-xl-3') ?>
                                <div class="col-12 col-md-8 col-xl-4">
                                    <div class="form-group">
                                        <label for="seguro_texto">Seguradora</label>
                                        <div class="input-group">
                                            <input type="text" id="seguro_texto" class="form-control" readonly placeholder="Escolha pela lupa"><input type="hidden" id="seguro_seguradora">
                                            <div class="input-group-append"><button type="button" class="btn btn-light border" id="btn_seguradora" aria-label="Escolher a seguradora"><i class="fas fa-search"></i></button></div>
                                        </div>
                                    </div>
                                </div>
                                <?= $campo('seguro_apolice', 'Apólice', 'col-6 col-md-4 col-xl-2', 'maxlength="50"') ?>
                                <?= $campo('seguro_averbacao', 'Averbação', 'col-6 col-md-4 col-xl-2', 'maxlength="50"') ?>
                                <div class="col-12 col-md-4 col-xl-1"><div class="form-group"><button type="button" class="btn btn-outline-primary btn-block" id="btn_seguro_adicionar" aria-label="Adicionar o seguro"><i class="fas fa-plus"></i></button></div></div>
                            </div>
                        </div>
                        <div class="card-body p-0" id="lista_seguros"></div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_ciot" role="button" aria-expanded="false" aria-controls="secao_ciot">
                            <span>CIOT <small class="d-none d-md-inline">· código identificador da operação de transporte</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_ciot" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row align-items-end">
                                <?= $campo('ciot_numero', 'Número do CIOT', 'col-12 col-md-3', 'inputmode="numeric" maxlength="12"') ?>
                                <?= $campo('ciot_responsavel', 'Responsável', 'col-12 col-md-4', 'maxlength="100"') ?>
                                <?= $campo('ciot_documento', 'CPF/CNPJ do responsável', 'col-8 col-md-3', 'inputmode="numeric" maxlength="18"') ?>
                                <div class="col-4 col-md-2"><div class="form-group"><button type="button" class="btn btn-outline-primary btn-block" id="btn_ciot_adicionar"><i class="fas fa-plus mr-1"></i> Adicionar</button></div></div>
                            </div>
                        </div>
                        <div class="card-body p-0" id="lista_ciots"></div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_pedagio" role="button" aria-expanded="false" aria-controls="secao_pedagio">
                            <span>Vale-pedágio <small class="d-none d-md-inline">· fornecedor, responsável pelo pagamento, comprovante e eixos</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_pedagio" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <?= $campo('pedagio_fornecedor', 'CNPJ do fornecedor do vale-pedágio', 'col-12 col-md-6 col-xl-3', 'inputmode="numeric" maxlength="18"') ?>
                                <?= $campo('pedagio_responsavel', 'CPF/CNPJ do responsável pelo pagamento', 'col-12 col-md-6 col-xl-3', 'inputmode="numeric" maxlength="18"') ?>
                                <?= $campo('pedagio_comprovante', 'Número do comprovante', 'col-6 col-md-4 col-xl-2', 'inputmode="numeric" maxlength="10"') ?>
                                <?= $campo('pedagio_valor', 'Valor (R$)', 'col-6 col-md-4 col-xl-2', 'inputmode="decimal"') ?>
                                <?= $select('veiculo_eixos', 'Categoria (eixos)', 'col-12 col-md-4 col-xl-2') ?>
                            </div>
                            <p class="ajuda mb-2">O vale-pedágio só vai para a SEFAZ com o CNPJ do fornecedor; a categoria de eixos vai junto com ele.</p>
                        </div>
                    </div>
                </div>

                <!-- Só aparece quando a API informa que o pagamento está disponível (form/pagamento.js) -->
                <div class="card d-none" id="cartao_pagamento">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_pagamento" role="button" aria-expanded="false" aria-controls="secao_pagamento">
                            <span>Pagamento do frete <small class="d-none d-md-inline">· responsável, valor, parcelas e onde o frete é recebido</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_pagamento" class="collapse">
                        <div class="card-body pb-1">
                            <p class="ajuda mb-3">Sem pagamento aqui, vale o das parcelas do CT-e. Com algum informado, só ele vai para a SEFAZ.</p>
                            <div id="lista_pagamentos"></div>
                            <button type="button" class="btn btn-outline-primary mb-3" id="btn_pagamento_adicionar"><i class="fas fa-plus mr-1"></i> Adicionar pagamento</button>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_contratante" role="button" aria-expanded="false" aria-controls="secao_contratante">
                            <span>Contratante <small class="d-none d-md-inline">· cliente que contratou o transporte</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_contratante" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row align-items-end">
                                <?= $campo('contratante_nome', 'Nome', 'col-12 col-md-6', 'maxlength="100"') ?>
                                <?= $campo('contratante_documento', 'CPF/CNPJ', 'col-8 col-md-4', 'inputmode="numeric" maxlength="18"') ?>
                                <div class="col-4 col-md-2"><div class="form-group"><button type="button" class="btn btn-outline-primary btn-block" id="btn_contratante"><i class="fas fa-search mr-1"></i> Cliente</button></div></div>
                            </div>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_observacoes" role="button" aria-expanded="false" aria-controls="secao_observacoes">
                            <span>Observações e dados adicionais <small class="d-none d-md-inline">· informações complementares do MDF-e</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_observacoes" class="collapse">
                        <div class="card-body pb-1">
                            <div class="form-group">
                                <label for="observacoes">Observações</label>
                                <textarea id="observacoes" class="form-control" rows="2" maxlength="300"></textarea>
                            </div>
                            <label>Dados adicionais <small class="text-muted">(vão para as informações complementares do MDF-e)</small></label>
                            <?php for ($i = 1; $i <= 5; $i++): ?>
                                <div class="form-group mb-2"><input type="text" id="dados_<?= $i ?>" class="form-control" maxlength="300" aria-label="Dados adicionais <?= $i ?>"></div>
                            <?php endfor ?>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($editar): ?>
                <div class="secoes-recolhiveis mt-3">
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <a href="<?= base_url($editar ? 'sales/mdfe/view/' . $id : 'sales/mdfe') ?>" class="btn btn-outline-secondary" id="btn_cancelar">Cancelar</a>
                <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
