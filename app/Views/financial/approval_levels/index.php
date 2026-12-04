<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Explicação de uma linha no topo de cada aba e o rótulo do botão "Novo"
$explicacoes = [
    'niveis' => 'Cada nível é um degrau da cadeia (N1, N2…): a faixa de valor diz até onde o título sobe e o prazo, em quantas horas o aprovador deve decidir.',
    'regras' => 'Regras sobem o nível exigido para certas empresas, planos financeiros (vale para as contas filhas), centros de custo ou obras: nível mínimo e/ou escalonamento de níveis acima do pelo valor.',
    'aprovadores' => 'Quem decide em cada nível. Alçada plena decide sozinho até o próprio nível (dispensa os passos abaixo); compartilhada aprova só o próprio passo e o título segue a cadeia.',
    'substitutos' => 'Durante o afastamento de um aprovador (férias, licença), o substituto decide no lugar dele, nos mesmos níveis, empresas e centros de custo.',
    'motivos' => 'Lista de motivos que o aprovador escolhe ao reprovar um título (no Maestria ERP e no aplicativo); a ordem define a posição na lista.',
];
$novos = ['niveis' => 'Novo nível', 'regras' => 'Nova regra', 'aprovadores' => 'Novo aprovador', 'substitutos' => 'Novo substituto', 'motivos' => 'Novo motivo'];
$rotulosAbas = ['niveis' => 'Níveis', 'regras' => 'Regras', 'aprovadores' => 'Aprovadores', 'substitutos' => 'Substitutos', 'motivos' => 'Motivos de reprovação'];
$icones = ['niveis' => 'fa-layer-group', 'regras' => 'fa-sitemap', 'aprovadores' => 'fa-user-check', 'substitutos' => 'fa-user-clock', 'motivos' => 'fa-comment-slash'];
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Alçadas de aprovação</h1>
                <p>Quem aprova as contas a pagar, em que ordem e até que valor</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-alcadas-de-aprovacao', 'as alçadas de aprovação') ?>
                <button type="button" class="btn btn-outline-primary" <?= $pode_sincronizar ? 'id="btnSincronizar"' : bloqueio_permissao('1021.03') ?>
                    title="Inclui na aprovação os títulos lançados desde a data de corte e refaz as cadeias que aguardam a primeira decisão (a rotina automática faz isso a cada 2 minutos)">
                    <i class="fas fa-sync-alt mr-1"></i> Sincronizar agora
                </button>
                <div class="btn-group so-cadastro">
                    <button <?= bloqueio_permissao('1021.05') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Aba atual: selecionados ou, sem seleção, os filtrados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary so-cadastro" id="btnNovo" <?= bloqueio_permissao('1021.02') ?>>
                    <i class="fas fa-plus mr-1"></i> <span>Novo nível</span>
                </button>
            </div>
        </header>
    </div>
</div>

