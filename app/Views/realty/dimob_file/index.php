<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Arquivo da Dimob</h1>
                <p>Gera o arquivo da Declaração de Informações sobre Atividades Imobiliárias para o programa da Receita Federal, pelo movimento do ano gerado em Consulta imposto de renda.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-arquivo-da-dimob', 'o arquivo da Dimob') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-dimob" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Declaração</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8 col-lg-6">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa (declarante)</label>
                                <select class="form-control" id="filial">
                                    <option value="">Escolha a empresa</option>
                                </select>
                                <div class="ajuda">Só as empresas liberadas para você. Entram todas as filiais com a mesma raiz de CNPJ.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4 col-lg-3">
                            <div class="form-group">
                                <label for="ano" class="obrigatorio">Ano-calendário</label>
                                <input type="number" class="form-control" id="ano" min="2000" max="<?= date('Y') ?>" step="1" inputmode="numeric">
                                <div class="ajuda">Ano dos aluguéis. É preciso ter a ordem e o movimento gerado deste ano.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="retificadora">Declaração retificadora?</label>
                                <select class="form-control" id="retificadora" data-segmentos>
                                    <option value="N">Não</option>
                                    <option value="S">Sim</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="recibo">Número do recibo</label>
                                <input type="text" class="form-control" id="recibo" maxlength="10" inputmode="numeric" disabled>
                                <div class="ajuda">Recibo da declaração que será retificada.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-2">
                            <div class="form-group">
                                <label for="situacao_especial">Situação especial?</label>
                                <select class="form-control" id="situacao_especial" data-segmentos>
                                    <option value="N">Não</option>
                                    <option value="S">Sim</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="data_situacao">Data do evento</label>
                                <input type="date" class="form-control" id="data_situacao" disabled>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group">
                                <label for="tipo_situacao">Situação</label>
                                <select class="form-control" id="tipo_situacao" disabled>
                                    <option value="">Escolha</option>
                                    <option value="1">01 - Extinção</option>
                                    <option value="2">02 - Fusão</option>
                                    <option value="3">03 - Incorporação/Incorporada</option>
                                    <option value="4">04 - Cisão total</option>
                                </select>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Declarante</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4 col-lg-3">
                            <div class="form-group">
                                <label for="cnpj">CNPJ</label>
                                <input type="text" class="form-control" id="cnpj" readonly tabindex="-1">
                                <div class="ajuda">Do cadastro da empresa.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-8 col-lg-9">
                            <div class="form-group">
                                <label for="razao_social">Razão social</label>
                                <input type="text" class="form-control" id="razao_social" maxlength="60">
                                <div class="ajuda">No arquivo, sem acentos e com até 60 letras.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-7 col-lg-6">
                            <div class="form-group">
                                <label for="endereco">Endereço</label>
                                <input type="text" class="form-control" id="endereco" maxlength="110">
                            </div>
                        </div>
                        <div class="col-6 col-md-2 col-lg-2">
                            <div class="form-group">
                                <label for="numero">Número</label>
                                <input type="text" class="form-control" id="numero" maxlength="10">
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-1">
                            <div class="form-group">
                                <label for="estado">UF</label>
                                <input type="text" class="form-control" id="estado" maxlength="2" autocomplete="off">
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="cod_municipio" class="obrigatorio">Código do município (Dimob)</label>
                                <input type="text" class="form-control" id="cod_municipio" maxlength="4" inputmode="numeric">
                                <div class="ajuda">Tabela de municípios da Receita Federal (4 dígitos); vem de Empresas &gt; código do município da Dimob, quando preenchido.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="cpf_responsavel" class="obrigatorio">CPF do responsável</label>
                                <input type="text" class="form-control" id="cpf_responsavel" inputmode="numeric" autocomplete="off">
                                <div class="ajuda" id="ajuda_responsavel">Pessoa física responsável perante a Receita Federal.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="card" id="card_previa">
                <div class="card-header"><h2 class="card-title">Prévia do arquivo</h2></div>
                <div class="card-body" id="previa">
                    <p class="text-muted mb-0">Clique em <b>Conferir</b> para ver as locações que entram no arquivo, os totais por mês e os avisos antes de gerar.</p>
                </div>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('realty/income_tax_orders') ?>" class="btn btn-outline-secondary"><i class="fas fa-search-dollar mr-1"></i> Consulta imposto de renda</a>
                <button type="button" id="btn_conferir" class="btn btn-outline-primary" <?= bloqueio_permissao('461.01') ?>><i class="fas fa-clipboard-check mr-1"></i> Conferir (prévia)</button>
                <button type="button" id="btn_gerar" class="btn btn-primary" disabled <?= bloqueio_permissao('461.01') ?>><i class="fas fa-file-download mr-1"></i> Gerar arquivo</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
