<?php
/*
 * Árvore de permissões de acesso (módulos > menus > funções), com busca.
 * Preenchida por render_permissoes() de public/dist/js/general/collaborators/utils/permissions.js,
 * que usa os ids abaixo. Estilos em public/dist/css/telas.css (.arvore-permissoes).
 */
?>
<div class="arvore-permissoes" id="arvore_permissoes">
    <div id="perm-loading" class="perm-loading">
        <i class="fas fa-spinner fa-spin fa-2x"></i>
        <p class="mt-2 mb-0">Carregando permissões...</p>
    </div>

    <div id="perm-container" style="display:none">
        <div class="px-3 pt-3">
            <div class="campo-busca-icone" style="max-width:420px">
                <i class="fas fa-search" aria-hidden="true"></i>
                <input type="search" id="input-busca-permissoes" class="form-control" autocomplete="off" placeholder="Buscar permissão ou módulo">
            </div>
        </div>

        <ul class="nav nav-pills nav-modulos px-3 pt-3" id="modulos-tabs" role="tablist"></ul>

        <div class="row no-gutters mt-2">
            <div class="col-md-5 arvore-coluna">
                <div class="tab-content" id="modulos-content"></div>
            </div>
            <div class="col-md-7 arvore-coluna">
                <div class="p-3" id="painel-detalhe">
                    <div class="perm-detalhe-vazio">
                        <i class="fas fa-hand-pointer"></i>
                        <p class="mb-0">Escolha um item na árvore para ver as permissões</p>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>