<div class="content tela"
    <?= bloqueio_permissao('1021.02', 'data-aviso-novo') ?>
    <?= bloqueio_permissao('1021.03', 'data-aviso-alterar') ?>
    <?= bloqueio_permissao('1021.04', 'data-aviso-excluir') ?>
    data-historico="<?= has_permission('065.01') ? 1 : 0 ?>">
    <div class="container-fluid">
        <ul class="nav nav-tabs mb-3" role="tablist" id="abas_alcadas">
            <?php foreach ($abas as $chave => $titulo): ?>
                <li class="nav-item">
                    <a class="nav-link" href="#" data-aba="<?= $chave ?>" data-novo="<?= esc($novos[$chave], 'attr') ?>" role="tab" aria-selected="false">
                        <i class="fas <?= $icones[$chave] ?> mr-1"></i> <?= esc($rotulosAbas[$chave]) ?>
                    </a>
                </li>
            <?php endforeach ?>
            <li class="nav-item">
                <a class="nav-link" href="#" data-aba="simular" role="tab" aria-selected="false"><i class="fas fa-vial mr-1"></i> Simular</a>
            </li>
        </ul>

        <?php foreach ($abas as $chave => $titulo): ?>
            <section class="aba-alcada d-none" data-painel="<?= $chave ?>" aria-label="<?= esc($titulo, 'attr') ?>">
                <div class="card tn-card-filtros">
                    <div class="card-body pb-2">
                        <p class="ajuda mb-2"><i class="fas fa-info-circle mr-1"></i><?= esc($explicacoes[$chave]) ?></p>
                        <form class="tela-filtros" onsubmit="return false" role="search">
                            <div class="form-group filtro-largo">
                                <label for="filtro_texto_<?= $chave ?>">Buscar</label>
                                <div class="campo-busca-icone">
                                    <i class="fas fa-search" aria-hidden="true"></i>
                                    <input type="search" id="filtro_texto_<?= $chave ?>" class="form-control filtro-texto" autocomplete="off" placeholder="Qualquer informação da linha">
                                </div>
                            </div>
                            <div class="form-group">
                                <?php if ($chave === 'substitutos'): ?>
                                    <label for="filtro_situacao_<?= $chave ?>">Situação</label>
                                    <select id="filtro_situacao_<?= $chave ?>" class="form-control filtro-situacao" data-segmentos>
                                        <option value="abertos" selected data-rotulo="Em vigor/futuros">Em vigor ou futuros</option>
                                        <option value="cancelados">Cancelados</option>
                                        <option value="">Todos</option>
                                    </select>
                                <?php else: ?>
                                    <label for="filtro_situacao_<?= $chave ?>">Situação</label>
                                    <select id="filtro_situacao_<?= $chave ?>" class="form-control filtro-situacao" data-segmentos>
                                        <option value="S" selected>Ativos</option>
                                        <option value="N">Inativos</option>
                                        <option value="">Todos</option>
                                    </select>
                                <?php endif ?>
                            </div>
                            <div class="tela-resumo tn-resumo" aria-live="polite"></div>
                            <div class="form-group filtro-botoes">
                                <button type="button" class="btn btn-light border btn-limpar" title="Limpar os filtros desta aba">
                                    <i class="fas fa-eraser mr-1"></i> Limpar
                                </button>
                            </div>
                        </form>
                    </div>
                </div>
                <div class="card tn-card-grid">
                    <div class="card-body">
                        <table class="table grid-padrao w-100" id="grid_<?= $chave ?>"></table>
                    </div>
                </div>
            </section>
        <?php endforeach ?>

        <section class="aba-alcada d-none" data-painel="simular" aria-label="Simular">
            <div class="card tn-card-filtros">
                <div class="card-body pb-2">
                    <p class="ajuda mb-2"><i class="fas fa-info-circle mr-1"></i>Informe os dados de um título a pagar para ver o nível exigido e a cadeia de aprovação com os aprovadores de hoje, sem lançar nada.</p>
                    <form id="form_simular" class="tela-filtros" onsubmit="return false">
                        <div class="form-group filtro-curto">
                            <label for="sim_valor" class="obrigatorio">Valor (R$)</label>
                            <input type="number" id="sim_valor" class="form-control" min="0" step="0.01" inputmode="decimal" placeholder="0,00">
                        </div>
                        <?php foreach (['filial' => ['Empresa', 'Todas'], 'plano_id' => ['Plano financeiro', 'Nenhum'], 'centro_custo_id' => ['Centro de custo', 'Nenhum'], 'projeto_id' => ['Projeto (obra)', 'Nenhum']] as $campo => [$rotulo, $vazio]): ?>
                            <div class="form-group filtro-largo">
                                <label for="sim_<?= $campo ?>_texto"><?= $rotulo ?></label>
                                <div class="input-group">
                                    <input type="text" id="sim_<?= $campo ?>_texto" class="form-control" readonly placeholder="<?= $vazio ?>" data-buscar="sim_<?= $campo ?>" data-busca="<?= $campo ?>">
                                    <input type="hidden" id="sim_<?= $campo ?>" value="0">
                                    <div class="input-group-append">
                                        <button type="button" class="btn btn-outline-secondary" data-buscar="sim_<?= $campo ?>" data-busca="<?= $campo ?>" title="Buscar"><i class="fas fa-search"></i></button>
                                    </div>
                                </div>
                            </div>
                        <?php endforeach ?>
                        <div class="form-group filtro-botoes">
                            <button type="button" class="btn btn-primary" id="btnSimular"><i class="fas fa-play mr-1"></i> Simular</button>
                            <button type="button" class="btn btn-light border" id="btnLimparSimulacao"><i class="fas fa-eraser mr-1"></i> Limpar</button>
                        </div>
                    </form>
                </div>
            </div>
            <div class="card tn-card-grid">
                <div class="card-body" id="resultado_simulacao">
                    <p class="text-muted mb-0">Informe o valor e clique em Simular.</p>
                </div>
            </div>
        </section>
    </div>
</div>

<?= $this->endSection() ?>
