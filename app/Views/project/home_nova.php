<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Tela inicial do módulo Gerenciamento de Projetos: a carteira de projetos (dist/css/telas_iniciais.css, escopado em
// .tela-inicial; dist/js/project/home_nova.js). Números de GET /projeto/painel. Decisões em
// ../api/docs/projetos/tela_inicial_revisao.md.
// Ações da prévia e do "Mais ações" do projeto (as mesmas da listagem de Projetos): sem a permissão da tela de destino o
// item aparece e o clique mostra o aviso. O helpers/permissao.js lê os avisos do primeiro .tela da página, por isso
// o elemento oculto abaixo (a tela inicial não usa o layout .tela das listagens).
$atributosAvisos = implode(' ', array_filter(array_map(fn($acao, $codigo) => bloqueio_permissao($codigo, 'data-aviso-' . $acao), array_keys($avisos_acoes), $avisos_acoes)));
?>
<div class="tela" hidden data-rota="project/projects" <?= $atributosAvisos ?>></div>

<div class="tela-inicial">
    <div class="ti-pagina">
        <header class="ti-cabecalho">
            <div class="ti-titulo">
                <h1>Projetos</h1>
                <p>Carteira de projetos · prazos, contas a receber e a pagar, orçamentos/pedidos e ordens de produção de cada projeto</p>
            </div>
            <div class="ti-cabecalho-acoes">
                <?= botao_ajuda('saxweb-tela-inicial-de-projetos', 'a tela inicial de Projetos') ?>
            </div>
        </header>

        <section class="ti-acoes" aria-label="Ações de projetos">
            <div class="ti-criar">
                <a <?= bloqueio_permissao('1023.02') ?> href="<?= base_url('project/projects/create') ?>" class="ti-botao-criar"><i class="fas fa-plus" aria-hidden="true"></i>Novo projeto</a>
                <a <?= bloqueio_permissao('1033.02') ?> href="<?= base_url('project/project_activities/create') ?>" class="ti-botao-criar"><i class="fas fa-plus" aria-hidden="true"></i>Nova atividade</a>
            </div>
            <nav class="ti-atalhos" aria-label="Atalhos de projetos">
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
            <form id="tp_filtros" class="ti-filtros" onsubmit="return false">
                <div class="ti-campo ti-campo-segmentos">
                    <span class="ti-rotulo" id="tp_rotulo_periodo">Período</span>
                    <div class="ti-segmentos" role="group" aria-labelledby="tp_rotulo_periodo">
                        <button type="button" class="ti-segmento tp-periodo" data-periodo="mes_anterior" aria-pressed="false">Mês anterior</button>
                        <button type="button" class="ti-segmento tp-periodo" data-periodo="mes" aria-pressed="true">Este mês</button>
                        <button type="button" class="ti-segmento tp-periodo" data-periodo="30d" aria-pressed="false">30 dias</button>
                        <button type="button" class="ti-segmento tp-periodo" data-periodo="ano" aria-pressed="false">Este ano</button>
                    </div>
                </div>
                <div class="ti-campo ti-campo-empresa">
                    <label for="tp_empresa">Empresa</label>
                    <select id="tp_empresa" class="form-control"><option value="">Todas as minhas</option></select>
                </div>
                <div class="ti-campo">
                    <label for="tp_status">Status</label>
                    <select id="tp_status" class="form-control"><option value="">Todos</option><option value="sem">Sem status</option></select>
                </div>
                <div class="ti-campo">
                    <span class="ti-rotulo" id="tp_rotulo_responsavel">Responsável</span>
                    <div class="ti-segmentos" role="group" aria-labelledby="tp_rotulo_responsavel">
                        <button type="button" class="ti-segmento tp-responsavel" data-responsavel="" aria-pressed="true">Todos</button>
                        <button type="button" class="ti-segmento tp-responsavel" data-responsavel="eu" aria-pressed="false">Eu</button>
                    </div>
                </div>
                <div class="ti-campo">
                    <span class="ti-rotulo" id="tp_rotulo_meus">Projetos</span>
                    <div class="ti-segmentos" role="group" aria-labelledby="tp_rotulo_meus" title="Meus projetos: em que você é o responsável ou um dos interessados">
                        <button type="button" class="ti-segmento tp-meus" data-meus="" aria-pressed="true">Todos</button>
                        <button type="button" class="ti-segmento tp-meus" data-meus="1" aria-pressed="false">Meus</button>
                    </div>
                </div>
                <button type="button" id="tp_atualizar" class="ti-recalcular" title="Recalcular agora (os números já atualizam ao trocar um filtro)" aria-label="Recalcular agora"><i class="fas fa-sync-alt" aria-hidden="true"></i></button>
            </form>
            <div class="ti-resumo" id="tp_resumo" aria-live="polite"></div>
        </section>

        <div id="tp_avisos" class="alert alert-info ti-aviso d-none" role="status"></div>

        <h2 class="ti-bloco">Posição de hoje <small>· projetos ativos e o que está em aberto, de qualquer data</small></h2>
        <div class="ti-kpis" id="tp_hoje"></div>
        <div class="ti-status-lista" id="tp_por_status" aria-label="Projetos por status"></div>

        <h2 class="ti-bloco">No período <small id="tp_texto_periodo"></small></h2>
        <div class="ti-kpis" id="tp_periodo"></div>

        <?php // Saúde dos projetos (gestão de projetos, etapa 6, decisão 13): contagem por saúde e os 5 mais atrasados ?>
        <section class="ti-card" id="tp_card_saude" hidden aria-labelledby="tp_titulo_saude">
            <div class="ti-card-cabecalho"><h2 id="tp_titulo_saude">Saúde dos projetos <small>· clique para ver no Resumo dos projetos</small></h2></div>
            <div class="ti-card-corpo">
                <div class="ts-saude" id="tp_saude"></div>
                <div id="tp_saude_piores"></div>
            </div>
        </section>

        <section class="ti-card">
            <div class="ti-card-cabecalho"><h2>Para acompanhar <small>· clique para ver os projetos</small></h2></div>
            <div class="ti-card-corpo">
                <div class="ti-hoje" id="tp_acompanhar"></div>
                <div id="tp_acompanhar_lista" class="mt-3"></div>
            </div>
        </section>

        <h2 class="ti-bloco">Carteira <small>· por projeto, os de maior movimento primeiro</small></h2>
        <div class="ti-linha">
            <section class="ti-card ti-card-metade" aria-labelledby="tp_titulo_recebimentos">
                <div class="ti-card-cabecalho"><h2 id="tp_titulo_recebimentos">Recebimentos <small class="tp-qtd" data-bloco="recebimentos"></small></h2><a class="ti-link-acao tp-ver-resumo" href="#" data-bloco="recebimentos">Ver no resumo</a></div>
                <div class="ti-card-corpo" id="tp_cart_recebimentos"></div>
            </section>
            <section class="ti-card ti-card-metade" aria-labelledby="tp_titulo_pagamentos">
                <div class="ti-card-cabecalho"><h2 id="tp_titulo_pagamentos">Pagamentos <small class="tp-qtd" data-bloco="pagamentos"></small></h2><a class="ti-link-acao tp-ver-resumo" href="#" data-bloco="pagamentos">Ver no resumo</a></div>
                <div class="ti-card-corpo" id="tp_cart_pagamentos"></div>
            </section>
        </div>
        <div class="ti-linha">
            <section class="ti-card ti-card-metade" aria-labelledby="tp_titulo_vendas">
                <div class="ti-card-cabecalho"><h2 id="tp_titulo_vendas">Orçamentos e pedidos <small class="tp-qtd" data-bloco="vendas"></small></h2><a class="ti-link-acao tp-ver-resumo" href="#" data-bloco="vendas">Ver no resumo</a></div>
                <div class="ti-card-corpo" id="tp_cart_vendas"></div>
            </section>
            <section class="ti-card ti-card-metade" aria-labelledby="tp_titulo_ops">
                <div class="ti-card-cabecalho"><h2 id="tp_titulo_ops">Ordens de produção <small class="tp-qtd" data-bloco="ops"></small></h2><a class="ti-link-acao tp-ver-resumo" href="#" data-bloco="ops">Ver no resumo</a></div>
                <div class="ti-card-corpo" id="tp_cart_ops"></div>
            </section>
        </div>

        <p class="ti-rodape">Entram os projetos ativos (com os filtros acima) e só o movimento das empresas liberadas para você. Recebido/pago no período: títulos baixados com a data do pagamento no período; em aberto e vencido: posição de hoje, de qualquer vencimento; títulos agrupados em outro contam uma vez (vale o título novo). Orçamentos e pedidos: ligados ao projeto ou ao projeto de serviço, sem os cancelados; no período, os lançados (data de cadastro). Ordens de produção: as dos pedidos de origem do projeto. Cada indicador do período é comparado com o mesmo trecho do período anterior; sem movimento no período de comparação aparece "sem base". Os números de cada projeto são os mesmos da prévia e do Resumo dos projetos; cada bloco exige a permissão da tela de origem (Pagamentos, Recebimentos, Orçamentos/Pedidos, Ordens de produção, Atividades).</p>
    </div>
</div>

<?= $this->endSection() ?>
