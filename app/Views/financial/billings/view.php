<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Faturamento <small class="text-muted" id="titulo_nota">nº …</small></h1>
                <small class="text-muted" id="subtitulo_nota"></small>
            </div>
            <div class="tela-acoes" id="selos_nota"></div>
        </div>
    </div>
</div>

<?php
// Avisos das ações montadas no JS (itens, Mais ações): sem a permissão o botão aparece e o clique mostra o aviso
$avisosAcoes = [
    'correios' => '433.20',
    'precode' => '433.01',
    'aprovar' => '115.16', 'fotos' => '032.01', 'transmitir' => '033.20', 'cancelar' => '033.03', 'xml' => '033.20', 'xml-cancelamento' => '033.20', 'email' => '033.20',
    'pagar' => '115.01', 'vendedor-alterar' => '033.06', 'vendedor-excluir' => '033.13', 'chave' => '033.07',
    'imprimir' => '033.02', 'declaracao' => '033.18', 'remessa' => '033.02', 'envio' => '033.02', 'email-faturamento' => '033.20',
    'tributos' => '033.19', 'tributos-espelho' => '033.35', 'gnre-gerar' => '033.34', 'gnre-alterar' => '033.40', 'gnre-transmitir' => '033.37', 'gnre-consultar' => '033.39', 'gnre-imprimir' => '033.38', 'impostos-xml' => '033.44', 'exportar-fiscais' => '033.05',
    'cfop-produto' => '033.15', 'cfop-servico' => '033.16', 'custo' => '033.16',
];
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigos) => bloqueio_permissao($codigos, 'data-aviso-' . $acao), array_keys($avisosAcoes), $avisosAcoes)));
if (!(has_permission('112.01') || has_permission('033.11'))) $atributosAvisos .= ' ' . bloqueio_permissao('033.11', 'data-aviso-etiquetas');
?>
<div class="content tela" data-tipo="" data-correios-empresas="<?= implode(',', \App\Controllers\Param\Integracoes::empresasCom('correios')) ?>" data-precode-empresas="<?= implode(',', \App\Controllers\Param\Integracoes::empresasCom('precode')) ?>" <?= $atributosAvisos ?>>
    <div class="container-fluid">
        <input type="hidden" id="id" value="<?= esc($id) ?>">

        <div id="carregando_nota" class="text-center text-muted py-5"><span class="spinner-border spinner-border-sm mr-2"></span>Carregando o faturamento...</div>

        <div id="conteudo_nota" class="d-none">
            <!-- Cabeçalho da nota -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Dados da nota</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label id="rotulo_pessoa">Fornecedor</label>
                                <div class="grid-titulo" id="pessoa_nome"></div>
                                <div class="grid-subtitulo" id="pessoa_detalhes"></div>
                                <div class="mt-1 d-none" id="pessoa_pix">
                                    <span class="grid-subtitulo">Chave PIX:</span> <span class="grid-numero" id="pessoa_pix_texto"></span>
                                </div>
                            </div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group"><label>Empresa</label><div id="nota_empresa"></div></div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group"><label>Série / número</label><div class="grid-numero" id="nota_serie"></div></div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-2">
                            <div class="form-group"><label>Data de entrada/saída</label><div class="grid-numero" id="nota_data"></div></div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-3">
                            <div class="form-group"><label>Transação</label><div id="nota_transacao"></div></div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-3">
                            <div class="form-group"><label>Emissão</label><div class="grid-numero" id="nota_emissao"></div></div>
                        </div>
                        <div class="col-6 col-md-3 col-lg-3">
                            <div class="form-group"><label>Situação da NF-e</label><div id="nota_situacao"></div></div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group"><label>Total da nota</label><div class="grid-titulo grid-numero" id="nota_total"></div></div>
                        </div>
                        <div class="col-12" id="bloco_observacoes">
                            <div class="form-group"><label>Observações</label><div id="nota_observacoes" style="white-space: pre-wrap"></div></div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- Itens -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">Itens <small class="text-muted" id="itens_total"></small></h2></div>
                <div class="card-body p-0">
                    <div class="table-responsive">
                        <table class="table grid-padrao mb-0" id="tabela_itens">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Produto</th>
                                    <th class="d-none d-md-table-cell">CFOP</th>
                                    <th class="text-right">Qtde.</th>
                                    <th class="text-right d-none d-sm-table-cell">Unitário</th>
                                    <th class="text-right d-none d-md-table-cell">Desconto</th>
                                    <th class="text-right">Total</th>
                                    <th class="text-right"><span class="sr-only">Ações do item</span></th>
                                </tr>
                            </thead>
                            <tbody></tbody>
                        </table>
                    </div>
                    <div class="alert alert-light border small m-2 d-none" id="aviso_lotes"></div>
                </div>
            </div>

            <!-- Serviços -->
            <div class="card d-none" id="card_servicos">
                <div class="card-header"><h2 class="card-title">Serviços <small class="text-muted" id="servicos_total"></small></h2></div>
                <div class="card-body p-0">
                    <div class="table-responsive">
                        <table class="table grid-padrao mb-0" id="tabela_servicos">
                            <thead>
                                <tr>
                                    <th>#</th>
                                    <th>Serviço</th>
                                    <th class="d-none d-md-table-cell">CFOP</th>
                                    <th class="text-right">Qtde.</th>
                                    <th class="text-right d-none d-sm-table-cell">Unitário</th>
                                    <th class="text-right">Total</th>
                                    <th class="text-right"><span class="sr-only">Ações do serviço</span></th>
                                </tr>
                            </thead>
                            <tbody></tbody>
                        </table>
                    </div>
                </div>
            </div>

            <div class="row">
                <!-- Tributos / resumo -->
                <div class="col-12 col-lg-4">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title">Resumo e tributos</h2></div>
                        <div class="card-body p-0">
                            <table class="table table-sm mb-0" id="tabela_resumo"><tbody></tbody></table>
                        </div>
                    </div>
                </div>

                <!-- Parcelas -->
                <div class="col-12 col-lg-8">
                    <div class="card">
                        <div class="card-header"><h2 class="card-title" id="titulo_parcelas">Parcelas</h2></div>
                        <div class="card-body" id="lista_parcelas"></div>
                    </div>
                </div>
            </div>

            <!-- Fotos enviadas pelo aplicativo -->
            <div class="card">
                <div class="card-header d-flex flex-wrap align-items-center justify-content-between">
                    <h2 class="card-title mb-0">Fotos <small class="text-muted" id="fotos_total"></small></h2>
                    <div class="ml-auto">
                        <label class="btn btn-sm btn-outline-primary mb-0" id="btn_adicionar_fotos" for="arquivo_fotos">
                            <i class="fas fa-camera mr-1"></i> Adicionar fotos
                        </label>
                        <input type="file" id="arquivo_fotos" accept="image/jpeg,image/png" multiple hidden>
                    </div>
                </div>
                <div class="card-body">
                    <p class="ajuda mt-0 mb-2">Fotos tiradas no aplicativo ao lançar a nota (nota, mercadoria, canhoto). Clique para ampliar. JPG ou PNG de até 10 MB.</p>
                    <div class="fotos-produto" id="galeria_fotos"></div>
                    <p class="text-muted mb-0 d-none" id="fotos_vazio">Nenhuma foto enviada para este faturamento.</p>
                </div>
            </div>

            <!-- Documento fiscal eletrônico pelo SysNF (NF-e, NFC-e ou NFS-e): só aparece quando a empresa emite esse documento pelo SysNF -->
            <div class="card mt-3 d-none" id="card_sysnf">
                <div class="card-header d-flex align-items-center flex-wrap" style="gap:.5rem">
                    <h2 class="card-title mb-0"><span id="sysnf_nome">Documento fiscal</span> <small class="text-muted">· emissão pelo SysNF</small></h2>
                    <span class="ml-auto" id="sysnf_selos"></span>
                </div>
                <div class="card-body">
                    <dl class="row mb-2" id="sysnf_dados"></dl>
                    <div class="alert alert-warning d-none" id="sysnf_alerta" role="alert"></div>
                    <div class="d-flex flex-wrap" style="gap:.5rem" id="sysnf_acoes">
                        <button type="button" class="btn btn-sm btn-outline-secondary" data-sysnf="previa" <?= bloqueio_permissao('033.20') ?>><i class="fas fa-clipboard-check mr-1"></i> Conferir o cadastro</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary" data-sysnf="consultar" <?= bloqueio_permissao('033.20') ?>><i class="fas fa-sync-alt mr-1"></i> Consultar na SEFAZ</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary" data-sysnf="sefaz" <?= bloqueio_permissao('033.20') ?>><i class="fas fa-satellite-dish mr-1"></i> Situação da SEFAZ</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary" data-sysnf="pdf" <?= bloqueio_permissao('033.20') ?>><i class="fas fa-print mr-1"></i> <span id="sysnf_rotulo_pdf">Imprimir</span></button>
                        <button type="button" class="btn btn-sm btn-outline-secondary" data-sysnf="xml" <?= bloqueio_permissao('033.20') ?>><i class="fas fa-file-code mr-1"></i> Baixar XML</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary" data-sysnf="email" <?= bloqueio_permissao('033.20') ?>><i class="fas fa-envelope mr-1"></i> Enviar por e-mail</button>
                        <button type="button" class="btn btn-sm btn-outline-secondary" data-sysnf="cce" <?= bloqueio_permissao('033.20') ?>><i class="fas fa-edit mr-1"></i> Carta de correção</button>
                        <button type="button" class="btn btn-sm btn-outline-danger" data-sysnf="cancelar" <?= bloqueio_permissao('033.03') ?>><i class="fas fa-ban mr-1"></i> Cancelar</button>
                    </div>
                    <p class="ajuda mt-2 mb-0">Para emitir use o botão "Transmitir" no rodapé. A emissão trava a nota até o SysNF responder; se a resposta não vier, a nota fica "Pendente" e só a consulta à SEFAZ resolve (nunca é reenviada sozinha).</p>
                </div>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <!-- Confirmações por WhatsApp -->
                <div class="card d-none" id="card_whatsapp">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_whatsapp" role="button" aria-expanded="false" aria-controls="secao_whatsapp">
                            <span>Confirmação pelo WhatsApp <small class="d-none d-md-inline">· mensagens enviadas ao fornecedor e respostas</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_whatsapp" class="collapse">
                        <div class="card-body" id="lista_whatsapp"></div>
                    </div>
                </div>
                <?= $this->include('includes/historico_alteracoes') ?>
            </div>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('financial/billings') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
            <!-- Etiquetas da nota: 112.01 ou 033.11 -->
            <button type="button" class="btn btn-outline-secondary" id="btn_etiquetas" <?= has_permission('112.01') || has_permission('033.11') ? '' : bloqueio_permissao('033.11') ?>>
                <i class="fas fa-tags mr-1"></i> Etiquetas
            </button>
            <div class="btn-group dropup">
                <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false" id="btn_mais_acoes">
                    <i class="fas fa-ellipsis-h mr-1"></i> Mais ações
                </button>
                <div class="dropdown-menu dropdown-menu-right menu-acoes-registro" id="menu_mais_acoes"></div>
            </div>
            <button type="button" class="btn btn-primary d-none" id="btn_transmitir" data-toggle="modal" data-target="#modal-transmitir" <?= bloqueio_permissao('033.20') ?>>
                <i class="fas fa-paper-plane mr-1"></i> Transmitir NF-e
            </button>
        </div>
    </div>
