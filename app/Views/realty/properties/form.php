<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo imóvel', 'edit' => 'Editar imóvel', 'view' => 'Imóvel'][$method] ?? 'Imóvel';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>">
    <div class="container-fluid">
        <form id="form-imovel" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Identificação</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="identificacao" class="obrigatorio">Identificação do imóvel</label>
                                <input type="text" class="form-control" id="identificacao" maxlength="50" autocomplete="off" placeholder="Ex.: Sala 10, Loja A-01, Box 23" <?= $bloqueio ?>>
                                <div class="ajuda">Número ou nome pelo qual o imóvel é conhecido (até 50 caracteres).</div>
                                <div class="campo-alerta d-none" id="alerta_repetido"></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>>
                                    <option value="">Carregando...</option>
                                </select>
                                <div class="ajuda">Só aparecem as empresas liberadas para você.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="tipo_admin_codigo" class="obrigatorio">Tipo de administração</label>
                                <select class="form-control" id="tipo_admin_codigo" <?= $bloqueio ?>>
                                    <option value="">Carregando...</option>
                                </select>
                                <div class="ajuda">Própria ou Administrada: define o que o aluguel e o repasse geram (Cadastros &gt; Tipos de administração).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label class="d-block">Situação</label>
                                <div class="custom-control custom-switch mt-2">
                                    <input class="custom-control-input" id="ativo" type="checkbox" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="ativo">Imóvel ativo</label>
                                </div>
                                <div class="ajuda">Imóvel com contrato de locação ativo não pode ser inativado.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-6 col-md-3 col-lg-3">
                                <div class="form-group">
                                    <label>Data de cadastro</label>
                                    <div class="form-control-plaintext" id="data_cadastro">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-3">
                                <div class="form-group">
                                    <label>Última alteração</label>
                                    <div class="form-control-plaintext" id="data_alteracao">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Proprietários</h2></div>
                <div class="card-body pb-1">
                    <?php if (!$leitura): ?>
                        <div class="row align-items-end" id="linha_proprietario">
                            <div class="col-12 col-lg-5">
                                <div class="form-group">
                                    <label for="prop_texto">Proprietário</label>
                                    <div class="input-group">
                                        <input type="text" class="form-control" id="prop_texto" readonly placeholder="Escolha o fornecedor">
                                        <input type="hidden" id="prop_codigo">
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_prop" title="Buscar fornecedor"><i class="fas fa-search"></i></button>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <label for="prop_quota">Quota (%)</label>
                                    <input type="number" class="form-control" id="prop_quota" min="0" max="100" step="0.01" inputmode="decimal">
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <label for="prop_taxa">% taxa adm. 13º</label>
                                    <input type="number" class="form-control" id="prop_taxa" min="0" max="100" step="0.01" inputmode="decimal" value="20">
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-1">
                                <div class="form-group">
                                    <div class="custom-control custom-checkbox mb-2">
                                        <input class="custom-control-input" id="prop_principal" type="checkbox">
                                        <label class="custom-control-label" for="prop_principal">Principal</label>
                                    </div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <button type="button" class="btn btn-outline-primary btn-block" id="btn_adicionar_prop"><i class="fas fa-plus mr-1"></i><span>Adicionar</span></button>
                                </div>
                            </div>
                        </div>
                        <p class="ajuda mb-2">As quotas somam 100% e um proprietário é o principal (com um só, ele é o principal). A taxa do 13º é o percentual da taxa de administração usado no cálculo do IRRF do décimo terceiro.</p>
                    <?php endif ?>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-1" id="tabela_proprietarios">
                            <thead>
                                <tr>
                                    <th>Proprietário</th>
                                    <th class="text-right">Quota</th>
                                    <th class="text-right">Taxa adm. 13º</th>
                                    <th>Principal</th>
                                    <?php if (!$leitura): ?><th></th><?php endif ?>
                                </tr>
                            </thead>
                            <tbody></tbody>
                            <tfoot>
                                <tr>
                                    <th>Total</th>
                                    <th class="text-right grid-numero" id="soma_quotas">0,00%</th>
                                    <th colspan="<?= $leitura ? 2 : 3 ?>"></th>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                    <div class="campo-alerta d-none mb-2" id="alerta_quotas"></div>
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-lg-6 d-flex">
                    <div class="card flex-fill">
                        <div class="card-header"><h2 class="card-title">Valores e áreas</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="valor_locacao_sugerido">Valor sugerido para locação (R$)</label>
                                        <input type="number" class="form-control" id="valor_locacao_sugerido" min="0" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                        <div class="ajuda" id="ajuda_valor">Ao mudar o valor, a data da alteração é atualizada e o valor anterior fica no histórico.</div>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="area_interna">Área interna (m²)</label>
                                        <input type="number" class="form-control" id="area_interna" min="0" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-6 col-md-3">
                                    <div class="form-group">
                                        <label for="area_frontal">Área frontal (m²)</label>
                                        <input type="number" class="form-control" id="area_frontal" min="0" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <?php if ($method != 'create'): ?>
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label>Alteração do valor</label>
                                            <div class="form-control-plaintext" id="data_alteracao_valor">—</div>
                                        </div>
                                    </div>
                                    <div class="col-6">
                                        <div class="form-group">
                                            <label>Último reajuste</label>
                                            <div class="form-control-plaintext" id="ultimo_reajuste">—</div>
                                        </div>
                                    </div>
                                <?php endif ?>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-lg-6 d-flex">
                    <div class="card flex-fill">
                        <div class="card-header"><h2 class="card-title">Locação</h2></div>
                        <div class="card-body" id="bloco_locacao">
                            <p class="text-muted mb-0"><?= $method == 'create' ? 'O imóvel fica disponível até ser incluído num contrato de locação.' : 'Carregando...' ?></p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card d-none" id="card_shopping">
                <div class="card-header"><h2 class="card-title">Shopping</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="coef_condominio">Coeficiente de condomínio</label>
                                <input type="number" class="form-control campo-coef" id="coef_condominio" min="0" step="0.0000001" inputmode="decimal" <?= $bloqueio ?>>
                                <div class="ajuda">Total da empresa: <span class="grid-numero" id="total_condominio">—</span></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="coef_publicidade">Coeficiente de publicidade</label>
                                <input type="number" class="form-control campo-coef" id="coef_publicidade" min="0" step="0.0000001" inputmode="decimal" <?= $bloqueio ?>>
                                <div class="ajuda">Total da empresa: <span class="grid-numero" id="total_publicidade">—</span></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="coef_chamada_capital">Coeficiente de chamada de capital</label>
                                <input type="number" class="form-control campo-coef" id="coef_chamada_capital" min="0" step="0.0000001" inputmode="decimal" <?= $bloqueio ?>>
                                <div class="ajuda">Total da empresa: <span class="grid-numero" id="total_chamada_capital">—</span></div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="codigo_externo">Código externo</label>
                                <input type="number" class="form-control" id="codigo_externo" min="0" step="1" inputmode="numeric" <?= $bloqueio ?>>
                                <div class="ajuda">Código do imóvel na base externa do shopping: ao gravar, as áreas e os coeficientes são copiados para lá.</div>
                            </div>
                        </div>
                    </div>
                    <p class="ajuda mb-2">Os totais somam os imóveis ativos da empresa, com o valor digitado aqui. Mudanças de coeficiente e de proprietário principal ficam no histórico do box.</p>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_observacao" role="button" aria-expanded="true" aria-controls="secao_observacao">
                            <span>Observação</span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_observacao" class="collapse show">
                        <div class="card-body">
                            <textarea class="form-control" id="observacao" rows="4" <?= $bloqueio ?>></textarea>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_anexos" role="button" aria-expanded="true" aria-controls="secao_anexos">
                            <span>Anexos <span class="badge badge-light border ml-1" id="qtd_anexos">0</span> <small class="d-none d-md-inline">· fotos, plantas e documentos</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_anexos" class="collapse show">
                    <div class="card-body pb-1">
                        <?php if (!$leitura): ?>
                            <div class="row align-items-end">
                                <div class="col-12 col-md-5">
                                    <div class="form-group">
                                        <label for="anexo_descricao">Descrição</label>
                                        <input type="text" class="form-control" id="anexo_descricao" maxlength="50" placeholder="Ex.: Planta, Fachada, Matrícula">
                                    </div>
                                </div>
                                <div class="col-12 col-md-5">
                                    <div class="form-group">
                                        <label for="anexo_arquivo">Arquivo</label>
                                        <input type="file" class="form-control-file" id="anexo_arquivo" accept=".jpg,.jpeg,.bmp,.pdf,image/jpeg,image/bmp,application/pdf">
                                    </div>
                                </div>
                                <div class="col-12 col-md-2">
                                    <div class="form-group">
                                        <button type="button" class="btn btn-outline-primary btn-block" id="btn_adicionar_anexo"><i class="fas fa-paperclip mr-1"></i>Anexar</button>
                                    </div>
                                </div>
                            </div>
                            <p class="ajuda mb-2">JPG, JPEG, BMP ou PDF de até 1,5 MB. O arquivo só é gravado ao salvar o imóvel.</p>
                        <?php endif ?>
                        <div id="lista_anexos"></div>
                    </div>
                    </div>
                </div>
                <?php if ($method != 'create'): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/properties') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('445.03|704.03') ?> href="<?= base_url('realty/properties/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/properties') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
