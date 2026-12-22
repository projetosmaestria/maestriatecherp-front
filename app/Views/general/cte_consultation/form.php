<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Cadastro de CT-e rodoviário: normal, complemento e substituição, com serviço normal, subcontratação ou redespacho (SAX desktop: VENDAS/form_cadastro/u_cadastroCTE.pas). Incluir, alterar e visualizar.
 * Página única: os dados essenciais em cards e os complementares em seções recolhíveis. Os dados vêm da API
 * (/consulta_cte/cadastro/*, /consulta_cte/:id/edicao) e a gravação é POST/PUT /consulta_cte. Não transmite: a transmissão é na Consulta CT-e.
 */
$ver = $method === 'view';
$titulo = ['create' => 'Novo CT-e', 'edit' => 'Alterar CT-e', 'view' => 'CT-e'][$method];
$campo = fn(string $id, string $rotulo, string $classes, string $extra = '', bool $obrigatorio = false, string $tipo = 'text') =>
    '<div class="' . $classes . '"><div class="form-group"><label for="' . $id . '"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
    . '<input type="' . $tipo . '" id="' . $id . '" class="form-control" ' . $extra . '></div></div>';
$select = fn(string $id, string $rotulo, string $classes, bool $obrigatorio = false, string $extra = '') =>
    '<div class="' . $classes . '"><div class="form-group"><label for="' . $id . '"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
    . '<select id="' . $id . '" class="custom-select" ' . $extra . '></select></div></div>';
// Campo de busca: texto só leitura com a lupa e o limpar; o JS guarda o registro escolhido
$busca = fn(string $id, string $rotulo, string $classes, bool $obrigatorio = false, string $vazio = 'Escolha pela lupa') =>
    '<div class="' . $classes . '" id="grupo_' . $id . '"><div class="form-group"><label for="' . $id . '_texto"' . ($obrigatorio ? ' class="obrigatorio"' : '') . '>' . $rotulo . '</label>'
    . '<div class="input-group"><input type="text" id="' . $id . '_texto" class="form-control" readonly placeholder="' . $vazio . '">'
    . ($ver ? '' : '<div class="input-group-append"><button type="button" class="btn btn-light border" id="btn_' . $id . '" aria-label="Escolher: ' . $rotulo . '"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-light border" id="btn_' . $id . '_limpar" aria-label="Limpar: ' . $rotulo . '"><i class="fas fa-times"></i></button></div>')
    . '</div><small class="ajuda" id="ajuda_' . $id . '"></small></div></div>';
$secao = fn(string $id, string $nome, string $resumo) =>
    '<div class="card-header"><a data-toggle="collapse" href="#' . $id . '" role="button" aria-expanded="false" aria-controls="' . $id . '"><span>' . $nome
    . ' <small class="d-none d-md-inline">· ' . $resumo . '</small></span><i class="fas fa-angle-down"></i></a></div>';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= $method === 'create' ? '' : ' <small class="text-muted">nº <span id="titulo_numero"></span></small>' ?></h1>
                <small class="text-muted">Transporte rodoviário. Depois de gravar, transmita pela Consulta CT-e.</small>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-cadastro-de-ct-e', 'o cadastro de CT-e') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-cte" novalidate onsubmit="return false">
            <?php if ($method !== 'create'): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <div class="alert alert-light border small d-none" role="note" id="aviso_cte"></div>

            <fieldset id="campos_cte" <?= $ver ? 'disabled' : '' ?>>
            <!-- Emissão -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Emissão</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('tipo', 'Tipo do CT-e', 'col-12 col-md-6 col-xl-4', true) ?>
                        <?= $select('servico', 'Tipo de serviço', 'col-12 col-md-6 col-xl-4', true) ?>
                        <div class="col-12 col-xl-4 d-flex align-items-center"><p class="ajuda mb-3" id="ajuda_tipo" aria-live="polite"></p></div>
                    </div>
                    <div class="row">
                        <?= $select('empresa', 'Empresa (transportadora)', 'col-12 col-md-6 col-xl-4', true) ?>
                        <?= $select('transacao', 'Transação', 'col-12 col-md-6 col-xl-4', true) ?>
                        <?= $select('serie', 'Série', 'col-6 col-md-3 col-xl-2', true) ?>
                        <div class="col-6 col-md-3 col-xl-2">
                            <div class="form-group">
                                <label for="numero">Número</label>
                                <input type="text" id="numero" class="form-control" inputmode="numeric" maxlength="9" placeholder="Automático" disabled>
                                <small class="ajuda" id="ajuda_numero"></small>
                            </div>
                        </div>
                        <?= $campo('data_emissao', 'Emissão', 'col-6 col-md-3 col-xl-2', '', true, 'date') ?>
                        <?= $campo('data_saida', 'Saída', 'col-6 col-md-3 col-xl-2', '', true, 'date') ?>
                        <?= $campo('data_previsao', 'Previsão de entrega', 'col-12 col-md-4 col-xl-2', '', false, 'date') ?>
                        <?= $busca('vendedor', 'Vendedor', 'col-12 col-md-8 col-xl-4', true) ?>
                        <?= $campo('rntrc', 'RNTRC', 'col-12 col-md-4 col-xl-2 so-transporte', 'inputmode="numeric" maxlength="8"', true) ?>
                    </div>
                </div>
            </div>

            <!-- CT-e complementado ou substituído -->
            <div class="card d-none" id="card_referencia">
                <div class="card-header"><h2 class="card-title" id="titulo_referencia">CT-e de origem</h2></div>
                <div class="card-body pb-1">
                    <div id="avisos_referencia" aria-live="polite"></div>
                    <div class="row">
                        <?= $busca('referencia', 'CT-e', 'col-12 col-xl-6', true) ?>
                        <div class="col-12 col-xl-6 d-none" id="grupo_observacao_substituicao">
                            <div class="form-group">
                                <label for="observacao_substituicao" class="obrigatorio">Observação da substituição</label>
                                <textarea id="observacao_substituicao" class="form-control" rows="4" maxlength="500"></textarea>
                                <small class="ajuda">Sai no CT-e. Complete o fim do texto com o motivo do erro.</small>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Documentos -->
            <div class="card" id="card_documentos">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Documentos transportados</h2>
                    <?php if (!$ver): ?>
                        <div class="ml-auto" id="acoes_documentos"><div class="d-flex flex-wrap" style="gap:.5rem">
                            <button type="button" class="btn btn-outline-primary btn-sm d-none" id="btn_doc_cte"><i class="fas fa-truck mr-1"></i> XML do CT-e anterior</button>
                            <button type="button" class="btn btn-outline-primary btn-sm" id="btn_doc_nota"><i class="fas fa-file-invoice mr-1"></i> Nota do Maestria ERP</button>
                            <button type="button" class="btn btn-outline-primary btn-sm" id="btn_doc_xml"><i class="fas fa-file-code mr-1"></i> XML da NF-e</button>
                            <button type="button" class="btn btn-outline-secondary btn-sm" id="btn_doc_outro" data-toggle="collapse" data-target="#grupo_doc_outro" aria-expanded="false" aria-controls="grupo_doc_outro"><i class="fas fa-keyboard mr-1"></i> Digitar</button>
                            <input type="file" id="arquivo_xml" accept=".xml,text/xml,application/xml" multiple class="d-none" aria-label="Arquivos XML da NF-e ou do CT-e anterior">
                        </div></div>
                    <?php endif ?>
                </div>
                <?php if (!$ver): ?>
                    <div class="card-body pb-0">
                        <p class="ajuda mb-2" id="ajuda_documentos"></p>
                        <div class="collapse" id="grupo_doc_outro">
                            <div class="row align-items-end">
                                <?= $select('doc_tipo', 'Documento', 'col-12 col-md-4 col-xl-2') ?>
                                <?= $campo('doc_chave', 'Chave de acesso', 'col-12 col-md-8 col-xl-4 doc-chave', 'inputmode="numeric" maxlength="54" placeholder="44 dígitos"') ?>
                                <?= $campo('doc_numero', 'Número', 'col-6 col-md-4 col-xl-2 doc-outro', 'maxlength="10"') ?>
                                <?= $campo('doc_emissor', 'Transportadora que emitiu', 'col-12 col-md-6 col-xl-4 doc-cte', 'maxlength="60" placeholder="Pelo cadastro, se vazio"') ?>
                                <?= $campo('doc_data', 'Emissão', 'col-6 col-md-4 col-xl-2', '', false, 'date') ?>
                                <?= $campo('doc_total', 'Valor (R$)', 'col-6 col-md-4 col-xl-2', 'inputmode="decimal"') ?>
                                <div class="col-6 col-md-4 col-xl-2"><div class="form-group"><button type="button" class="btn btn-outline-primary btn-block" id="btn_doc_adicionar"><i class="fas fa-plus mr-1"></i> Adicionar</button></div></div>
                            </div>
                        </div>
                    </div>
                <?php endif ?>
                <div class="card-body p-0" id="lista_documentos"></div>
            </div>

            <!-- Partes -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Partes e tomador do serviço</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $busca('remetente', 'Remetente', 'col-12 col-xl-6', true) ?>
                        <?= $busca('destinatario', 'Destinatário', 'col-12 col-xl-6', true) ?>
                        <?= $select('tomador_papel', 'Quem paga o frete (tomador)', 'col-12 col-md-6 col-xl-3', true) ?>
                        <?= $busca('tomador', 'Cliente tomador', 'col-12 col-md-6 col-xl-3 d-none', true) ?>
                        <?= $select('tomador_contribuinte', 'ICMS do tomador', 'col-12 col-md-6 col-xl-3', true) ?>
                        <?= $select('frete', 'Modalidade do frete', 'col-12 col-md-6 col-xl-3') ?>
                    </div>
                    <p class="ajuda mb-2" id="ajuda_tomador_papel"></p>
                </div>
            </div>

            <!-- Percurso -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Percurso e CFOP</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $select('inicio_uf', 'UF de início', 'col-4 col-md-2 col-xl-1', true, 'data-ufs') ?>
                        <?= $select('inicio_municipio', 'Cidade de início da prestação', 'col-8 col-md-4 col-xl-3', true) ?>
                        <?= $select('fim_uf', 'UF de término', 'col-4 col-md-2 col-xl-1', true, 'data-ufs') ?>
                        <?= $select('fim_municipio', 'Cidade de término da prestação', 'col-8 col-md-4 col-xl-3', true) ?>
                        <div class="col-12 col-xl-4">
                            <div class="form-group">
                                <label for="cfop" class="obrigatorio">CFOP</label>
                                <select id="cfop" class="custom-select"></select>
                                <small class="ajuda" id="ajuda_cfop"></small>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Serviços -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0 obrigatorio">Valor do frete</h2>
                    <?php if (!$ver): ?>
                        <div class="d-flex flex-wrap ml-auto" style="gap:.5rem">
                            <button type="button" class="btn btn-outline-primary btn-sm" id="btn_servico_buscar"><i class="fas fa-search mr-1"></i> Serviço do cadastro</button>
                            <button type="button" class="btn btn-outline-primary btn-sm" id="btn_servico_adicionar"><i class="fas fa-plus mr-1"></i> Digitar</button>
                        </div>
                    <?php endif ?>
                </div>
                <div class="card-body">
                    <div id="lista_servicos"></div>
                    <div class="text-right mt-2">Total do frete: <b id="total_frete" class="grid-numero">R$ 0,00</b></div>
                </div>
            </div>

            <!-- Carga -->
            <div class="card" id="card_carga">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Carga</h2>
                    <?php if (!$ver): ?>
                        <button type="button" class="btn btn-outline-primary btn-sm ml-auto" id="btn_carga_adicionar"><i class="fas fa-plus mr-1"></i> Quantidade</button>
                    <?php endif ?>
                </div>
                <div class="card-body pb-1">
                    <div class="row">
                        <?= $campo('carga_valor', 'Valor da carga (R$)', 'col-12 col-md-4 col-xl-2', 'inputmode="decimal"', true) ?>
                        <?= $campo('carga_produto', 'Produto predominante', 'col-12 col-md-8 col-xl-6', 'maxlength="60"', true) ?>
                        <?= $campo('carga_outras', 'Outras características', 'col-12 col-xl-4', 'maxlength="20" placeholder="Ex.: frágil, refrigerada"') ?>
                    </div>
                    <div id="lista_carga" class="mb-3"></div>
                    <datalist id="medidas_carga"></datalist>
                </div>
            </div>

            <!-- Impostos -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                    <h2 class="card-title mb-0">Impostos</h2>
                    <div class="custom-control custom-switch ml-auto">
                        <input type="checkbox" class="custom-control-input" id="imp_calcular" checked>
                        <label class="custom-control-label" for="imp_calcular">Usar as regras de imposto do CT-e</label>
                    </div>
                </div>
                <div class="card-body pb-1">
                    <div id="avisos_impostos" aria-live="polite"></div>
                    <h3 class="h6 mb-2">ICMS <small class="text-muted" id="regra_icms"></small></h3>
                    <div class="row">
                        <?= $select('icms_cst', 'Situação tributária (CST)', 'col-12 col-md-6 col-xl-3', true) ?>
                        <?= $campo('icms_base', 'Base (R$)', 'col-6 col-md-3 col-xl-2', 'inputmode="decimal"') ?>
                        <?= $campo('icms_reducao', 'Redução da base (%)', 'col-6 col-md-3 col-xl-2', 'inputmode="decimal"') ?>
                        <?= $campo('icms_aliquota', 'Alíquota (%)', 'col-6 col-md-4 col-xl-1', 'inputmode="decimal"') ?>
                        <?= $campo('icms_valor', 'Valor (R$)', 'col-6 col-md-4 col-xl-2', 'readonly tabindex="-1"') ?>
                        <?= $campo('icms_beneficio', 'Código do benefício', 'col-12 col-md-4 col-xl-2', 'maxlength="10"') ?>
                    </div>
                    <h3 class="h6 mb-2">PIS e COFINS <small class="text-muted" id="regra_pis_cofins"></small></h3>
                    <div class="row">
                        <?= $campo('pc_base', 'Base (R$)', 'col-12 col-md-4 col-xl-3', 'inputmode="decimal"') ?>
                        <?= $campo('pc_aliq_pis', 'PIS (%)', 'col-6 col-md-2 col-xl-2', 'inputmode="decimal"') ?>
                        <?= $campo('pc_valor_pis', 'Valor do PIS', 'col-6 col-md-2 col-xl-2', 'readonly tabindex="-1"') ?>
                        <?= $campo('pc_aliq_cofins', 'COFINS (%)', 'col-6 col-md-2 col-xl-2', 'inputmode="decimal"') ?>
                        <?= $campo('pc_valor_cofins', 'Valor da COFINS', 'col-6 col-md-2 col-xl-3', 'readonly tabindex="-1"') ?>
                    </div>
                    <h3 class="h6 mb-2">IBS e CBS <small class="text-muted" id="regra_ibscbs"></small></h3>
                    <p class="mb-3" id="resumo_ibscbs"></p>
                </div>
            </div>

            <!-- Recebimento -->
            <div class="card" id="card_parcelas">
                <div class="card-header"><h2 class="card-title">Recebimento do frete</h2></div>
                <div class="card-body pb-1">
                    <p class="ajuda" id="sem_financeiro">A transação escolhida não gera financeiro: o CT-e é gravado sem parcelas.</p>
                    <div id="grupo_parcelas">
                        <?php if (!$ver): ?>
                            <div class="row align-items-end">
                                <?= $select('forma', 'Forma de pagamento', 'col-12 col-md-6 col-xl-3') ?>
                                <?= $campo('forma_quantidade', 'Parcelas', 'col-4 col-md-2 col-xl-1', 'inputmode="numeric" maxlength="2" value="1"') ?>
                                <?= $campo('forma_dias', 'Dias até a 1ª', 'col-4 col-md-2 col-xl-2', 'inputmode="numeric" maxlength="3" value="30"') ?>
                                <?= $campo('forma_intervalo', 'Intervalo', 'col-4 col-md-2 col-xl-1', 'inputmode="numeric" maxlength="3" value="30"') ?>
                                <?= $select('forma_tipo', 'Tipo de recebimento', 'col-12 col-md-6 col-xl-3') ?>
                                <div class="col-12 col-md-6 col-xl-2"><div class="form-group"><button type="button" class="btn btn-outline-primary btn-block" id="btn_parcelas"><i class="fas fa-calculator mr-1"></i> Gerar parcelas</button></div></div>
                            </div>
                        <?php endif ?>
                        <div id="lista_parcelas"></div>
                        <p class="ajuda mt-2 mb-3" id="resumo_parcelas" aria-live="polite"></p>
                    </div>
                </div>
            </div>
            </fieldset>

            <!-- Seções complementares: fora do fieldset, para abrir também na visualização -->
            <div class="secoes-recolhiveis">
                <div class="card">
                    <?= $secao('secao_partes', 'Expedidor, recebedor e envio', 'quando a carga é entregue ou recebida por terceiros') ?>
                    <div id="secao_partes" class="collapse">
                        <fieldset class="card-body pb-1" <?= $ver ? 'disabled' : '' ?>>
                            <div class="row">
                                <?= $busca('expedidor', 'Expedidor (fornecedor)', 'col-12 col-xl-6', false, 'Nenhum') ?>
                                <?= $busca('recebedor', 'Recebedor (fornecedor)', 'col-12 col-xl-6', false, 'Nenhum') ?>
                                <?= $select('envio_uf', 'UF de envio', 'col-4 col-md-2 col-xl-1', true, 'data-ufs') ?>
                                <?= $select('envio_municipio', 'Cidade de envio do CT-e', 'col-8 col-md-6 col-xl-4', true) ?>
                                <div class="col-12 col-md-4 col-xl-5 d-flex align-items-center">
                                    <div class="custom-control custom-switch mb-3">
                                        <input type="checkbox" class="custom-control-input" id="retira" checked>
                                        <label class="custom-control-label" for="retira">O recebedor retira a carga no destino</label>
                                    </div>
                                </div>
                            </div>
                        </fieldset>
                    </div>
                </div>
                <div class="card">
                    <?= $secao('secao_veiculo', 'Motorista e veículo', 'controle interno') ?>
                    <div id="secao_veiculo" class="collapse">
                        <fieldset class="card-body pb-1" <?= $ver ? 'disabled' : '' ?>>
                            <div class="row">
                                <?= $busca('motorista', 'Motorista', 'col-12 col-md-6', false, 'Nenhum') ?>
                                <?= $busca('veiculo', 'Veículo', 'col-12 col-md-6', false, 'Nenhum') ?>
                            </div>
                        </fieldset>
                    </div>
                </div>
                <div class="card">
                    <?= $secao('secao_observacoes', 'Observações', 'saem no CT-e') ?>
                    <div id="secao_observacoes" class="collapse">
                        <fieldset class="card-body pb-1" <?= $ver ? 'disabled' : '' ?>>
                            <div class="form-group">
                                <label for="observacoes">Observações</label>
                                <textarea id="observacoes" class="form-control" rows="3" maxlength="300"></textarea>
                                <small class="ajuda">Até 300 caracteres.</small>
                            </div>
                        </fieldset>
                    </div>
                </div>
                <?php if ($method !== 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($ver): ?>
                    <a href="<?= base_url('general/cte_consultation') ?>" class="btn btn-outline-secondary">Voltar</a>
                    <a <?= bloqueio_permissao('1065.02') ?> href="<?= base_url('general/cte_consultation/edit/' . $id) ?>" class="btn btn-primary d-none" id="btn_editar"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('general/cte_consultation' . ($method === 'edit' ? '/view/' . $id : '')) ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
