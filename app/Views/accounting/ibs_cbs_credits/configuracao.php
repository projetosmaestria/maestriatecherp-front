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

<div class="content tela" id="tela_configuracao" data-base="<?= esc($base, 'attr') ?>" data-supervisor="<?= $supervisor ? 'S' : 'N' ?>" data-restrito="<?= !empty($restrito) ? 'S' : 'N' ?>">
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
                    <div id="situacao_credencial" class="mb-2"></div>
                    <div id="teste_credencial" class="mb-3 small"></div>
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
                    <div class="d-flex flex-wrap mt-3" style="gap:.5rem">
                        <button type="button" class="btn btn-outline-secondary" id="btnTestar"><i class="fas fa-plug mr-1"></i> Testar credencial</button>
                        <button type="button" class="btn btn-outline-danger d-none" id="btnRemover"><i class="fas fa-trash-alt mr-1"></i> Remover credencial</button>
                    </div>
                    <div class="ajuda mt-2">"Testar credencial" só pede o acesso à Receita, sem gastar a cota de buscas do dia. Com o ClientId e o ClientSecret preenchidos, testa o que foi digitado, sem gravar; com os campos vazios, testa a credencial gravada.</div>
                </div>
            </div>
            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_passo_a_passo" role="button" aria-expanded="false" aria-controls="secao_passo_a_passo">
                            <span>Como gerar a credencial <small class="d-none d-md-inline">· passo a passo no portal da Receita</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_passo_a_passo" class="collapse">
                        <div class="card-body">
                            <p class="mb-2"><strong>Quem pode gerar:</strong> o próprio contribuinte, entrando com o certificado digital e-CNPJ da empresa, ou o contador, como procurador, com procuração eletrônica para a empresa.</p>
                            <ol class="pl-3 mb-2">
                                <li class="mb-1">Entre em <a href="https://consumo.tributos.gov.br" target="_blank" rel="noopener">consumo.tributos.gov.br</a> com a conta gov.br do responsável pelo CNPJ ou do procurador.</li>
                                <li class="mb-1">Escolha "Gerar Credencial" e o ambiente: <strong>Produção restrita</strong> para testar (a Receita devolve dados de teste) ou <strong>Produção</strong> para os dados reais da empresa.</li>
                                <li class="mb-1">Copie o <strong>ClientId</strong> e o <strong>ClientSecret</strong> mostrados pelo portal e cole nos campos acima. Guarde o ClientSecret em lugar seguro: no Maestria ERP ele é gravado cifrado e não volta para a tela.</li>
                                <li class="mb-1">Aqui, escolha em "Ambiente" o mesmo ambiente da credencial, clique em "Testar credencial" e depois em "Salvar".</li>
                            </ol>
                            <p class="ajuda mb-2">Cada CNPJ (raiz, os 8 primeiros dígitos) tem a sua credencial: as filiais da mesma raiz usam a mesma; outra raiz precisa de outra credencial.</p>
                            <?= botao_ajuda('saxweb-credencial-da-receita-cbs', 'a credencial da Receita para a CBS') ?>
                        </div>
                    </div>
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
                        <div class="ajuda d-none" id="producao_confirmada"></div>
                    </div>
                    <div class="custom-control custom-switch">
                        <input type="checkbox" class="custom-control-input" id="agendado">
                        <label class="custom-control-label" for="agendado">Buscar os créditos todos os dias</label>
                    </div>
                    <div class="ajuda">A Receita entrega só os últimos 8 dias de mudanças. Sem a busca diária, um intervalo maior deixa notas sem consulta.</div>
                </div>
            </div>
            <div class="card">
                <div class="card-header"><h3 class="card-title">Validação da integração</h3></div>
                <div class="card-body">
                    <p class="ajuda mt-0">Roteiro que pede à Receita créditos, débitos, pagamentos, recolhimentos e um DARF de cada tipo, e grava um relatório com o tempo e a resposta de cada passo. Só o supervisor roda a validação, na produção restrita e com a credencial gravada. Na Produção, a validação é só de leitura (a chave de acesso e as quatro buscas, sem DARF), feita pela equipe da MaestriaTech depois de uma validação concluída na produção restrita.</p>
                    <div id="ultima_validacao" class="mb-3 small"></div>
                    <div class="d-flex flex-wrap" style="gap:.5rem">
                        <button type="button" class="btn btn-outline-secondary" id="btnValidar"<?= $supervisor ? '' : ' data-sem-permissao="' . esc('Só o supervisor roda a validação da integração com a Receita. Peça a um supervisor para rodá-la.', 'attr') . '"' ?>><i class="fas fa-clipboard-check mr-1"></i> Validar integração</button>
                        <button type="button" class="btn btn-light border d-none" id="btnVerValidacao"><i class="fas fa-list-ul mr-1"></i> Ver detalhes</button>
                        <button type="button" class="btn btn-light border d-none" id="btnBaixarRelatorio"><i class="fas fa-download mr-1"></i> Baixar relatório</button>
                    </div>
                    <div class="ajuda mt-2 d-none" id="motivo_validacao"></div>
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
