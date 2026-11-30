<?php
/*
 * Anexos do produto ("Anexar documentos..." da consulta de produtos do SAX desktop), nas mesmas tabelas que o desktop
 * usa. Cada ação grava na hora pela API (/produto/:id/anexos), sem depender do Salvar, também na visualização; o JS é
 * public/dist/js/general/products/form/anexos.js (iniciarAnexos). Consultar: 009.01; incluir, alterar e remover:
 * 009.03 (Alterar). Sem a permissão os botões continuam visíveis e o clique mostra o aviso (data-aviso-anexos).
 */
$novo = ($method ?? '') == 'create';
?>
<div class="card" id="produto_anexos" <?= bloqueio_permissao('009.03', 'data-aviso-anexos') ?>>
    <div class="card-header">
        <a data-toggle="collapse" href="#secao_anexos" role="button" aria-expanded="false" aria-controls="secao_anexos">
            <span>Anexos <span class="badge badge-light ml-1 d-none" id="anexos_produto_qtd"></span> <small class="d-none d-md-inline">· fichas técnicas, manuais, certificados e fotos de documentos</small></span>
            <i class="fas fa-angle-down"></i>
        </a>
    </div>
    <div id="secao_anexos" class="collapse">
        <div class="card-body">
            <?php if ($novo): ?>
                <p class="text-muted mb-0"><i class="fas fa-paperclip mr-1"></i> Salve o produto para incluir anexos.</p>
            <?php else: ?>
                <p class="ajuda mt-0 mb-2"><i class="fas fa-bolt mr-1"></i> Incluir, alterar ou remover anexos grava na hora, sem precisar do botão Salvar. Os anexos também aparecem no SAX desktop (Anexar documentos).</p>
                <div id="lista_anexos_produto" class="mb-3"><p class="text-muted mb-0">Carregando...</p></div>
                <button type="button" class="btn btn-sm btn-outline-primary" id="btn_incluir_anexo_produto" <?= bloqueio_permissao('009.03') ?>><i class="fas fa-paperclip mr-1"></i> Incluir anexo</button>
                <div class="ajuda mt-1" id="anexos_produto_formatos">PDF, imagens, Word ou Excel até 5 MB. Exige a permissão Alterar (009.03).</div>
            <?php endif ?>
        </div>
    </div>
</div>
