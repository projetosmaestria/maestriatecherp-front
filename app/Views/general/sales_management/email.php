<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<?php
/*
 * Enviar Email Personalizado (TFRM_EnviarEmailPersonalizado do desktop): e-mail a um cliente, a partir de um modelo da
 * Configuração de Email ou escrito na hora, com até 5 anexos, pelo e-mail do financeiro da empresa. Montado por email.js.
 */
?>

<style>
    #mensagem { min-height: 300px; }
    #mensagem.html { font-family: var(--font-monospace, monospace); font-size: .9rem; }
    .contato-email { display: flex; align-items: center; gap: .5rem; padding: .25rem 0; border-bottom: 1px solid #f1f1f1; }
    .contato-email:last-child { border-bottom: 0; }
    .lista-anexos li { display: flex; justify-content: space-between; align-items: center; gap: .5rem; padding: .25rem 0; }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <h1>Enviar Email Personalizado</h1>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-enviar-email-personalizado', 'o envio de e-mail personalizado') ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-email" onsubmit="return false" novalidate>
            <div class="row">
                <div class="col-lg-4">
                    <div class="card">
                        <div class="card-body">
                            <div class="form-group">
                                <label for="empresa" class="font-weight-bold">Empresa que envia</label>
                                <select id="empresa" class="form-control"></select>
                                <small class="form-text text-warning d-none" id="aviso_empresa"><i class="fas fa-exclamation-triangle mr-1"></i>Esta empresa não tem o servidor do e-mail do financeiro configurado (Cadastro da empresa).</small>
                            </div>
                            <div class="form-group">
                                <label for="cliente_texto" class="font-weight-bold">Cliente</label>
                                <div class="input-group">
                                    <input type="text" id="cliente_texto" class="form-control" readonly placeholder="Escolha o cliente">
                                    <div class="input-group-append"><button type="button" class="btn btn-light border" id="btnCliente" aria-label="Escolher o cliente"><i class="fas fa-search"></i></button></div>
                                </div>
                            </div>
                            <div class="form-group mb-0">
                                <span class="d-block font-weight-bold mb-1">E-mails do cliente</span>
                                <div id="contatos" class="small text-muted">Escolha o cliente para ver os e-mails do cadastro e dos contatos.</div>
                            </div>
                        </div>
                    </div>
                </div>
                <div class="col-lg-8">
                    <div class="card">
                        <div class="card-body">
                            <div class="form-group">
                                <label for="para" class="font-weight-bold">Para</label>
                                <input type="text" id="para" class="form-control" autocomplete="off" placeholder="e-mails separados por ponto e vírgula">
                            </div>
                            <div class="form-row">
                                <div class="form-group col-md-8">
                                    <label for="modelo" class="font-weight-bold">Modelo</label>
                                    <select id="modelo" class="form-control"><option value="">Sem modelo (escrever a mensagem)</option></select>
                                </div>
                                <div class="form-group col-md-4">
                                    <span class="d-block font-weight-bold mb-1">Formato</span>
                                    <div class="custom-control custom-radio custom-control-inline">
                                        <input type="radio" class="custom-control-input" name="formato" id="formato_M" value="M" checked><label class="custom-control-label" for="formato_M">Texto</label>
                                    </div>
                                    <div class="custom-control custom-radio custom-control-inline">
                                        <input type="radio" class="custom-control-input" name="formato" id="formato_H" value="H"><label class="custom-control-label" for="formato_H">HTML</label>
                                    </div>
                                </div>
                            </div>
                            <div class="form-group">
                                <label for="assunto" class="font-weight-bold">Assunto</label>
                                <input type="text" id="assunto" class="form-control" maxlength="200" autocomplete="off">
                            </div>
                            <div class="form-group">
                                <label for="mensagem" class="font-weight-bold">Mensagem</label>
                                <textarea id="mensagem" class="form-control"></textarea>
                                <small class="form-text text-muted">No formato texto vai a assinatura do e-mail da empresa no fim; no HTML a mensagem vai como está.</small>
                            </div>
                            <div class="form-group mb-0">
                                <div class="d-flex flex-wrap align-items-center justify-content-between" style="gap:.5rem">
                                    <span class="font-weight-bold">Anexos <small class="text-muted font-weight-normal" id="resumo_anexos"></small></span>
                                    <label class="btn btn-light border btn-sm mb-0" for="arquivos"><i class="fas fa-paperclip mr-1"></i>Anexar arquivos</label>
                                    <input type="file" id="arquivos" class="d-none" multiple>
                                </div>
                                <ul class="list-unstyled lista-anexos mb-0 mt-1" id="anexos"></ul>
                            </div>
                        </div>
                        <div class="card-footer d-flex justify-content-end" style="gap:.5rem">
                            <button type="button" class="btn btn-light border" id="btnLimpar"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                            <button type="submit" class="btn btn-primary" id="btnEnviar"><i class="fas fa-paper-plane mr-1"></i> Enviar</button>
                        </div>
                    </div>
                </div>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