</div>

<!-- Foto ampliada -->
<div class="modal fade" id="modal-foto" tabindex="-1" role="dialog" aria-labelledby="modal_foto_titulo" aria-hidden="true">
    <div class="modal-dialog modal-xl modal-dialog-centered" role="document">
        <div class="modal-content">
            <div class="modal-header">
                <h5 class="modal-title text-truncate" id="modal_foto_titulo">Foto</h5>
                <button type="button" class="close" data-dismiss="modal" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
            </div>
            <div class="modal-body text-center p-2 bg-light">
                <img id="modal_foto_imagem" src="" alt="" class="img-fluid" style="max-height: 75vh">
                <div class="grid-subtitulo mt-2" id="modal_foto_detalhes"></div>
                <div class="small mt-1" id="modal_foto_exif" aria-live="polite"></div>
            </div>
            <div class="modal-footer justify-content-between">
                <div>
                    <button type="button" class="btn btn-outline-secondary" id="modal_foto_anterior" title="Foto anterior"><i class="fas fa-chevron-left"></i></button>
                    <button type="button" class="btn btn-outline-secondary" id="modal_foto_proxima" title="Próxima foto"><i class="fas fa-chevron-right"></i></button>
                </div>
                <div>
                    <button type="button" class="btn btn-outline-danger" id="modal_foto_remover"><i class="fas fa-trash-alt mr-1"></i> Remover</button>
                    <button type="button" class="btn btn-primary" id="modal_foto_baixar"><i class="fas fa-download mr-1"></i> Baixar</button>
                </div>
            </div>
        </div>
    </div>
</div>

<?= $this->include('includes/modals/transmitir') ?>

<?= $this->endSection() ?>
