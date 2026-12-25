<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Tela inicial do Contábil e Escrita (área do contador), no visual das telas iniciais (dist/css/telas_iniciais.css).
// Dados de GET /contabil_area_contador e GET /painel_cbs.
?>
<div class="tela-inicial" <?= bloqueio_permissao('368.01', 'data-aviso-xml') ?> <?= bloqueio_permissao('383.01', 'data-aviso-sped') ?> <?= bloqueio_permissao('163.01', 'data-aviso-competencia') ?> <?= bloqueio_permissao('1064.01', 'data-aviso-cbs') ?> <?= bloqueio_permissao('1076.01', 'data-aviso-guias') ?>>
    <div class="ti-pagina">
        <header class="ti-cabecalho">
            <div class="ti-titulo">
                <h1>Contábil e Escrita</h1>
                <p>Situação do mês, prazos e atalhos para a escrita fiscal e a contabilidade</p>
            </div>
            <div class="ti-cabecalho-acoes">
                <?= botao_ajuda('saxweb-contabil-tela-inicial', 'a tela inicial do Contábil') ?>
                <button type="button" class="btn btn-primary" id="btnPacoteXml" title="Todos os XML do mês num .zip"><i class="fas fa-file-archive mr-1" aria-hidden="true"></i> Pacote do mês</button>
            </div>
        </header>

        <section class="ti-filtros-card" aria-label="Mês e empresa">
            <form id="ti_filtros" class="ti-filtros" onsubmit="return false">
                <div class="ti-campo">
                    <label for="ti_mes">Mês</label>
                    <input type="month" id="ti_mes" class="form-control" min="2000-01" max="2099-12">
                </div>
                <div class="ti-campo ti-campo-empresa">
                    <label for="ti_filial">Empresa</label>
                    <select id="ti_filial" class="form-control"></select>
                </div>
                <button type="button" id="ti_atualizar" class="ti-recalcular" title="Atualizar" aria-label="Atualizar"><i class="fas fa-sync-alt" aria-hidden="true"></i></button>
            </form>
            <div class="ti-resumo" id="ti_resumo" aria-live="polite"></div>
        </section>

        <div id="ti_aviso" class="alert alert-warning ti-aviso d-none" role="alert"></div>

        <div id="ti_painel">
            <div class="ti-linha">
                <section class="ti-card ti-card-largo">
                    <div class="ti-card-cabecalho"><h2>Situação do mês <small id="ti_situacao_mes"></small></h2></div>
                    <div id="ti_situacao"></div>
                </section>
                <section class="ti-card ti-card-estreito">
                    <div class="ti-card-cabecalho"><h2>Prazos <small id="ti_prazos_mes"></small></h2></div>
                    <div id="ti_prazos"></div>
                </section>
            </div>
            <section class="ti-card">
                <div class="ti-card-cabecalho"><h2>Documentos emitidos <small>· por modelo, pela data de emissão</small></h2></div>
                <div class="table-responsive" id="ti_documentos"></div>
            </section>
        </div>

        <?php foreach ($atalhos as $secao => $itens): ?>
        <section class="ti-acoes" aria-label="<?= esc($secao, 'attr') ?>">
            <h2 class="ti-bloco mb-0"><?= esc($secao) ?></h2>
            <nav class="ti-atalhos" aria-label="Atalhos: <?= esc($secao, 'attr') ?>">
                <?php foreach ($itens as [$rota, $titulo, $descricao, $icone, $permissao]): ?>
                <a <?= bloqueio_permissao($permissao) ?> href="<?= base_url($rota) ?>" class="ti-atalho">
                    <i class="fas <?= esc($icone) ?>" aria-hidden="true"></i>
                    <span class="ti-atalho-texto"><strong><?= esc($titulo) ?></strong><small><?= esc($descricao) ?></small></span>
                    <?php if (!has_permission($permissao)): ?><i class="fas fa-lock ti-cadeado" title="Sem permissão" aria-label="Sem permissão"></i><?php endif ?>
                </a>
                <?php endforeach ?>
            </nav>
        </section>
        <?php endforeach ?>

        <p class="ti-rodape">Os prazos federais seguem a regra geral, com os feriados nacionais. Os do ICMS usam o dia informado nos parâmetros da empresa. Confira sempre a agenda oficial da Receita e do estado.</p>
    </div>
</div>

<?= $this->endSection() ?>
