<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Tela inicial do PPCP no visual aprovado para Vendas (dist/css/telas_iniciais.css, escopado em .tela-inicial).
// Mesmos dados (GET /analise_ppcp), permissões e exportação da tela anterior, que segue em ppcp/home/anterior.
?>
<div class="tela-inicial" <?= bloqueio_permissao('400.01', 'data-aviso-painel') ?> data-tem-ordens="<?= $tem_ordens ? '1' : '0' ?>">
    <div class="ti-pagina">
        <header class="ti-cabecalho">
            <div class="ti-titulo">
                <h1>PPCP</h1>
                <p>Como estão as ordens de produção hoje e o que foi produzido no período</p>
            </div>
            <div class="ti-cabecalho-acoes">
                <?= botao_ajuda('saxweb-ppcp-tela-inicial', 'a tela inicial do PPCP') ?>
                <div class="btn-group ti-dropdown">
                    <button type="button" class="ti-botao-cabecalho dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export" aria-hidden="true"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Painel com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx" <?= bloqueio_permissao('424.01') ?>><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv" <?= bloqueio_permissao('424.01') ?>><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf" <?= bloqueio_permissao('424.01') ?>><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </header>

        <section class="ti-acoes" aria-label="Ações do PPCP">
            <?php if ($tem_gerador || $tem_apontamento): ?>
            <div class="ti-criar">
                <?php if ($tem_gerador): ?><a <?= bloqueio_permissao('424.02') ?> href="<?= base_url('ppcp/op_generator') ?>" class="ti-botao-criar"><i class="fas fa-plus" aria-hidden="true"></i>Gerar ordens de produção</a><?php endif ?>
                <?php if ($tem_apontamento): ?><a <?= bloqueio_permissao('400.01') ?> href="<?= base_url('ppcp/operation_appointment') ?>" class="ti-botao-criar"><i class="fas fa-stopwatch" aria-hidden="true"></i>Apontar produção</a><?php endif ?>
            </div>
            <?php endif ?>
            <nav class="ti-atalhos" aria-label="Atalhos do PPCP">
                <?php foreach ($atalhos as [$rota, $titulo, $descricao, $icone, $permissao]): ?>
                <a <?= bloqueio_permissao($permissao) ?> href="<?= base_url($rota) ?>" class="ti-atalho">
                    <i class="fas <?= esc($icone) ?>" aria-hidden="true"></i>
                    <span class="ti-atalho-texto"><strong><?= esc($titulo) ?></strong><small><?= esc($descricao) ?></small></span>
                    <?php if (!has_permission($permissao)): ?><i class="fas fa-lock ti-cadeado" title="Sem permissão" aria-label="Sem permissão"></i><?php endif ?>
                </a>
                <?php endforeach ?>
            </nav>
        </section>

        <section class="ti-filtros-card" aria-label="Filtros do painel">
            <form id="ti_filtros" class="ti-filtros" onsubmit="return false">
                <div class="ti-campo">
                    <label for="ti_periodo">Encerradas em</label>
                    <select id="ti_periodo" class="form-control">
                        <option value="mes">Este mês</option>
                        <option value="mes_anterior">Mês anterior</option>
                        <option value="30dias">Últimos 30 dias</option>
                        <option value="ano">Este ano</option>
                        <option value="12meses">Últimos 12 meses</option>
                        <option value="personalizado">Personalizado…</option>
                    </select>
                </div>
                <div class="ti-campo ti-datas d-none" id="ti_datas">
                    <label for="ti_data_inicial">De / até</label>
                    <div class="ti-datas-campos">
                        <input type="date" id="ti_data_inicial" class="form-control" aria-label="Data inicial">
                        <input type="date" id="ti_data_final" class="form-control" aria-label="Data final">
                    </div>
                </div>
                <div class="ti-campo ti-campo-empresa">
                    <label for="ti_filial">Empresa</label>
                    <select id="ti_filial" class="form-control"><option value="">Todas as minhas</option></select>
                </div>
                <button type="button" id="ti_atualizar" class="ti-recalcular" title="Recalcular agora (os números já atualizam ao trocar um filtro)" aria-label="Recalcular agora"><i class="fas fa-sync-alt" aria-hidden="true"></i></button>
            </form>
            <div class="ti-resumo" id="ti_resumo" aria-live="polite"></div>
        </section>

        <div id="ti_sem_acesso" class="alert alert-warning ti-aviso d-none" role="alert"></div>
        <div id="ti_aviso" class="alert alert-info ti-aviso d-none" role="status"></div>

        <div id="ti_painel">
            <h2 class="ti-bloco">Posição de hoje <small>· OPs em aberto, qualquer que seja o período</small></h2>
            <div class="ti-kpis" id="ti_kpis_hoje"></div>

            <h2 class="ti-bloco">Produção do período <small id="ti_periodo_texto"></small></h2>
            <div class="ti-kpis" id="ti_kpis_periodo"></div>

            <section class="ti-card">
                <div class="ti-card-cabecalho"><h2>Precisa de atenção <small id="ti_atencao_total">· OPs em aberto atrasadas ou urgentes</small></h2></div>
                <div class="table-responsive" id="ti_atencao"></div>
            </section>

            <div class="ti-linha">
                <section class="ti-card ti-card-metade">
                    <div class="ti-card-cabecalho"><h2>OPs encerradas por mês <small>· 12 meses até o fim do período</small></h2></div>
                    <div class="ti-card-corpo"><div class="ti-grafico"><canvas id="ti_grafico_encerradas" role="img" aria-label="Quantidade de OPs encerradas por mês"></canvas></div></div>
                </section>
                <section class="ti-card ti-card-metade">
                    <div class="ti-card-cabecalho"><h2>Produzido e perdido por mês <small>· pelo apontamento</small></h2></div>
                    <div class="ti-card-corpo">
                        <div class="ti-legendas">
                            <p class="ti-grafico-rotulo"><span class="ti-legenda ti-legenda-atual"></span>Produzido</p>
                            <p class="ti-grafico-rotulo"><span class="ti-legenda ti-legenda-neutro"></span>Perdido</p>
                        </div>
                        <div class="ti-grafico"><canvas id="ti_grafico_producao" role="img" aria-label="Quantidade produzida e perdida por mês"></canvas></div>
                    </div>
                </section>
            </div>

            <div class="ti-linha">
                <section class="ti-card ti-card-metade">
                    <div class="ti-card-cabecalho"><h2>Carga por célula de trabalho <small>· tempo previsto das operações não finalizadas</small></h2></div>
                    <div class="ti-card-corpo"><div class="ti-grafico" id="ti_caixa_celulas"><canvas id="ti_grafico_celulas" role="img" aria-label="Horas previstas por célula de trabalho"></canvas></div></div>
                </section>
                <section class="ti-card ti-card-metade">
                    <div class="ti-card-cabecalho"><h2>Perdas por motivo <small>· OPs encerradas no período e em aberto com perda no período</small></h2></div>
                    <div class="ti-card-corpo"><div class="ti-grafico" id="ti_caixa_motivos"><canvas id="ti_grafico_motivos" role="img" aria-label="Registros de perda por motivo"></canvas></div></div>
                </section>
            </div>

            <p class="ti-rodape">Posição de hoje: OPs em aberto. Em andamento: com pelo menos uma operação já iniciada (inclusive pausada); programadas: nenhuma operação iniciada. Atrasada: a previsão de término da OP já passou. Produção do período: OPs encerradas com data de término no período; produzido é a quantidade dessas OPs; perdido é a soma das perdas apontadas nas operações delas mais as perdas apontadas no período nas OPs ainda em aberto; % de perda = perdido ÷ (produzido + perdido); no prazo: encerradas até a previsão. "Este mês" e "Este ano" vão até hoje e são comparados com o mesmo trecho do mês anterior (ex.: 01/11 a 05/11 com 01/10 a 05/10) e do ano anterior; os demais períodos, com o período anterior do mesmo tamanho. Sem movimento no período de comparação aparece "sem base", e nos três primeiros dias do período em andamento aparece só o valor de comparação, sem percentual. Só entram as empresas liberadas para você e, sem a permissão "Visualiza Todas as Produções", só as OPs que você criou.</p>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
