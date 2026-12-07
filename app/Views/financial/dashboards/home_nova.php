<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Tela inicial do Financeiro no visual aprovado para Vendas (dist/css/telas_iniciais.css, escopado em .tela-inicial).
// Os painéis do financeiro estão nos atalhos. Indicadores e listas abrem Recebimentos, Pagamentos e Contas movimento já
// filtrados; sem a 122.01 o aviso do saldo das contas fica em data-aviso-contas (os de Recebimentos e Pagamentos vêm da API, 403).
?>
<div class="tela-inicial" <?= bloqueio_permissao('122.01', 'data-aviso-contas') ?>>
    <div class="ti-pagina">
        <header class="ti-cabecalho">
            <div class="ti-titulo">
                <h1>Financeiro</h1>
                <p>Saldo das contas hoje · contas a receber e a pagar pelo vencimento</p>
            </div>
            <div class="ti-cabecalho-acoes">
                <?= botao_ajuda('saxweb-tela-inicial-do-financeiro', 'a tela inicial do Financeiro') ?>
            </div>
        </header>

        <section class="ti-acoes" aria-label="Ações do financeiro">
            <div class="ti-criar">
                <a <?= bloqueio_permissao('102.02') ?> href="<?= base_url('financial/receipts/create') ?>" class="ti-botao-criar"><i class="fas fa-plus" aria-hidden="true"></i>Novo recebimento</a>
                <a <?= bloqueio_permissao('115.02') ?> href="<?= base_url('financial/payments/create') ?>" class="ti-botao-criar"><i class="fas fa-plus" aria-hidden="true"></i>Novo pagamento</a>
            </div>
            <nav class="ti-atalhos ti-atalhos-quebra" aria-label="Atalhos do financeiro">
                <?php foreach ($atalhos as [$rota, $titulo, $detalhe, $icone, $codigo]): ?>
                <a <?= bloqueio_permissao($codigo) ?> href="<?= base_url($rota) ?>" class="ti-atalho" title="<?= esc($titulo . ' · ' . $detalhe, 'attr') ?>">
                    <i class="fas <?= esc($icone) ?>" aria-hidden="true"></i>
                    <span class="ti-atalho-texto"><strong><?= esc($titulo) ?></strong><small><?= esc($detalhe) ?></small></span>
                    <?php if (!has_permission($codigo)): ?><i class="fas fa-lock ti-cadeado" title="Sem permissão" aria-label="Sem permissão"></i><?php endif ?>
                </a>
                <?php endforeach ?>
            </nav>
        </section>

        <section class="ti-filtros-card" aria-label="Filtros do painel">
            <form id="tf_filtros" class="ti-filtros" onsubmit="return false">
                <div class="ti-campo ti-campo-segmentos">
                    <span class="ti-rotulo" id="tf_rotulo_periodo">Vencimento em</span>
                    <div class="ti-segmentos" role="group" aria-labelledby="tf_rotulo_periodo">
                        <button type="button" class="ti-segmento tf-periodo" data-periodo="mes_anterior" aria-pressed="false">Mês anterior</button>
                        <button type="button" class="ti-segmento tf-periodo" data-periodo="mes" aria-pressed="true">Este mês</button>
                        <button type="button" class="ti-segmento tf-periodo" data-periodo="proximo" aria-pressed="false">Próximo mês</button>
                    </div>
                </div>
                <div class="ti-campo ti-campo-empresa">
                    <label for="tf_filial">Empresa</label>
                    <select id="tf_filial" class="form-control"><option value="">Todas as minhas</option></select>
                </div>
                <button type="button" id="tf_atualizar" class="ti-recalcular" title="Recalcular agora (os números já atualizam ao trocar um filtro)" aria-label="Recalcular agora"><i class="fas fa-sync-alt" aria-hidden="true"></i></button>
            </form>
            <div class="ti-resumo" id="tf_resumo" aria-live="polite"></div>
        </section>

        <div id="tf_avisos" class="alert alert-info ti-aviso d-none" role="status"></div>

        <h2 class="ti-bloco">Saldo das contas <small>· posição de hoje, contas bancárias e financeiras</small></h2>
        <div class="ti-kpis" id="tf_kpis_contas"></div>

        <h2 class="ti-bloco">A receber <small id="tf_texto_receber">· títulos que vencem no período</small></h2>
        <div class="ti-kpis" id="tf_kpis_receber"></div>

        <h2 class="ti-bloco">A pagar <small id="tf_texto_pagar">· títulos que vencem no período</small></h2>
        <div class="ti-kpis" id="tf_kpis_pagar"></div>

        <section class="ti-card">
            <div class="ti-card-cabecalho"><h2>A receber × a pagar por mês <small>· pelo vencimento, 12 meses até o fim do período</small></h2></div>
            <div class="ti-card-corpo">
                <div class="ti-legendas">
                    <p class="ti-grafico-rotulo"><span class="ti-legenda ti-legenda-atual"></span>A receber</p>
                    <p class="ti-grafico-rotulo"><span class="ti-legenda ti-legenda-neutro"></span>A pagar</p>
                </div>
                <div class="ti-grafico" id="tf_caixa_mensal"><canvas id="tf_grafico_mensal" role="img" aria-label="Valor a receber e a pagar por mês de vencimento"></canvas></div>
            </div>
        </section>

        <div class="ti-linha">
            <section class="ti-card ti-card-metade">
                <div class="ti-card-cabecalho"><h2>Vencidos por faixa de atraso <small>· posição de hoje</small></h2></div>
                <div class="ti-card-corpo">
                    <div class="ti-legendas">
                        <p class="ti-grafico-rotulo"><span class="ti-legenda ti-legenda-atual"></span>A receber</p>
                        <p class="ti-grafico-rotulo"><span class="ti-legenda ti-legenda-neutro"></span>A pagar</p>
                    </div>
                    <div class="ti-grafico" id="tf_caixa_faixas"><canvas id="tf_grafico_faixas" role="img" aria-label="Títulos vencidos por faixa de atraso"></canvas></div>
                </div>
            </section>
            <section class="ti-card ti-card-metade">
                <div class="ti-card-cabecalho"><h2>A pagar nas próximas 8 semanas <small>· títulos em aberto</small></h2></div>
                <div class="ti-card-corpo"><div class="ti-grafico" id="tf_caixa_semanas"><canvas id="tf_grafico_semanas" role="img" aria-label="Valor a pagar por semana nas próximas 8 semanas"></canvas></div></div>
            </section>
        </div>

        <div class="ti-linha">
            <section class="ti-card ti-card-metade">
                <div class="ti-card-cabecalho"><h2>Maiores devedores <small>· vencidos em aberto</small></h2></div>
                <div class="table-responsive" id="tf_devedores"></div>
            </section>
            <section class="ti-card ti-card-metade">
                <div class="ti-card-cabecalho"><h2>Maiores fornecedores em aberto <small>· a pagar</small></h2></div>
                <div class="table-responsive" id="tf_fornecedores"></div>
            </section>
        </div>

        <p class="ti-rodape">Período pelo vencimento dos títulos (títulos agrupados em outro ficam de fora: vale o título novo). A receber/a pagar: valor dos títulos que vencem no período; recebido/pago: o que já foi baixado deles; vencido: em aberto com o vencimento antes de hoje; a vencer: em aberto que vence a partir de hoje. Cada indicador é comparado com o mesmo período um mês antes; sem movimento no período de comparação aparece "sem base". Com o período em andamento, recebido, pago e vencido ainda vão mudar até o fim do mês, então aparecem só com o valor de comparação, sem percentual. Posição de hoje: todos os títulos em aberto, de qualquer vencimento. Saldo das contas: contas ativas bancárias e financeiras (sem caixas e contas de transição) das empresas e contas liberadas para você; saldo do sistema é o de todos os lançamentos e saldo conciliado o dos lançamentos conciliados até hoje, os mesmos de Contas movimento. Clique num indicador ou numa linha das listas para abrir a tela já filtrada. Valem as mesmas regras de Recebimentos (102), Pagamentos (115) e Contas movimento (122) e só entram as empresas liberadas para você.</p>
    </div>
</div>

<?= $this->endSection() ?>
