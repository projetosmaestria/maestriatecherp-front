<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Tela inicial de Vendas (sales/home e sales/dashboard) e, com $crm, o Dashboard de vendas do CRM e BI
// (crm/sales_dashboard: só o painel, sem as ações de vendas, como na tela anterior). Mesmos dados, permissões e
// bloqueios da tela anterior (sales/dashboard.php, backup em sales/home/anterior); o visual fica todo em
// dist/css/vendas_home_nova.css, escopado em .vendas-nova.
$crm = !empty($crm);
$atalhos = [
    ['019.03', 'general/sales', 'fa-shopping-cart', 'Pedidos', 'Consultar e acompanhar'],
    ['017.03', 'general/quotes', 'fa-file-alt', 'Orçamentos', 'Em aberto, aprovados e vencidos'],
    ['017.04', 'general/work_orders', 'fa-tools', 'Ordens de serviço', 'Execução e término'],
    ['001.01', 'general/clients', 'fa-users', 'Clientes', 'Cadastro e prévia do cliente'],
    ['721.01', 'sales/dashboard_sellers', 'fa-chart-bar', 'Dashboard vendedores', 'Metas e resultados por vendedor'],
];
?>
<div class="vendas-nova">
    <div class="vn-pagina">
        <header class="vn-cabecalho">
            <div class="vn-titulo">
                <h1><?= $crm ? 'Dashboard de vendas' : 'Vendas' ?></h1>
                <p>Visão comercial · faturamento das notas emitidas</p>
            </div>
            <div class="vn-cabecalho-acoes">
                <?= botao_ajuda('saxweb-tela-inicial-de-vendas', 'a tela inicial de Vendas') ?>
            </div>
        </header>

        <?php if (!$crm): // No CRM e BI só o painel, sem as ações e atalhos de vendas ?>
        <section class="vn-acoes" aria-label="Ações de vendas">
            <div class="vn-criar">
                <a <?= bloqueio_permissao('017.05') ?> href="<?= base_url('sales/budget') ?>" class="vn-botao-criar"><i class="fas fa-plus" aria-hidden="true"></i>Novo orçamento</a>
                <a <?= bloqueio_permissao('017.05') ?> href="<?= base_url('sales/budget?tipo=3') ?>" class="vn-botao-criar"><i class="fas fa-plus" aria-hidden="true"></i>Nova OS</a>
                <a <?= bloqueio_permissao(['017.05', '017.11']) ?> href="<?= base_url('sales/budget') ?>" class="vn-botao-criar" title="Lance os itens e use Salvar e finalizar"><i class="fas fa-plus" aria-hidden="true"></i>Novo pedido</a>
            </div>
            <nav class="vn-atalhos" aria-label="Atalhos de vendas">
                <?php foreach ($atalhos as [$codigo, $link, $icone, $titulo, $detalhe]): ?>
                <a <?= bloqueio_permissao($codigo) ?> href="<?= base_url($link) ?>" class="vn-atalho">
                    <i class="fas <?= $icone ?>" aria-hidden="true"></i>
                    <span class="vn-atalho-texto"><strong><?= $titulo ?></strong><small><?= $detalhe ?></small></span>
                    <?php if (!has_permission($codigo)): ?><i class="fas fa-lock vn-cadeado" title="Sem permissão" aria-label="Sem permissão"></i><?php endif ?>
                </a>
                <?php endforeach ?>
            </nav>
        </section>
        <?php endif ?>

        <section class="vn-filtros-card" aria-label="Filtros do painel">
            <form id="pv-filtros" class="vn-filtros" onsubmit="return false">
                <div class="vn-campo">
                    <label for="pv_periodo">Período</label>
                    <select id="pv_periodo" class="form-control" <?= bloqueio_permissao('394.05', 'data-sem-permissao-periodo') ?>>
                        <option value="mes">Este mês</option>
                        <option value="mes_anterior">Mês anterior</option>
                        <option value="ano">Este ano</option>
                        <option value="personalizado">Personalizado…</option>
                    </select>
                </div>
                <div class="vn-campo vn-datas d-none" id="pv_datas">
                    <label for="pv_data_inicial">De / até</label>
                    <div class="vn-datas-campos">
                        <input type="date" id="pv_data_inicial" class="form-control" aria-label="Data inicial">
                        <input type="date" id="pv_data_final" class="form-control" aria-label="Data final">
                    </div>
                </div>
                <div class="vn-campo">
                    <label for="pv_filial">Empresa</label>
                    <select id="pv_filial" class="form-control"><option value="">Todas as minhas</option></select>
                </div>
                <div class="vn-campo vn-campo-escopo">
                    <span class="vn-rotulo" id="pv_rotulo_escopo">Vendas de</span>
                    <div class="vn-segmentos" role="group" aria-labelledby="pv_rotulo_escopo">
                        <button type="button" class="vn-segmento pv-escopo-btn" data-escopo="minhas" aria-pressed="false">Minhas vendas</button>
                        <button type="button" class="vn-segmento pv-escopo-btn" data-escopo="departamento" aria-pressed="false" <?= bloqueio_permissao(['394.02'], 'data-aviso') ?>>Meu departamento</button>
                        <button type="button" class="vn-segmento pv-escopo-btn" data-escopo="todos" aria-pressed="false" <?= bloqueio_permissao('394.03', 'data-aviso') ?>>Todos os vendedores</button>
                    </div>
                </div>
                <div class="vn-campo vn-campo-base">
                    <span class="vn-rotulo" id="pv_rotulo_base">Indicadores de</span>
                    <div class="vn-segmentos" role="group" aria-labelledby="pv_rotulo_base">
                        <button type="button" class="vn-segmento pv-base-btn" data-base="tudo" aria-pressed="true" title="Total das notas: produtos, serviços, frete e impostos">Tudo</button>
                        <button type="button" class="vn-segmento pv-base-btn" data-base="produtos" aria-pressed="false" title="Só os itens de produto das notas, com o desconto do item, sem serviços, frete e impostos">Só produtos</button>
                    </div>
                </div>
                <button type="button" id="pv_atualizar" class="vn-recalcular" title="Recalcular agora (os números já atualizam ao trocar um filtro)" aria-label="Recalcular agora"><i class="fas fa-sync-alt" aria-hidden="true"></i></button>
            </form>
            <div class="vn-resumo" id="pv_resumo" aria-live="polite"></div>
        </section>

        <div id="pv_sem_acesso" class="alert alert-warning d-none" role="alert"></div>

        <div id="pv_painel">
            <div class="vn-kpis" id="pv_kpis"></div>

            <div class="vn-linha">
                <section class="vn-card vn-card-largo">
                    <div class="vn-card-cabecalho">
                        <h2>Evolução do faturamento</h2>
                        <div class="vn-segmentos vn-segmentos-pequenos" role="group" aria-label="Agrupar por">
                            <button type="button" class="vn-segmento pv-agrupar" data-agrupar="dias" aria-pressed="false" title="Dias do período">Dia</button>
                            <button type="button" class="vn-segmento pv-agrupar" data-agrupar="meses" aria-pressed="true" title="12 meses até o fim do período">Mês</button>
                            <button type="button" class="vn-segmento pv-agrupar" data-agrupar="anos" aria-pressed="false" title="5 anos até o do fim do período">Ano</button>
                        </div>
                    </div>
                    <div class="vn-card-corpo">
                        <p class="vn-grafico-rotulo"><span class="vn-legenda vn-legenda-atual"></span>Faturado</p>
                        <div class="vn-grafico-meio"><canvas id="pv_grafico_evolucao" role="img" aria-label="Faturamento por período"></canvas></div>
                        <p class="vn-grafico-rotulo mt-2"><span class="vn-legenda vn-legenda-notas"></span>Notas</p>
                        <div class="vn-grafico-notas"><canvas id="pv_grafico_evolucao_notas" role="img" aria-label="Notas emitidas por período"></canvas></div>
                    </div>
                </section>
                <section class="vn-card vn-card-estreito">
                    <div class="vn-card-cabecalho"><h2>Faturado nos últimos 7 dias</h2></div>
                    <div class="vn-card-corpo"><div class="vn-grafico"><canvas id="pv_grafico_7dias" role="img" aria-label="Faturamento por dia nos últimos 7 dias"></canvas></div></div>
                </section>
            </div>

            <section class="vn-card">
                <div class="vn-card-cabecalho"><h2><span id="pv_titulo_comparativo">Faturamento × ano anterior</span> <small>· mês a mês, jan a dez</small></h2></div>
                <div class="vn-card-corpo"><div class="vn-grafico"><canvas id="pv_grafico_comparativo" role="img" aria-label="Faturamento de cada mês do ano comparado com o mesmo mês do ano anterior"></canvas></div></div>
            </section>

            <div class="vn-linha">
                <section class="vn-card vn-card-metade">
                    <div class="vn-card-cabecalho"><h2>Por marca <small>· produtos das notas</small></h2></div>
                    <div class="table-responsive" id="pv_tabela_marcas"></div>
                </section>
                <section class="vn-card vn-card-metade">
                    <div class="vn-card-cabecalho"><h2>Por grupo / subgrupo <small>· produtos das notas</small></h2></div>
                    <div class="table-responsive" id="pv_tabela_grupos"></div>
                </section>
            </div>

            <section class="vn-card">
                <div class="vn-card-cabecalho"><h2>Para hoje</h2></div>
                <div class="vn-card-corpo"><div class="vn-hoje" id="pv_hoje"></div></div>
            </section>

            <p class="vn-rodape" id="pv_rodape">Faturado: notas fiscais não canceladas de transações com "Gerar BI". Tudo: total das notas (produtos, serviços, frete e impostos). Só produtos: valor dos itens de produto menos o desconto do item, sem serviços, frete e impostos; notas, ticket e clientes contam só as notas com produto. Lucro e margem pelo custo médio dos itens. Cada indicador é comparado com o mesmo período do mês anterior e do ano anterior (ex.: 01/11 a 05/11 com 01/10 a 05/10); sem movimento no período de comparação aparece "sem base", e nos três primeiros dias do período em andamento aparece só o valor de comparação, sem percentual. Marca e grupo: valor dos itens de produto com o desconto do item, nas duas opções.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
