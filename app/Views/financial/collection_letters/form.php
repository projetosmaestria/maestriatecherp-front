<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo modelo de carta de cobrança', 'edit' => 'Editar modelo de carta de cobrança', 'view' => 'Modelo de carta de cobrança'][$method] ?? 'Modelo de carta de cobrança';
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?></h1>
            </div>
            <div class="custom-control custom-switch" title="Modelo inativo não aparece para escolha nas regras de cobrança automática nem no envio de cobranças; onde ele já é usado, continua valendo">
                <input type="checkbox" class="custom-control-input" id="ativo" name="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Modelo ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" <?= isset($copiar) ? 'data-copiar="' . esc($copiar) . '"' : '' ?>>
    <div class="container-fluid">
        <form id="form-modelo" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" name="id" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Modelo</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Cobrança 5 dias após o vencimento" <?= $bloqueio ?>>
                                <div class="ajuda">Nome que aparece na escolha do modelo em Cobranças e nas regras de cobrança automática. Não pode repetir na mesma empresa.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="filial" class="obrigatorio">Empresa</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>>
                                    <option value="">Escolha a empresa</option>
                                </select>
                                <div class="ajuda">O modelo só aparece para os títulos desta empresa.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="formato" class="obrigatorio">Formato</label>
                                <select class="form-control" id="formato" <?= $bloqueio ?>>
                                    <option value="EMAIL_HTML">E-mail (HTML)</option>
                                    <option value="WHATSAPP_TEXT">WhatsApp (texto)</option>
                                    <option value="WHATSAPP_OFICIAL">WhatsApp oficial (modelo aprovado)</option>
                                    <option value="WHATSAPP_MODELO_MENSAGEM">WhatsApp - modelo de mensagem</option>
                                </select>
                                <div class="ajuda" id="ajuda_formato"></div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="row">
                <div class="col-12 col-xl-8">
                    <div class="card" id="card_texto">
                        <div class="card-header"><h2 class="card-title" id="titulo_texto">Texto da carta</h2></div>
                        <div class="card-body pb-1">
                            <div class="form-group">
                                <label for="texto" class="obrigatorio" id="rotulo_texto">Texto</label>
                                <textarea class="form-control mc-texto" id="texto" rows="14" spellcheck="true" <?= $bloqueio ?>></textarea>
                                <div class="ajuda" id="ajuda_texto"></div>
                                <div class="campo-alerta d-none" id="alerta_texto"></div>
                            </div>
                        </div>
                    </div>

                    <div class="card d-none" id="card_modelo">
                        <div class="card-header"><h2 class="card-title">Modelo aprovado do MaestriaTech Chat</h2></div>
                        <div class="card-body pb-1">
                            <div class="alert alert-info d-none" id="aviso_xkeychat" role="status"></div>
                            <div class="row">
                                <div class="col-12 col-md-7">
                                    <div class="form-group">
                                        <label for="template_id" class="obrigatorio">Modelo</label>
                                        <div class="input-group">
                                            <select class="form-control" id="template_id" <?= $bloqueio ?>>
                                                <option value="">Escolha o modelo aprovado</option>
                                            </select>
                                            <?php if (!$leitura): ?>
                                                <div class="input-group-append">
                                                    <button type="button" class="btn btn-outline-secondary" id="btn_atualizar_modelos" title="Buscar de novo os modelos e canais no MaestriaTech Chat"><i class="fas fa-sync-alt"></i><span class="sr-only">Atualizar</span></button>
                                                </div>
                                            <?php endif ?>
                                        </div>
                                        <div class="ajuda">Modelos ativos aprovados no MaestriaTech Chat da empresa, do tipo de canal do formato.</div>
                                    </div>
                                </div>
                                <div class="col-12 col-md-5">
                                    <div class="form-group">
                                        <label for="canal_id">Canal</label>
                                        <select class="form-control" id="canal_id" <?= $bloqueio ?>>
                                            <option value="">Canal padrão da integração</option>
                                        </select>
                                        <div class="ajuda">Número que envia a mensagem. Vem do modelo; troque só se o MaestriaTech Chat permitir.</div>
                                    </div>
                                </div>
                            </div>
                            <div class="form-group">
                                <label>Texto do modelo</label>
                                <div class="mc-modelo-texto" id="template_texto">—</div>
                            </div>
                            <div class="form-group">
                                <label>Variáveis do modelo</label>
                                <div class="table-responsive">
                                    <table class="table table-sm mc-tabela-variaveis mb-1">
                                        <thead><tr><th>Variável no MaestriaTech Chat</th><th>Valor (variáveis da carta)</th></tr></thead>
                                        <tbody id="tabela_variaveis"><tr><td colspan="2" class="text-muted">Escolha o modelo.</td></tr></tbody>
                                    </table>
                                </div>
                                <div class="ajuda">Para cada variável do modelo, escreva o valor ou clique numa variável da carta ao lado (ex.: o nome do cliente é »C1[000]).</div>
                            </div>
                            <div class="row">
                                <div class="col-12 col-md-6">
                                    <div class="form-group">
                                        <label for="anexo">Anexo</label>
                                        <select class="form-control" id="anexo" <?= $bloqueio ?>>
                                            <option value="SEM_ANEXO">Sem anexo</option>
                                            <option value="DOCUMENTO_BOLETO">Boleto bancário (PDF)</option>
                                        </select>
                                        <div class="ajuda" id="ajuda_anexo">O boleto vai junto só se o modelo aceitar documento.</div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>

                    <div class="card">
                        <div class="card-header d-flex align-items-center justify-content-between flex-wrap" style="gap:.5rem">
                            <h2 class="card-title mb-0">Prévia com um título fictício</h2>
                            <button type="button" class="btn btn-sm btn-outline-secondary" id="btn_previa"><i class="fas fa-eye mr-1"></i>Atualizar prévia</button>
                        </div>
                        <div class="card-body">
                            <p class="ajuda mt-0">Cliente "Cliente Exemplo Ltda", documento 000123, parcela 2 de R$ 1.250,90 vencida há 5 dias, com dois títulos vencidos e dois a vencer. A empresa é a escolhida acima.</p>
                            <div id="previa" aria-live="polite"><span class="text-muted">Escreva o texto para ver a prévia.</span></div>
                        </div>
                    </div>
                </div>

                <div class="col-12 col-xl-4">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Variáveis da carta</h2></div>
                        <div class="card-body">
                            <p class="ajuda mt-0" id="ajuda_variaveis"><?= $leitura ? 'Marcadores trocados pelos dados do título na hora do envio.' : 'Clique para inserir no texto (ou na variável do modelo em edição). Na hora do envio, cada marcador vira o dado do título.' ?></p>
                            <div class="mc-variaveis" id="painel_variaveis"><span class="text-muted">Carregando…</span></div>
                        </div>
                    </div>
                </div>
            </div>

            <?php if ($method != 'create'): ?>
                <div class="secoes-recolhiveis mt-3">
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_uso" role="button" aria-expanded="false" aria-controls="secao_uso">
                                <span>Uso do modelo <small class="d-none d-md-inline">· regras de cobrança automática e envios</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_uso" class="collapse">
                            <div class="card-body" id="uso_modelo">—</div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                </div>
            <?php endif ?>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('financial/collection_letters') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <a <?= bloqueio_permissao('110.03') ?> href="<?= base_url('financial/collection_letters/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('financial/collection_letters') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
