<?php
/*
 * Fotos, anexos e produtos que o cliente possui (abas Fotos e Anexos do cadastro de clientes do SAX desktop e
 * CadProdClie.pas). Cada ação grava na hora pela API (/cliente/:id/fotos, /anexos e /produtos_possui), sem depender
 * do Salvar; o JS é public/dist/js/general/clients/form/arquivos.js (iniciarArquivos).
 * Sem permissão os botões continuam visíveis e o clique mostra o aviso (data-sem-permissao / data-aviso-*).
 */
$novo = ($method ?? '') == 'create';
?>
<div class="secoes-recolhiveis mb-3" id="cliente_arquivos"
    <?= bloqueio_permissao('001.03', 'data-aviso-fotos') ?>
    <?= bloqueio_permissao('001.34', 'data-aviso-anexos') ?>
    <?= bloqueio_permissao('001.13', 'data-aviso-produtos') ?>>
    <?php if ($novo): ?>
        <div class="card">
            <div class="card-body py-3">
                <p class="text-muted mb-0"><i class="fas fa-paperclip mr-1"></i> Salve o cliente para incluir fotos, anexos e produtos que o cliente possui.</p>
            </div>
        </div>
    <?php else: ?>
        <!-- Fotos -->
        <div class="card">
            <div class="card-header">
                <a data-toggle="collapse" href="#secao_fotos_cliente" role="button" aria-expanded="false" aria-controls="secao_fotos_cliente">
                    <span>Fotos <span class="badge badge-light ml-1 d-none" id="fotos_cliente_qtd"></span> <small class="d-none d-md-inline">· fachada, documentos fotografados, local de entrega</small></span>
                    <i class="fas fa-angle-down"></i>
                </a>
            </div>
            <div id="secao_fotos_cliente" class="collapse">
                <div class="card-body">
                    <p class="ajuda mb-2"><i class="fas fa-bolt mr-1"></i> Incluir, alterar ou remover fotos grava na hora, sem precisar do botão Salvar.</p>
                    <p class="ajuda mb-2 d-none" id="fotos_cliente_situacao"></p>
                    <div class="alert alert-warning py-2 small d-none" id="fotos_cliente_aviso"></div>
                    <div class="fotos-produto mb-3" id="lista_fotos_cliente"><p class="text-muted mb-0">Carregando...</p></div>
                    <button type="button" class="btn btn-sm btn-outline-primary" id="btn_incluir_foto_cliente" <?= bloqueio_permissao('001.03') ?>><i class="fas fa-camera mr-1"></i> Incluir foto</button>
                    <input type="file" id="foto_cliente_arquivo" accept="image/jpeg,image/png,image/webp" class="d-none">
                    <div class="ajuda mt-1">JPG, PNG ou WEBP até 5 MB. Exige a permissão Alterar (001.03).</div>
                </div>
            </div>
        </div>

        <!-- Anexos -->
        <div class="card">
            <div class="card-header">
                <a data-toggle="collapse" href="#secao_anexos_cliente" role="button" aria-expanded="false" aria-controls="secao_anexos_cliente">
                    <span>Anexos <span class="badge badge-light ml-1 d-none" id="anexos_cliente_qtd"></span> <small class="d-none d-md-inline">· contratos, documentos e fichas do cliente</small></span>
                    <i class="fas fa-angle-down"></i>
                </a>
            </div>
            <div id="secao_anexos_cliente" class="collapse">
                <div class="card-body">
                    <p class="ajuda mb-2"><i class="fas fa-bolt mr-1"></i> Incluir, alterar ou remover anexos grava na hora, sem precisar do botão Salvar.</p>
                    <div id="lista_anexos_cliente" class="mb-3"><p class="text-muted mb-0">Carregando...</p></div>
                    <button type="button" class="btn btn-sm btn-outline-primary" id="btn_incluir_anexo_cliente" <?= bloqueio_permissao('001.34') ?>><i class="fas fa-paperclip mr-1"></i> Incluir anexo</button>
                    <div class="ajuda mt-1" id="anexos_cliente_formatos">PDF, imagens, Word ou Excel até 5 MB. Exige a permissão Alterar/Atualizar Anexos (001.34).</div>
                </div>
            </div>
        </div>

        <!-- Produtos que o cliente possui -->
        <div class="card">
            <div class="card-header">
                <a data-toggle="collapse" href="#secao_produtos_possui" role="button" aria-expanded="false" aria-controls="secao_produtos_possui">
                    <span>Produtos que o cliente possui <span class="badge badge-light ml-1 d-none" id="produtos_possui_qtd"></span> <small class="d-none d-md-inline">· equipamentos do cliente, com série e patrimônio</small></span>
                    <i class="fas fa-angle-down"></i>
                </a>
            </div>
            <div id="secao_produtos_possui" class="collapse">
                <div class="card-body">
                    <p class="ajuda mb-2"><i class="fas fa-bolt mr-1"></i> Incluir, alterar ou excluir produtos grava na hora, sem precisar do botão Salvar.</p>
                    <div id="lista_produtos_possui" class="mb-3"><p class="text-muted mb-0">Carregando...</p></div>
                    <button type="button" class="btn btn-sm btn-outline-primary" id="btn_incluir_produto_possui" <?= bloqueio_permissao('001.13') ?>><i class="fas fa-plus mr-1"></i> Incluir produto</button>
                    <div class="ajuda mt-1">Exige a permissão Produtos que o cliente possui (001.13).</div>
                </div>
            </div>
        </div>
    <?php endif ?>
</div>
