<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Informe de rendimentos</h1>
                <p>Comprovante de rendimentos pagos e de retenção de IRF dos aluguéis, por proprietário, pelo movimento gerado do ano em Consulta imposto de renda.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-informe-de-rendimentos', 'o informe de rendimentos') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-limite="<?= (int) $limite ?>">
    <div class="container-fluid">
        <form id="form-informe" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Filtros do informe</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-8 col-lg-6">
                            <div class="form-group">
                                <label for="filial">Empresa</label>
                                <select class="form-control" id="filial">
                                    <option value="">Todas</option>
                                </select>
                                <div class="ajuda">Só as empresas liberadas para você. Em "Todas", entram as liberadas.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-4 col-lg-3">
                            <div class="form-group">
                                <label for="ano" class="obrigatorio">Ano-calendário</label>
                                <input type="number" class="form-control" id="ano" min="2000" max="<?= date('Y') ?>" step="1" inputmode="numeric">
                                <div class="ajuda">Ano dos aluguéis pagos aos proprietários.</div>
                            </div>
                        </div>
                    </div>
                    <div class="row">
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="proprietario_texto">Proprietário</label>
                                <div class="input-group">
                                    <input type="text" id="proprietario_texto" class="form-control" readonly placeholder="Todos os proprietários">
                                    <input type="hidden" id="proprietario">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btnBuscarProprietario" title="Escolher o proprietário"><i class="fas fa-search"></i></button>
                                        <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparProprietario" title="Todos os proprietários"><i class="fas fa-times"></i></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="locatario_texto">Locatário</label>
                                <div class="input-group">
                                    <input type="text" id="locatario_texto" class="form-control" readonly placeholder="Todos os locatários">
                                    <input type="hidden" id="locatario">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btnBuscarLocatario" title="Escolher o locatário"><i class="fas fa-search"></i></button>
                                        <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparLocatario" title="Todos os locatários"><i class="fas fa-times"></i></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-4">
                            <div class="form-group">
                                <label for="imovel_texto">Imóvel</label>
                                <div class="input-group">
                                    <input type="text" id="imovel_texto" class="form-control" readonly placeholder="Todos os imóveis">
                                    <input type="hidden" id="imovel">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" id="btnBuscarImovel" title="Escolher o imóvel"><i class="fas fa-search"></i></button>
                                        <button type="button" class="btn btn-outline-secondary d-none" id="btnLimparImovel" title="Todos os imóveis"><i class="fas fa-times"></i></button>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="tela-resumo mb-3" id="resumo_informe" aria-live="polite"></div>
                </div>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('realty/income_tax_orders') ?>" class="btn btn-outline-secondary"><i class="fas fa-search-dollar mr-1"></i> Consulta imposto de renda</a>
                <button type="button" id="btn_gerar_pdf" class="btn btn-primary" <?= bloqueio_permissao('462.01') ?>><i class="fas fa-file-pdf mr-1"></i> Gerar PDF</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
