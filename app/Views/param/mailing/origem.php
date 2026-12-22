<?php
/**
 * Filtros das malas diretas de grades e de séries/lotes: linhas do cadastro ou de um documento
 * (helpers/mala_direta/origem.js).
 * @var string $rotulo    rótulo da origem ("Grades de")
 * @var string $busca     texto do campo de busca
 * @var bool   $com_setor mostra o setor do local (séries/lotes)
 * @var bool   $com_tabelas mostra as tabelas de preço das colunas (grades)
 */
?>
<div class="card tn-card-filtros">
    <div class="card-body pb-2">
        <form id="filtros-mala" class="tela-filtros" onsubmit="return false" role="search">
            <div class="form-group">
                <label for="filtro_origem"><?= esc($rotulo) ?></label>
                <select id="filtro_origem" class="form-control"></select>
            </div>
            <div class="form-group filtro-largo grupo-cadastro">
                <label for="filtro_texto">Buscar</label>
                <div class="campo-busca-icone">
                    <i class="fas fa-search" aria-hidden="true"></i>
                    <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="<?= esc($busca, 'attr') ?>">
                </div>
            </div>
            <div class="form-group filtro-largo grupo-documento d-none">
                <label for="filtro_documento_texto" class="obrigatorio" id="rotulo_documento">Documento</label>
                <div class="input-group">
                    <input type="text" id="filtro_documento_texto" class="form-control" autocomplete="off" inputmode="numeric">
                    <input type="hidden" id="filtro_documento">
                    <div class="input-group-append">
                        <button type="button" class="btn btn-outline-secondary" id="btnBuscarDocumento" title="Procurar o documento"><i class="fas fa-search"></i></button>
                    </div>
                </div>
            </div>
            <div class="form-group">
                <label for="filtro_copias">Cópias por linha</label>
                <div class="input-group">
                    <select id="filtro_copias" class="form-control"></select>
                    <input type="number" id="filtro_copias_fixo" class="form-control" min="1" step="1" value="1" style="max-width:5.5rem" aria-label="Número fixo de cópias">
                </div>
            </div>
            <?= view('param/mailing/filtros_botoes') ?>
        </form>

        <div id="painel_mais_filtros" class="border-top pt-3 mt-1 d-none">
            <div class="form-row">
                <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                    <label for="filtro_grupo">Grupo</label>
                    <select id="filtro_grupo" class="form-control"><option value="">Todos</option></select>
                </div>
                <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                    <label for="filtro_subgrupo">Subgrupo</label>
                    <select id="filtro_subgrupo" class="form-control" disabled><option value="">Todos</option></select>
                    <div class="ajuda">Escolha o grupo antes: o código do subgrupo se repete entre grupos.</div>
                </div>
                <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                    <label for="filtro_marca">Marca</label>
                    <select id="filtro_marca" class="form-control"><option value="">Todas</option></select>
                </div>
                <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                    <label for="filtro_ordem">Ordem</label>
                    <select id="filtro_ordem" class="form-control"></select>
                </div>
                <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                    <label for="filtro_situacao">Situação</label>
                    <select id="filtro_situacao" class="form-control"></select>
                </div>
                <div class="form-group col-md-6 col-xl-3 grupo-cadastro">
                    <label for="filtro_indexado">Indexado</label>
                    <select id="filtro_indexado" class="form-control"></select>
                </div>
                <?php if ($com_setor ?? false): ?>
                    <div class="form-group col-md-6 col-xl-3">
                        <label for="filtro_setor">Setor do local</label>
                        <select id="filtro_setor" class="form-control"></select>
                        <div class="ajuda">O local do produto na etiqueta sai deste setor.</div>
                    </div>
                <?php endif; ?>
            </div>
            <?php if ($com_tabelas ?? false): ?>
                <p class="ajuda" id="ajuda_tabelas"></p>
            <?php endif; ?>
        </div>
    </div>
</div>
