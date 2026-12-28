<?php
/*
 * Fotos do grupo de produtos (aba Fotos do cadastro de grupos do SAX desktop, CadProdGrupos.pas). Cada ação grava na
 * hora pela API (/grupo/:id/fotos), sem depender do Salvar, também na visualização; o JS é o helper comum
 * public/dist/js/helpers/fotos_cadastro.js, chamado por general/groups/form/principal.js.
 * Sem a permissão Alterar (011.03) os botões continuam visíveis e o clique mostra o aviso (data-aviso-fotos).
 */
?>
<div class="card" id="grupo_fotos" <?= bloqueio_permissao('011.03', 'data-aviso-fotos') ?>>
    <div class="card-header">
        <a data-toggle="collapse" href="#secao_fotos_grupo" role="button" aria-expanded="false" aria-controls="secao_fotos_grupo">
            <span>Fotos <span class="badge badge-light ml-1 d-none" id="fotos_grupo_qtd"></span> <small class="d-none d-md-inline">· catálogo e material de divulgação</small></span>
            <i class="fas fa-angle-down"></i>
        </a>
    </div>
    <div id="secao_fotos_grupo" class="collapse">
        <div class="card-body">
            <?php if (($method ?? '') == 'create'): ?>
                <p class="text-muted mb-0"><i class="fas fa-camera mr-1"></i> Salve o grupo para incluir fotos.</p>
            <?php else: ?>
                <p class="ajuda mb-2"><i class="fas fa-bolt mr-1"></i> Incluir, alterar ou remover fotos grava na hora, sem precisar do botão Salvar.</p>
                <p class="ajuda mb-2 d-none" id="fotos_grupo_situacao"></p>
                <div class="alert alert-warning py-2 small d-none" id="fotos_grupo_aviso"></div>
                <div class="fotos-produto mb-3" id="lista_fotos_grupo"><p class="text-muted mb-0">Carregando...</p></div>
                <button type="button" class="btn btn-sm btn-outline-primary" id="btn_incluir_foto_grupo" <?= bloqueio_permissao('011.03') ?>><i class="fas fa-camera mr-1"></i> Incluir foto</button>
                <input type="file" id="foto_grupo_arquivo" accept="image/jpeg,image/png,image/webp" class="d-none">
                <div class="ajuda mt-1">JPG, PNG ou WEBP até 5 MB. Exige a permissão Alterar (011.03).</div>
            <?php endif ?>
        </div>
    </div>
</div>
