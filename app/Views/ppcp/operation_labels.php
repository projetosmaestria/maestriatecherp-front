<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * PPCP > Etiquetas: etiqueta da ordem de produção (uma por OP, não por etapa) na impressora da célula do usuário.
 * Página única: impressora da célula, leitura do código e, com a OP aberta, os dados dela e a impressão.
 * Lógica em public/dist/js/ppcp/operation_labels.js; o bloco de leitura e os dados da OP usam as classes .ap-* do
 * Apontamento direto (public/dist/css/ppcp_apontamento.css).
 */
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Etiquetas</h1>
                <p>Imprima a etiqueta da ordem de produção na impressora da sua célula de trabalho</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-etiquetas-de-producao', 'a impressão de etiquetas da produção') ?>
                <a href="<?= base_url('ppcp/production_orders') ?>" class="btn btn-outline-secondary" <?= bloqueio_permissao('424.01') ?>>
                    <i class="fas fa-clipboard-list mr-1"></i> Ordens de produção
                </a>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">

        <!-- Impressora da célula do usuário -->
        <div class="alert alert-light border" id="aviso_impressora" role="status">
            <i class="fas fa-print mr-1"></i> <span id="texto_impressora">Consultando a impressora da sua célula...</span>
        </div>

        <!-- Leitura do código -->
        <div class="card ap-leitura">
            <div class="card-body">
                <form id="form_leitura" novalidate onsubmit="return false">
                    <label for="codigo" class="mb-1"><i class="fas fa-qrcode mr-1"></i> Ordem de produção</label>
                    <div class="ap-leitura-linha">
                        <input type="text" id="codigo" class="form-control form-control-lg ap-leitura-campo" autocomplete="off"
                            placeholder="Leia ou digite o código e tecle Enter" aria-describedby="ajuda_leitura">
                        <button type="submit" class="btn btn-primary btn-lg" id="btn_abrir"><i class="fas fa-arrow-right mr-1"></i> Abrir</button>
                        <button type="button" class="btn btn-outline-secondary btn-lg" id="btn_buscar"><i class="fas fa-search mr-1"></i> Buscar</button>
                        <button type="button" class="btn btn-outline-secondary btn-lg" id="btn_limpar" title="Limpar e ler outra ordem" aria-label="Limpar"><i class="fas fa-times"></i><span class="d-sm-none ml-1">Limpar</span></button>
                    </div>
                    <small id="ajuda_leitura" class="ajuda">QR ou número da ordem, ou o código de barras de uma operação dela.</small>
                </form>
            </div>
        </div>

        <div class="d-none" id="secao_ordem">
            <!-- Ordem aberta -->
            <div class="card">
                <div class="card-body">
                    <div class="ap-operacao-topo">
                        <div class="ap-operacao-titulo">
                            <h2 id="op_produto">-</h2>
                            <div class="ap-operacao-sub" id="op_cliente"></div>
                        </div>
                        <a class="btn btn-outline-secondary" id="link_op" href="#" target="_blank" rel="noopener"><i class="fas fa-external-link-alt mr-1"></i> Ver a ordem</a>
                    </div>
                    <dl class="ap-dados mb-0">
                        <div><dt>Ordem de produção</dt><dd id="op_id" class="grid-numero">-</dd></div>
                        <div><dt>Cód. produção</dt><dd id="op_cod" class="grid-numero">-</dd></div>
                        <div><dt>OS</dt><dd id="op_os" class="grid-numero">-</dd></div>
                    </dl>
                </div>
            </div>

            <!-- Impressão -->
            <div class="card">
                <div class="card-header"><h2 class="card-title"><i class="fas fa-tags mr-1"></i> Imprimir etiqueta</h2></div>
                <div class="card-body">
                    <form id="form_imprimir" novalidate onsubmit="return false">
                        <!-- Álbuns da pasta de produção (só quando a ordem tem álbuns no servidor) -->
                        <fieldset id="bloco_albuns" class="form-group d-none">
                            <legend class="h6 mb-1">O que imprimir?</legend>
                            <p class="ajuda mt-0 mb-2" id="resumo_albuns"></p>
                            <div class="custom-control custom-radio mb-2">
                                <input type="radio" class="custom-control-input" id="modo_op" name="modo_impressao" value="op" checked>
                                <label class="custom-control-label" for="modo_op">Uma etiqueta da ordem, sem álbum</label>
                            </div>
                            <div class="custom-control custom-radio mb-2">
                                <input type="radio" class="custom-control-input" id="modo_albuns" name="modo_impressao" value="albuns">
                                <label class="custom-control-label" for="modo_albuns" id="txt_modo_albuns">Uma etiqueta por álbum</label>
                            </div>
                            <div class="custom-control custom-radio mb-2">
                                <input type="radio" class="custom-control-input" id="modo_arquivos" name="modo_impressao" value="arquivos_todos">
                                <label class="custom-control-label" for="modo_arquivos" id="txt_modo_arquivos">Uma etiqueta por arquivo de todos os álbuns</label>
                            </div>
                            <div class="custom-control custom-radio mb-2">
                                <input type="radio" class="custom-control-input" id="modo_album" name="modo_impressao" value="album">
                                <label class="custom-control-label" for="modo_album">Um álbum específico</label>
                            </div>
                            <div id="sub_album" class="ml-4 d-none">
                                <div class="row">
                                    <div class="col-12 col-md-6 col-lg-4 form-group mb-2">
                                        <label for="album">Álbum</label>
                                        <select id="album" class="form-control"></select>
                                    </div>
                                </div>
                                <div class="custom-control custom-radio mb-2">
                                    <input type="radio" class="custom-control-input" id="sub_so_album" name="sub_album" value="album" checked>
                                    <label class="custom-control-label" for="sub_so_album">Só a etiqueta do álbum</label>
                                </div>
                                <div class="custom-control custom-radio mb-2">
                                    <input type="radio" class="custom-control-input" id="sub_arquivos" name="sub_album" value="arquivos_album">
                                    <label class="custom-control-label" for="sub_arquivos" id="txt_sub_arquivos">Uma etiqueta por arquivo do álbum</label>
                                </div>
                            </div>
                        </fieldset>

                        <div class="row">
                            <div class="col-6 col-md-3 form-group">
                                <label for="copias" class="obrigatorio">Cópias de cada</label>
                                <input type="number" id="copias" class="form-control" min="1" max="500" step="1" value="1" inputmode="numeric">
                                <div class="campo-alerta" id="copias_alerta" aria-live="polite"></div>
                            </div>
                            <div class="col-6 col-md-3 form-group" id="grupo_linguagem">
                                <label for="linguagem">Tipo de impressora</label>
                                <select id="linguagem" class="form-control">
                                    <option value="ZPL">Zebra (ZPL)</option>
                                    <option value="ESCPOS">Epson (ESC/POS)</option>
                                    <option value="PPLA">Argox (PPLA)</option>
                                </select>
                            </div>
                        </div>
                        <button type="submit" class="btn btn-primary btn-lg" id="btn_imprimir"><i class="fas fa-print mr-1"></i> <span id="txt_imprimir">Imprimir 1 etiqueta</span></button>
                    </form>
                </div>
            </div>
        </div>

        <!-- Impressões feitas desde que a tela foi aberta -->
        <div class="card d-none" id="card_impressoes">
            <div class="card-header"><h2 class="card-title"><i class="fas fa-history mr-1"></i> Impressões desde que a tela foi aberta</h2></div>
            <ul class="list-group list-group-flush" id="lista_impressoes"></ul>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
