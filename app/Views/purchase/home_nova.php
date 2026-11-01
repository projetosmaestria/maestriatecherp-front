<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Tela inicial de Compras no visual aprovado para Vendas (dist/css/telas_iniciais.css, escopado em .tela-inicial).
// A tela anterior (cards de lote de montagem) segue em purchase/home/anterior.
?>
<div class="tela-inicial">
    <div class="ti-pagina">
        <header class="ti-cabecalho">
            <div class="ti-titulo">
                <h1>Compras e estoque</h1>
                <p>Orçamentos de compra, estoque, preços e lotes de montagem</p>
            </div>
            <div class="ti-cabecalho-acoes">
                <?= botao_ajuda('saxweb-tela-inicial-de-compras', 'a tela inicial de Compras') ?>
            </div>
        </header>

        <section class="ti-acoes" aria-label="Ações de compras">
            <div class="ti-criar">
                <a <?= bloqueio_permissao('027.02') ?> href="<?= base_url('purchase/purchase_quotes/create') ?>" class="ti-botao-criar"><i class="fas fa-plus" aria-hidden="true"></i>Novo orçamento de compra</a>
                <a <?= bloqueio_permissao('063.02') ?> href="<?= base_url('purchase/assembly_batch/create') ?>" class="ti-botao-criar"><i class="fas fa-plus" aria-hidden="true"></i>Novo lote de montagem</a>
            </div>
            <nav class="ti-atalhos" aria-label="Atalhos de compras">
                <?php foreach ($atalhos as [$rota, $titulo, $detalhe, $icone, $codigo]): ?>
                <a <?= bloqueio_permissao($codigo) ?> href="<?= base_url($rota) ?>" class="ti-atalho">
                    <i class="fas <?= esc($icone) ?>" aria-hidden="true"></i>
                    <span class="ti-atalho-texto"><strong><?= esc($titulo) ?></strong><small><?= esc($detalhe) ?></small></span>
                    <?php if (!has_permission($codigo)): ?><i class="fas fa-lock ti-cadeado" title="Sem permissão" aria-label="Sem permissão"></i><?php endif ?>
                </a>
                <?php endforeach ?>
            </nav>
        </section>

        <section class="ti-filtros-card" aria-label="Filtros do painel">
            <form id="tc_filtros" class="ti-filtros" onsubmit="return false">
                <div class="ti-campo ti-campo-segmentos">
                    <span class="ti-rotulo" id="tc_rotulo_periodo">Lançados em</span>
                    <div class="ti-segmentos" role="group" aria-labelledby="tc_rotulo_periodo">
                        <button type="button" class="ti-segmento tc-periodo" data-periodo="mes" aria-pressed="true">Este mês</button>
                        <button type="button" class="ti-segmento tc-periodo" data-periodo="mes_anterior" aria-pressed="false">Mês anterior</button>
                        <button type="button" class="ti-segmento tc-periodo" data-periodo="ano" aria-pressed="false">Este ano</button>
                    </div>
                </div>
                <div class="ti-campo ti-campo-empresa">
                    <label for="tc_filial">Empresa</label>
                    <select id="tc_filial" class="form-control"><option value="">Todas as minhas</option></select>
                </div>
                <button type="button" id="tc_atualizar" class="ti-recalcular" title="Recalcular agora (os números já atualizam ao trocar um filtro)" aria-label="Recalcular agora"><i class="fas fa-sync-alt" aria-hidden="true"></i></button>
            </form>
            <div class="ti-resumo" id="tc_resumo" aria-live="polite"></div>
        </section>

        <div id="tc_sem_acesso" class="alert alert-warning ti-aviso d-none" role="alert"></div>

        <div id="tc_painel">
            <h2 class="ti-bloco">Posição de hoje <small>· orçamentos de compra, qualquer que seja a data</small></h2>
            <div class="ti-kpis" id="tc_kpis_hoje"></div>

            <h2 class="ti-bloco">Lançados no período <small id="tc_periodo_texto"></small></h2>
            <div class="ti-kpis" id="tc_kpis_periodo"></div>

            <section class="ti-card">
                <div class="ti-card-cabecalho"><h2>Orçamentos de compra lançados por mês <small>· 12 meses até o fim do período</small></h2></div>
                <div class="ti-card-corpo">
                    <p class="ti-grafico-rotulo"><span class="ti-legenda ti-legenda-atual"></span>Valor lançado</p>
                    <div class="ti-grafico-meio"><canvas id="tc_grafico_valor" role="img" aria-label="Valor dos orçamentos de compra lançados por mês"></canvas></div>
                    <p class="ti-grafico-rotulo mt-2"><span class="ti-legenda ti-legenda-notas"></span>Orçamentos</p>
                    <div class="ti-grafico-notas"><canvas id="tc_grafico_qtd" role="img" aria-label="Quantidade de orçamentos de compra lançados por mês"></canvas></div>
                </div>
            </section>

            <section class="ti-card">
                <div class="ti-card-cabecalho"><h2>Para acompanhar</h2></div>
                <div class="ti-card-corpo"><div class="ti-hoje" id="tc_acompanhar"></div></div>
            </section>

            <p class="ti-rodape">Posição de hoje: todos os orçamentos de compra na situação, de qualquer data. Lançados no período: pela data de cadastro do orçamento, em qualquer situação; aprovados: os lançados no período que já estão aprovados, aprovados parcialmente, faturados parcialmente ou finalizados. Cada indicador do período é comparado com o mesmo período do mês anterior (ex.: 01/11 a 05/11 com 01/10 a 05/10; "Este ano" com o mesmo trecho do ano anterior); sem movimento no período de comparação aparece "sem base", e nos três primeiros dias do período em andamento aparece só o valor de comparação, sem percentual. Só entram as empresas liberadas para você e os fornecedores da sua lista.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
