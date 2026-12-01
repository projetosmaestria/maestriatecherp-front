<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Parâmetros gerais da Imobiliária</h1>
                <p>Serviços padrão, contas e históricos contábeis e opções do faturamento e do repasse de cada empresa.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-parametros-gerais-da-imobiliaria', 'os parâmetros gerais da imobiliária') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-parametros" novalidate onsubmit="return false">
            <!-- Empresa -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Empresa</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-md-6">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select id="filial" class="form-control">
                                    <option value="">Escolha a empresa</option>
                                </select>
                                <small class="ajuda">Os parâmetros são de cada empresa. Só aparecem as empresas liberadas para você.</small>
                            </div>
                        </div>
                        <div class="col-md-6">
                            <div id="situacao_parametros" class="small mt-md-4 pt-md-2" aria-live="polite"></div>
                        </div>
                    </div>
                </div>
            </div>

            <div id="conteudo_parametros" class="d-none">
                <!-- Serviços padrão -->
                <div class="card">
                    <div class="card-header"><h2 class="card-title">Serviços padrão</h2></div>
                    <div class="card-body pb-1">
                        <p class="ajuda mb-3">Serviços do cadastro de serviços que as rotinas da imobiliária usam ao gerar as ordens de aluguel, os títulos e os repasses.</p>
                        <div class="row" id="campos_servicos"></div>
                    </div>
                </div>

                <div class="secoes-recolhiveis" id="secoes_parametros">
                    <!-- Contas contábeis -->
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_contas" role="button" aria-expanded="false" aria-controls="secao_contas">
                                <span>Contas contábeis <small class="d-none d-md-inline">· débito e crédito de cada lançamento automático</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_contas" class="collapse">
                            <div class="card-body" id="campos_contas"></div>
                        </div>
                    </div>

                    <!-- Históricos contábeis -->
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_historicos" role="button" aria-expanded="false" aria-controls="secao_historicos">
                                <span>Históricos contábeis por serviço <small class="d-none d-md-inline">· histórico padrão de cada serviço na baixa e na provisão <span id="qtd_historicos"></span></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_historicos" class="collapse">
                            <div class="card-body">
                                <p class="ajuda">O histórico usado no lançamento contábil automático conforme o serviço e a operação: <b>baixa</b> (recebimento ou pagamento) ou <b>provisão</b> (geração do título).</p>
                                <div class="row align-items-end" id="novo_historico">
                                    <div class="col-md-4"><div class="form-group"><label>Serviço</label><div data-vinculo="hist_servico" data-tipo="servico"></div></div></div>
                                    <div class="col-md-4"><div class="form-group"><label>Histórico contábil</label><div data-vinculo="hist_historico" data-tipo="historico"></div></div></div>
                                    <div class="col-md-2">
                                        <div class="form-group">
                                            <label for="hist_operacao">Operação</label>
                                            <select id="hist_operacao" class="form-control" data-segmentos>
                                                <option value="B">Baixa</option>
                                                <option value="P">Provisão</option>
                                            </select>
                                        </div>
                                    </div>
                                    <div class="col-md-2"><div class="form-group"><button type="button" class="btn btn-outline-primary btn-block" id="btn_adicionar_historico"><i class="fas fa-plus mr-1"></i> Adicionar</button></div></div>
                                </div>
                                <div class="table-responsive">
                                    <table class="table table-sm grid-padrao mb-0" id="tabela_historicos">
                                        <thead><tr><th>Serviço</th><th>Operação</th><th>Histórico</th><th class="text-right"></th></tr></thead>
                                        <tbody></tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Serviços extras -->
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_extras" role="button" aria-expanded="false" aria-controls="secao_extras">
                                <span>Serviços extras <small class="d-none d-md-inline">· contas de débito e crédito dos lançamentos extras <span id="qtd_extras"></span></small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_extras" class="collapse">
                            <div class="card-body">
                                <p class="ajuda">Os serviços dos lançamentos extras (do proprietário e da locação) contabilizados pela imobiliária, com as contas de débito e de crédito.</p>
                                <div class="row align-items-end" id="novo_extra">
                                    <div class="col-md-4"><div class="form-group"><label>Serviço extra</label><div data-vinculo="extra_servico" data-tipo="servico"></div></div></div>
                                    <div class="col-md-3"><div class="form-group"><label>Conta de débito</label><div data-vinculo="extra_debito" data-tipo="conta"></div></div></div>
                                    <div class="col-md-3"><div class="form-group"><label>Conta de crédito</label><div data-vinculo="extra_credito" data-tipo="conta"></div></div></div>
                                    <div class="col-md-2"><div class="form-group"><button type="button" class="btn btn-outline-primary btn-block" id="btn_adicionar_extra"><i class="fas fa-plus mr-1"></i> Adicionar</button></div></div>
                                </div>
                                <div class="table-responsive">
                                    <table class="table table-sm grid-padrao mb-0" id="tabela_extras">
                                        <thead><tr><th>Serviço</th><th>Débito</th><th>Crédito</th><th class="text-right"></th></tr></thead>
                                        <tbody></tbody>
                                    </table>
                                </div>
                            </div>
                        </div>
                    </div>

                    <!-- Opções -->
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_opcoes" role="button" aria-expanded="false" aria-controls="secao_opcoes">
                                <span>Opções do faturamento e do repasse <small class="d-none d-md-inline">· tipo de recebimento das parcelas, juros, multa e taxa no repasse</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_opcoes" class="collapse">
                            <div class="card-body" id="campos_opcoes"></div>
                        </div>
                    </div>

                    <!-- Exportação contábil (só consulta) -->
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_exportacao" role="button" aria-expanded="false" aria-controls="secao_exportacao">
                                <span>Exportação contábil <small class="d-none d-md-inline">· último lote exportado</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_exportacao" class="collapse">
                            <div class="card-body">
                                <div class="row">
                                    <div class="col-sm-4"><div class="form-group"><label for="lote_exportacao">Número do lote</label><input type="text" id="lote_exportacao" class="form-control" readonly></div></div>
                                    <div class="col-sm-4"><div class="form-group"><label for="data_export_definitivo">Data da exportação definitiva</label><input type="text" id="data_export_definitivo" class="form-control" readonly></div></div>
                                </div>
                                <p class="ajuda mb-0">Preenchidos pela exportação contábil da imobiliária; aqui só para consulta.</p>
                            </div>
                        </div>
                    </div>

                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            </div>

            <div class="barra-acoes">
                <button type="button" id="btn_cancelar" class="btn btn-outline-secondary" disabled>Cancelar</button>
                <button type="button" id="btn_salvar" class="btn btn-primary" disabled><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
