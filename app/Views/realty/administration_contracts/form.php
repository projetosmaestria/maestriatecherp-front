<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$duplicar = $duplicar ?? 0;
$titulo = $duplicar ? 'Duplicar contrato de administração'
    : (['create' => 'Novo contrato de administração', 'edit' => 'Editar contrato de administração', 'view' => 'Contrato de administração'][$method] ?? 'Contrato de administração');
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

<div class="content tela" data-modo="<?= esc($method) ?>" <?= bloqueio_permissao('448.05', 'data-aviso-ficha') ?>>
    <div class="container-fluid">
        <form id="form-contrato" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>
            <input type="hidden" id="duplicado_de" value="<?= (int) $duplicar ?>">

            <?php if ($duplicar): ?>
                <div class="alert alert-info" id="aviso_duplicacao">
                    <i class="fas fa-copy mr-1"></i> Novo contrato com os dados do contrato <b><?= (int) $duplicar ?></b> (renovação). Informe a nova vigência e confira os valores.
                    Ao salvar, o contrato <?= (int) $duplicar ?> fica marcado como duplicado e continua como está: cancele-o depois, se for o caso.
                </div>
            <?php endif ?>
            <div class="alert alert-warning d-none" id="aviso_situacao"></div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Contrato</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa (administradora)</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>>
                                    <option value="">Carregando...</option>
                                </select>
                                <div class="ajuda">Só aparecem as empresas liberadas para você.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-5">
                            <div class="form-group">
                                <label for="imovel_texto" class="obrigatorio">Imóvel</label>
                                <div class="input-group">
                                    <input type="text" class="form-control" id="imovel_texto" readonly placeholder="Escolha o imóvel">
                                    <input type="hidden" id="imovel">
                                    <?php if (!$leitura): ?>
                                        <div class="input-group-append">
                                            <button type="button" class="btn btn-outline-secondary" id="btn_buscar_imovel" title="Buscar imóvel"><i class="fas fa-search"></i></button>
                                        </div>
                                    <?php endif ?>
                                </div>
                                <div class="ajuda" id="ajuda_imovel">Imóvel ativo e administrado (imóvel próprio não precisa de contrato de administração). Um contrato ativo por imóvel.</div>
                                <div class="campo-alerta d-none" id="alerta_imovel"></div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-3">
                            <div class="form-group">
                                <label class="d-block">Situação</label>
                                <div class="custom-control custom-switch mt-2">
                                    <input class="custom-control-input" id="ativo" type="checkbox" checked <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="ativo">Contrato ativo</label>
                                </div>
                                <div class="ajuda">Para encerrar com motivo, use "Cancelar contrato" na listagem.</div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-3">
                            <div class="form-group">
                                <label class="d-block">Aluguel garantido</label>
                                <div class="custom-control custom-switch mt-2">
                                    <input class="custom-control-input" id="aluguel_garantido" type="checkbox" <?= $bloqueio ?>>
                                    <label class="custom-control-label" for="aluguel_garantido">Sim</label>
                                </div>
                                <div class="ajuda">A administradora repassa o aluguel ao proprietário mesmo sem o pagamento do locatário.</div>
                            </div>
                        </div>
                        <?php if ($method != 'create'): ?>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <label>Data de cadastro</label>
                                    <div class="form-control-plaintext" id="data_cadastro">—</div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <label>Última alteração</label>
                                    <div class="form-control-plaintext" id="data_alteracao">—</div>
                                </div>
                            </div>
                        <?php endif ?>
                    </div>
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-lg-7 d-flex">
                    <div class="card flex-fill">
                        <div class="card-header"><h2 class="card-title">Vigência e valores</h2></div>
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-sm-5">
                                    <div class="form-group">
                                        <label for="vigencia_inicial" class="obrigatorio">Início da vigência</label>
                                        <input type="date" class="form-control" id="vigencia_inicial" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-5 col-sm-2">
                                    <div class="form-group">
                                        <label for="duracao" class="obrigatorio">Anos</label>
                                        <input type="number" class="form-control" id="duracao" min="1" max="99" step="1" inputmode="numeric" value="1" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-7 col-sm-5">
                                    <div class="form-group">
                                        <label for="vigencia_final" class="obrigatorio">Fim da vigência</label>
                                        <input type="date" class="form-control" id="vigencia_final" <?= $bloqueio ?>>
                                    </div>
                                </div>
                                <div class="col-12">
                                    <p class="ajuda mt-n2 mb-2">Ao informar o início ou a duração, o fim é calculado (início + anos − 1 dia); o fim pode ser ajustado à mão.</p>
                                </div>
                                <div class="col-12 col-sm-6">
                                    <div class="form-group">
                                        <label for="valor_aluguel">Valor do aluguel (R$)</label>
                                        <input type="number" class="form-control" id="valor_aluguel" min="0" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                        <div class="ajuda">Aluguel do imóvel na data do contrato (vem da locação ativa, quando houver).</div>
                                    </div>
                                </div>
                                <div class="col-12 col-sm-6">
                                    <div class="form-group">
                                        <label for="perc_taxa_adm13">% taxa de administração do 13º</label>
                                        <input type="number" class="form-control" id="perc_taxa_adm13" min="0" max="100" step="0.01" inputmode="decimal" <?= $bloqueio ?>>
                                        <div class="ajuda">Percentual cobrado sobre o 13º aluguel (dezembro), quando houver.</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-12 col-lg-5 d-flex">
                    <div class="card flex-fill">
                        <div class="card-header"><h2 class="card-title">Locação do imóvel</h2></div>
                        <div class="card-body" id="bloco_locacao">
                            <p class="text-muted mb-0">Escolha o imóvel para ver a locação ativa.</p>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Proprietários (repasse do aluguel)</h2></div>
                <div class="card-body pb-1">
                    <?php if (!$leitura): ?>
                        <div class="d-flex flex-wrap mb-2" style="gap:.5rem">
                            <button type="button" class="btn btn-outline-primary btn-sm" id="btn_preencher_imovel" disabled title="Escolha o imóvel primeiro">
                                <i class="fas fa-users mr-1"></i> Preencher com os proprietários do imóvel
                            </button>
                            <button type="button" class="btn btn-outline-secondary btn-sm" id="btn_apagar_lista"><i class="fas fa-eraser mr-1"></i> Apagar lista</button>
                        </div>
                        <div class="row align-items-end" id="linha_proprietario">
                            <div class="col-12 col-lg-4">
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
                                    <label for="prop_taxa">Taxa adm. (%)</label>
                                    <input type="number" class="form-control" id="prop_taxa" min="0" max="100" step="0.01" inputmode="decimal">
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <div class="custom-control custom-checkbox mb-1">
                                        <input class="custom-control-input" id="prop_principal" type="checkbox">
                                        <label class="custom-control-label" for="prop_principal">Principal</label>
                                    </div>
                                    <div class="custom-control custom-checkbox mb-2">
                                        <input class="custom-control-input" id="prop_repassar" type="checkbox" checked>
                                        <label class="custom-control-label" for="prop_repassar">Recebe repasse</label>
                                    </div>
                                </div>
                            </div>
                            <div class="col-6 col-md-3 col-lg-2">
                                <div class="form-group">
                                    <button type="button" class="btn btn-outline-primary btn-block" id="btn_adicionar_prop"><i class="fas fa-plus mr-1"></i><span>Adicionar</span></button>
                                </div>
                            </div>
                        </div>
                        <p class="ajuda mb-2">As quotas somam 100% e um proprietário é o principal (com um só, ele é o principal). A taxa de administração é descontada do aluguel repassado a cada proprietário.</p>
                    <?php endif ?>
                    <div class="table-responsive">
                        <table class="table table-sm grid-padrao mb-1" id="tabela_proprietarios">
                            <thead>
                                <tr>
                                    <th>Proprietário</th>
                                    <th class="text-right">Quota</th>
                                    <th class="text-right">Taxa adm.</th>
                                    <th>Principal</th>
                                    <th>Repasse</th>
                                    <?php if (!$leitura): ?><th></th><?php endif ?>
                                </tr>
                            </thead>
                            <tbody></tbody>
                            <tfoot>
                                <tr>
                                    <th>Total</th>
                                    <th class="text-right grid-numero" id="soma_quotas">0,00%</th>
                                    <th colspan="<?= $leitura ? 3 : 4 ?>"></th>
                                </tr>
                            </tfoot>
                        </table>
                    </div>
                    <div class="campo-alerta d-none mb-2" id="alerta_quotas"></div>
                </div>
            </div>

            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_servico" role="button" aria-expanded="true" aria-controls="secao_servico">
                            <span>Nota de serviço <small class="d-none d-md-inline">· item da lista de serviços, tributação do município e NBS</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_servico" class="collapse show">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-12 col-lg-6">
                                    <div class="form-group">
                                        <label for="item_servico_texto">Item da lista de serviços (LC 116)</label>
                                        <div class="input-group">
                                            <input type="text" class="form-control" id="item_servico_texto" readonly placeholder="Nenhum">
                                            <input type="hidden" id="item_servico" value="0">
                                            <?php if (!$leitura): ?>
                                                <div class="input-group-append">
                                                    <button type="button" class="btn btn-outline-secondary" id="btn_item_servico" title="Buscar item"><i class="fas fa-search"></i></button>
                                                </div>
                                            <?php endif ?>
                                        </div>
                                    </div>
                                </div>
                                <div class="col-12 col-lg-6">
                                    <div class="form-group">
                                        <label for="tributacao_municipio_id">Tributação do município</label>
                                        <select class="form-control" id="tributacao_municipio_id" <?= $bloqueio ?>>
                                            <option value="0">Nenhuma</option>
                                        </select>
                                        <div class="ajuda">Códigos do município do item escolhido.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-lg-6">
                                    <div class="form-group">
                                        <label for="item_servico_nbs_texto">Item NBS</label>
                                        <div class="input-group">
                                            <input type="text" class="form-control" id="item_servico_nbs_texto" readonly placeholder="Nenhum">
                                            <input type="hidden" id="item_servico_nbs" value="0">
                                            <?php if (!$leitura): ?>
                                                <div class="input-group-append">
                                                    <button type="button" class="btn btn-outline-secondary" id="btn_item_nbs" title="Buscar item NBS"><i class="fas fa-search"></i></button>
                                                </div>
                                            <?php endif ?>
                                        </div>
                                    </div>
                                </div>
                            </div>
                            <p class="ajuda mb-2">Valem para as notas de serviço da taxa de administração geradas pelas ordens de repasse do contrato.</p>
                        </div>
                    </div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_anexos" role="button" aria-expanded="true" aria-controls="secao_anexos">
                            <span>Anexos <span class="badge badge-light border ml-1" id="qtd_anexos">0</span> <small class="d-none d-md-inline">· contrato assinado, procuração e documentos</small></span>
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
                                            <input type="text" class="form-control" id="anexo_descricao" maxlength="50" placeholder="Ex.: Contrato assinado, Procuração">
                                        </div>
                                    </div>
                                    <div class="col-12 col-md-5">
                                        <div class="form-group">
                                            <label for="anexo_arquivo">Arquivo</label>
                                            <input type="file" class="form-control-file" id="anexo_arquivo" accept=".jpg,.jpeg,.pdf,image/jpeg,application/pdf">
                                        </div>
                                    </div>
                                    <div class="col-12 col-md-2">
                                        <div class="form-group">
                                            <button type="button" class="btn btn-outline-primary btn-block" id="btn_adicionar_anexo"><i class="fas fa-paperclip mr-1"></i>Anexar</button>
                                        </div>
                                    </div>
                                </div>
                                <p class="ajuda mb-2">JPG, JPEG ou PDF de até 1,5 MB. O arquivo só é gravado ao salvar o contrato.</p>
                            <?php endif ?>
                            <div id="lista_anexos"></div>
                            <div id="previa_anexo" class="mt-2 d-none text-center"></div>
                        </div>
                    </div>
                </div>
                <?php if ($method != 'create'): ?>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_extras" role="button" aria-expanded="false" aria-controls="secao_extras" class="collapsed">
                                <span>Lançamentos extras <span class="badge badge-light border ml-1" id="qtd_extras">…</span> <small class="d-none d-md-inline">· serviços cobrados ou creditados ao proprietário</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_extras" class="collapse">
                            <div class="card-body" id="lista_extras"><p class="text-muted mb-0">Carregando...</p></div>
                        </div>
                    </div>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_registros" role="button" aria-expanded="false" aria-controls="secao_registros" class="collapsed">
                                <span>Registros do contrato <span class="badge badge-light border ml-1" id="qtd_registros">…</span> <small class="d-none d-md-inline">· cancelamento, duplicação e observações</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_registros" class="collapse">
                            <div class="card-body" id="lista_registros"><p class="text-muted mb-0">Carregando...</p></div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('realty/administration_contracts') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('448.05') ?> href="<?= base_url('realty/administration_contracts/documento/ficha/' . $id) ?>" target="_blank" rel="noopener" class="btn btn-outline-secondary"><i class="fas fa-print mr-1"></i> Ficha</a>
                    <a <?= bloqueio_permissao('448.03') ?> href="<?= base_url('realty/administration_contracts/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('realty/administration_contracts') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
