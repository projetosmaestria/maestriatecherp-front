<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Credencial da Receita</h1>
                <p>Acesso do Maestria ERP aos créditos da CBS, por CNPJ</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-creditos-de-cbs-ibs', 'a credencial da Receita') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela" id="tela_configuracao" data-base="<?= esc($base, 'attr') ?>">
    <div class="container-fluid">
        <div id="aviso_servidor" class="alert alert-warning d-none" role="status"></div>
        <form id="form_configuracao" onsubmit="return false" class="d-none" autocomplete="off">
            <div class="card">
                <div class="card-body">
                    <div class="form-group mb-0">
                        <label for="base">Empresa</label>
                        <select id="base" class="form-control"></select>
                        <div class="ajuda" id="filiais_base"></div>
                    </div>
                </div>
            </div>
            <div class="card">
                <div class="card-header"><h3 class="card-title">Credencial</h3></div>
                <div class="card-body">
                    <div id="situacao_credencial" class="mb-3"></div>
                    <div class="row">
                        <div class="col-md-6 form-group">
                            <label for="client_id" class="obrigatorio">ClientId</label>
                            <input type="text" id="client_id" class="form-control" maxlength="300" autocomplete="off" spellcheck="false">
                        </div>
                        <div class="col-md-6 form-group">
                            <label for="client_secret" class="obrigatorio">ClientSecret</label>
                            <input type="password" id="client_secret" class="form-control" maxlength="500" autocomplete="new-password">
                        </div>
                    </div>
                    <div class="ajuda">
                        Gere a credencial em <a href="https://consumo.tributos.gov.br" target="_blank" rel="noopener">consumo.tributos.gov.br</a>, opção "Gerar Credencial", com a conta gov.br do responsável pelo CNPJ ou do procurador.
                        O ClientSecret é gravado cifrado e não volta para a tela.
                    </div>
                    <button type="button" class="btn btn-outline-danger mt-3 d-none" id="btnRemover"><i class="fas fa-trash-alt mr-1"></i> Remover credencial</button>
                </div>
            </div>
            <div class="card">
                <div class="card-header"><h3 class="card-title">Busca</h3></div>
                <div class="card-body">
                    <div class="form-group">
                        <label for="ambiente">Ambiente</label>
                        <select id="ambiente" class="form-control">
                            <option value="PRODUCAO_RESTRITA">Produção restrita (testes da Receita)</option>
                            <option value="PRODUCAO">Produção</option>
                        </select>
                        <div class="ajuda">A produção restrita devolve dados de teste. Ao trocar de ambiente, os créditos da CBS já recebidos são apagados da tela.</div>
                    </div>
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input" id="agendado">
                        <label class="custom-control-label" for="agendado">Buscar os créditos todos os dias</label>
                    </div>
                    <div class="ajuda">A Receita entrega só os últimos 8 dias de mudanças. Sem a busca diária, um intervalo maior deixa notas sem consulta.</div>
                </div>
            </div>
            <?php if ($base !== ''): ?>
                <div class="secoes-recolhiveis"><?= $this->include('includes/historico_alteracoes') ?></div>
            <?php endif; ?>
            <div class="barra-acoes">
                <a href="<?= base_url('accounting/ibs_cbs_credits') ?>" class="btn btn-light border">Voltar</a>
                <button type="button" class="btn btn-primary" id="btnSalvar"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
