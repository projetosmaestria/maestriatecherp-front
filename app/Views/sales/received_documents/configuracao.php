<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Certificado digital e configuração</h1>
                <p>Documentos fiscais recebidos: certificado A1 de cada empresa, quem busca e manifesta (SAX desktop ou Maestria ERP) e os prazos</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-certificado-digital', 'o certificado digital e a configuração dos documentos recebidos') ?>
                <a href="<?= base_url('sales/received_documents') ?>" class="btn btn-outline-secondary"><i class="fas fa-inbox mr-1"></i> Documentos recebidos</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela" id="tela_configuracao" data-empresa="<?= (int) $empresa ?>">
    <div class="container-fluid">
        <div id="aviso_servidor" class="alert alert-warning d-none" role="status"></div>
        <div class="card">
            <div class="card-body">
                <label class="d-block mb-2">Empresa</label>
                <div id="lista_empresas" class="d-flex flex-wrap" style="gap:.5rem" role="list"></div>
            </div>
        </div>

        <form id="form_configuracao" onsubmit="return false" class="d-none">
            <div class="row">
                <div class="col-lg-6">
                    <div class="card">
                        <div class="card-header"><h3 class="card-title">Quem busca e manifesta</h3></div>
                        <div class="card-body">
                            <div class="form-group">
                                <div class="custom-control custom-radio">
                                    <input type="radio" id="processado_desktop" name="processado_por" value="DESKTOP" class="custom-control-input">
                                    <label class="custom-control-label" for="processado_desktop">SAX desktop</label>
                                </div>
                                <div class="custom-control custom-radio">
                                    <input type="radio" id="processado_web" name="processado_por" value="WEB" class="custom-control-input">
                                    <label class="custom-control-label" for="processado_web">Maestria ERP</label>
                                </div>
                                <div class="ajuda">Nunca os dois: com o Maestria ERP, o desktop deixa de buscar e manifestar os documentos desta empresa. O controle de NSU é o mesmo, então dá para voltar ao desktop sem perder documentos.</div>
                                <div id="motivos_desktop" class="campo-alerta d-none"></div>
                            </div>
                            <div class="form-group">
                                <label for="ambiente" class="obrigatorio">Ambiente da SEFAZ</label>
                                <select id="ambiente" class="form-control">
                                    <option value="2">Homologação (testes, sem valor fiscal)</option>
                                    <option value="1">Produção</option>
                                </select>
                                <div class="ajuda">Ambiente usado só pelo Maestria ERP (o desktop segue com o dele). Comece em homologação.</div>
                            </div>
                            <div class="custom-control custom-switch mb-2">
                                <input type="checkbox" class="custom-control-input" id="agendado">
                                <label class="custom-control-label" for="agendado">Busca automática na SEFAZ (de hora em hora)</label>
                            </div>
                            <div class="custom-control custom-switch mb-2">
                                <input type="checkbox" class="custom-control-input" id="consultar_cte">
                                <label class="custom-control-label" for="consultar_cte">Buscar também os CT-e (fretes em que a empresa é tomadora)</label>
                            </div>
                            <div class="custom-control custom-switch mb-2">
                                <input type="checkbox" class="custom-control-input" id="prazos_reduzidos">
                                <label class="custom-control-label" for="prazos_reduzidos">Obrigada à manifestação (prazos reduzidos)</label>
                            </div>
                            <div class="form-group" id="grupo_prazo">
                                <label for="prazo_conclusiva_dias" class="obrigatorio">Prazo da manifestação conclusiva (dias)</label>
                                <input type="number" id="prazo_conclusiva_dias" class="form-control" min="10" max="70" step="1" style="max-width:10rem">
                                <div class="ajuda">Para empresas obrigadas à manifestação (combustíveis, cigarros, bebidas, água mineral...): de 10 a 70 dias, conforme a legislação do produto.</div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-lg-6">
                    <div class="card">
                        <div class="card-header"><h3 class="card-title">Certificado digital A1</h3></div>
                        <div class="card-body">
                            <div id="dados_certificado"></div>
                            <div class="form-group">
                                <label for="arquivo_certificado">Arquivo do certificado (.pfx ou .p12)</label>
                                <input type="file" id="arquivo_certificado" class="form-control-file" accept=".pfx,.p12,application/x-pkcs12">
                            </div>
                            <div class="form-group">
                                <label for="senha_certificado">Senha do certificado</label>
                                <input type="password" id="senha_certificado" class="form-control" autocomplete="new-password">
                                <div class="ajuda">A senha é conferida e guardada criptografada; ela nunca volta para a tela. Certificado A3 (cartão ou token) não funciona no servidor: a empresa continua no SAX desktop.</div>
                            </div>
                            <div class="d-flex flex-wrap" style="gap:.5rem">
                                <button type="button" class="btn btn-outline-primary" id="btnEnviarCertificado"><i class="fas fa-upload mr-1"></i> Enviar certificado</button>
                                <button type="button" class="btn btn-outline-secondary" id="btnTestar"><i class="fas fa-plug mr-1"></i> Testar conexão</button>
                                <button type="button" class="btn btn-outline-danger" id="btnRemoverCertificado"><i class="fas fa-trash-alt mr-1"></i> Remover certificado</button>
                            </div>
                            <div id="resultado_teste" class="mt-2"></div>
                        </div>
                    </div>
                </div>
            </div>
            <div class="secoes-recolhiveis">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_busca" role="button" aria-expanded="true" aria-controls="secao_busca">
                            <span>Situação da busca na SEFAZ <small class="d-none d-md-inline">· NSU, última consulta e próxima permitida</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_busca" class="collapse show"><div class="card-body" id="situacao_busca"></div></div>
                </div>
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_log" role="button" aria-expanded="false" aria-controls="secao_log">
                            <span>Comunicação com a SEFAZ <small class="d-none d-md-inline">· últimas chamadas (30 dias)</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_log" class="collapse"><div class="card-body" id="log_chamadas"></div></div>
                </div>
                <?php if ($empresa > 0): ?>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif; ?>
            </div>
            <div class="barra-acoes">
                <a href="<?= base_url('sales/received_documents') ?>" class="btn btn-light border">Voltar</a>
                <button type="button" class="btn btn-primary" id="btnSalvar"><i class="fas fa-save mr-1"></i> Salvar</button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
