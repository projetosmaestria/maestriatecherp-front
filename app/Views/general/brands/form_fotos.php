<?php
/*
 * Fotos da marca de produto (aba Fotos do cadastro de marcas do SAX desktop, CADPRODMARCAS.pas). Cada ação grava na
 * hora pela API (/marca/:id/fotos), sem depender do Salvar, também na visualização; o JS é o helper comum
 * public/dist/js/helpers/fotos_cadastro.js, chamado por general/brands/form/principal.js.
 * Sem a permissão Alterar (010.03) os botões continuam visíveis e o clique mostra o aviso (data-aviso-fotos).
 */
$nomeFotos = nome_tela_marcas() === 'Marcas' ? 'a marca' : 'a editora / marca';
?>
<div class="card" id="marca_fotos" <?= bloqueio_permissao('010.03', 'data-aviso-fotos') ?>>
    <div class="card-header">
        <a data-toggle="collapse" href="#secao_fotos_marca" role="button" aria-expanded="false" aria-controls="secao_fotos_marca">
            <span>Fotos <span class="badge badge-light ml-1 d-none" id="fotos_marca_qtd"></span> <small class="d-none d-md-inline">· logotipo, catálogo e material de divulgação</small></span>
            <i class="fas fa-angle-down"></i>
        </a>
    </div>
    <div id="secao_fotos_marca" class="collapse">
        <div class="card-body">
            <?php if (($method ?? '') == 'create'): ?>
                <p class="text-muted mb-0"><i class="fas fa-camera mr-1"></i> Salve <?= esc($nomeFotos) ?> para incluir fotos.</p>
            <?php else: ?>
                <p class="ajuda mb-2"><i class="fas fa-bolt mr-1"></i> Incluir, alterar ou remover fotos grava na hora, sem precisar do botão Salvar.</p>
                <p class="ajuda mb-2 d-none" id="fotos_marca_situacao"></p>
                <div class="alert alert-warning py-2 small d-none" id="fotos_marca_aviso"></div>
                <div class="fotos-produto mb-3" id="lista_fotos_marca"><p class="text-muted mb-0">Carregando...</p></div>
                <button type="button" class="btn btn-sm btn-outline-primary" id="btn_incluir_foto_marca" <?= bloqueio_permissao('010.03') ?>><i class="fas fa-camera mr-1"></i> Incluir foto</button>
                <input type="file" id="foto_marca_arquivo" accept="image/jpeg,image/png,image/webp" class="d-none">
                <div class="ajuda mt-1">JPG, PNG ou WEBP até 5 MB. Exige a permissão Alterar (010.03).</div>
            <?php endif ?>
        </div>
    </div>
</div>
