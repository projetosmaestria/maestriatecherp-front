<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/** @var array $cadastro configuração de App\Controllers\Pedagogia\Cadastros::CADASTROS */
$c = $cadastro;
$item = $c['item'];
// Código da função na tela ('permissoes' do cadastro: função que usa outro código)
$perm = static fn (string $funcao): string => $c['permissoes'][$funcao] ?? $item . '.' . $funcao;
$base = 'pedagogia/cadastros/' . $c['chave'];
// Período: true = aulas (de … até hoje, o padrão das Pautas); [rótulo, até hoje?] nas outras telas
$datas = $c['datas'] ?? false;
[$rotuloDatas, $ateHoje, $diasAntes] = (is_array($datas) ? $datas : ['Aulas de', true]) + [2 => 0];
// Início do período ao abrir (e no Limpar): Aluno x presença mostra os últimos 30 dias
$dataDe = $diasAntes ? date('Y-m-d', strtotime('-' . (int) $diasAntes . ' days')) : '';
// Itens do menu Mais ações (sem a permissão, o clique mostra o aviso): ação => código
$avisos = [
    'cursos' => ['turmas' => '1055.01', 'duplicar' => '1055.02'],
    'pacotes' => ['subpacotes' => '1056.01', 'novo-sub' => '1056.02', 'cursos' => '1055.01'],
    'sub_pacotes' => ['cursos' => '1055.01'],
    'disciplinas' => ['cursos' => '1055.01', 'duplicar' => '1057.02'],
    'salas' => ['duplicar' => '1058.02'],
    'turmas' => ['recalcular' => '434.06', 'justificar' => '434.06', 'pre-pauta' => '434.10', 'alunos' => '434.07',
        'professor-sala' => '434.09', 'copia' => '434.08', 'pauta-turma' => '1059.03', 'pautas' => '1059.01',
        'notas-turma' => '1061.05', 'avaliacoes' => '1061.01', 'transferencias' => '1062.01', 'transferir' => '1062.02'],
    'pautas' => ['lancar' => '1059.02', 'excluir-chamada' => '180.01', 'finalizar' => '1059.04', 'pauta-turma' => '1059.03',
        'evasao' => '1059.03', 'turma' => '434.01'],
    'reposicoes' => ['alterar' => '1059.06', 'presenca' => '1059.06', 'excluir' => '1059.06', 'guia' => '1059.03',
        'obs-ver' => '001.10', 'aluno' => '001.01', 'pauta' => '1059.01', 'historico' => '065.01'],
    'presencas' => ['contato' => '1059.05', 'justificar' => '1059.05', 'retirar-justificativa' => '1059.05', 'reposicao' => '1059.06',
        'mensagem' => '1032.03', 'obs-ver' => '001.10', 'obs-nova' => '001.19', 'aluno' => '001.01', 'pauta' => '1059.01', 'historico' => '065.01'],
    'avaliacoes' => ['turma' => '434.01', 'pautas' => '1059.01', 'outras' => '1061.01', 'notas-turma' => '1061.05', 'nova' => '1061.02'],
    'transferencias' => ['termo' => '1062.05', 'desfazer' => '1062.04', 'contrato' => '017.01', 'turma-origem' => '434.01', 'turma-destino' => '434.01',
        'frequencia' => '1059.01'],
    'extra_classes' => ['matricular' => '463.05', 'chamada' => '463.06', 'pauta' => '463.07', 'certificados' => '463.07', 'matriculas' => '463.01'],
    'extra_matriculas' => ['certificado' => '463.07', 'atividade' => '463.01', 'remover' => '463.05'],
][$c['chave']] ?? [];
?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1><?= esc($c['titulo']) ?></h1>
                <p><?= esc($c['subtitulo']) ?></p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda($c['ajuda'], 'o cadastro de ' . mb_strtolower($c['titulo'])) ?>
                <div class="btn-group tn-exportar">
                    <button <?= bloqueio_permissao($item . '.' . $c['relatorios']) ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i><?= esc($c['chave'] === 'pacotes' ? 'Lista de pacotes registrados (PDF)' : 'Relatório em PDF') ?></a>
                    </div>
                </div>
                <?php if ($c['chave'] === 'pautas'): ?>
                    <div class="btn-group">
                        <button <?= bloqueio_permissao('1059.03') ?> type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                            <i class="fas fa-print mr-1"></i> Relatórios
                        </button>
                        <div class="dropdown-menu dropdown-menu-right">
                            <a class="dropdown-item" href="#" id="btnRelatorioPauta"><i class="fas fa-table mr-2 text-muted"></i>Pauta da turma (para imprimir)</a>
                            <a class="dropdown-item" href="#" id="btnRelatorioEvasao"><i class="fas fa-user-minus mr-2 text-muted"></i>Evasão por turma</a>
                        </div>
                    </div>
                <?php endif ?>
                <?php if ($c['chave'] === 'transferencias'): ?>
                    <button <?= bloqueio_permissao('1062.05') ?> type="button" class="btn btn-outline-secondary" id="btnTermoSelecionadas" title="Termo de transferência das selecionadas (até 10)">
                        <i class="fas fa-file-pdf mr-1"></i> Termos<span class="qtd-selecionadas"></span>
                    </button>
                <?php endif ?>
                <?php if ($c['chave'] === 'extra_matriculas'): ?>
                    <button <?= bloqueio_permissao('463.07') ?> type="button" class="btn btn-outline-secondary" id="btnCertificadosSelecionados" title="Certificado das matrículas selecionadas (até 10)">
                        <i class="fas fa-award mr-1"></i> Certificados<span class="qtd-selecionadas"></span>
                    </button>
                <?php endif ?>
                <?php if (empty($c['sem_remover'])): ?>
                    <?php
                    // Texto do botão (Transferências: "Desfazer selecionadas"): [rótulo, complemento sem seleção, ícone]
                    [$rotuloRemover, $vazioRemover, $iconeRemover] = $c['remover_botao'] ?? ['Remover', 'selecionados', 'fa-trash-alt'];
                    ?>
                    <button type="button" class="btn btn-outline-danger tn-remover" <?= $pode_excluir ? 'data-toggle="modal" data-target="#modalDelete" id="btnAbrirRemover" disabled' : bloqueio_permissao($c['perm_excluir'] ?? $perm('04')) ?>
                        <?= isset($c['remover_botao']) ? 'data-rotulo="' . esc($rotuloRemover, 'attr') . '" data-vazio="' . esc($vazioRemover, 'attr') . '" data-icone="' . esc($iconeRemover, 'attr') . '"' : '' ?>>
                        <i class="fas <?= esc($iconeRemover, 'attr') ?> mr-1"></i> <?= esc($rotuloRemover . ' ' . $vazioRemover) ?>
                    </button>
                <?php endif ?>
                <?php if (!empty($c['lote_presenca'])): ?>
                    <?php // Aluno x presença: ações nos selecionados da grid (o JS liga o clique e mostra a quantidade) ?>
                    <button type="button" id="btnMensagemLote" class="btn btn-outline-secondary" <?= has_permission('1032.03') ? 'disabled' : bloqueio_permissao('1032.03') ?> title="Mensagem pelo WhatsApp (MaestriaTech Chat) para os alunos das faltas selecionadas">
                        <i class="fab fa-whatsapp mr-1"></i> Mensagem<span class="qtd-lote"></span>
                    </button>
                    <button type="button" id="btnContatoLote" class="btn btn-primary" <?= has_permission('1059.05') ? 'disabled' : bloqueio_permissao('1059.05') ?> title="Marcar o contato efetuado das faltas selecionadas">
                        <i class="fas fa-phone-alt mr-1"></i> Contato efetuado<span class="qtd-lote"></span>
                    </button>
                <?php endif ?>
                <?php if (!empty($c['novo_modal'])): ?>
                    <?php // O cadastro abre numa janela da própria listagem (o JS da tela liga o clique) ?>
                    <button type="button" id="btnNovoRegistro" <?= bloqueio_permissao($c['perm_novo'] ?? ($item . '.02')) ?> class="btn btn-primary tn-novo">
                        <i class="fas fa-plus mr-1"></i> <?= esc($c['novo']) ?>
                    </button>
                <?php elseif (empty($c['sem_novo'])): ?>
                    <a <?= bloqueio_permissao($perm('02')) ?> href="<?= base_url($base . '/create') ?>" class="btn btn-primary tn-novo">
                        <i class="fas fa-plus mr-1"></i> <?= esc($c['novo']) ?>
                    </a>
                <?php endif ?>
            </div>
        </header>
    </div>
</div>

<div class="content tela" id="tela_cadastro" data-cadastro="<?= esc($c['chave'], 'attr') ?>" data-pode-excluir="<?= $pode_excluir ? 1 : 0 ?>"
    <?= bloqueio_permissao($c['aviso_alterar'] ?? $perm('03'), 'data-aviso-alterar') ?><?php foreach ($avisos as $acao => $codigo): ?> <?= bloqueio_permissao($codigo, 'data-aviso-' . $acao) ?><?php endforeach ?>>
    <div class="container-fluid">
        <section class="card tn-card-filtros" aria-label="Filtros">
            <div class="card-body">
                <form id="filtros" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="<?= esc($c['busca'], 'attr') ?>">
                        </div>
                    </div>
                    <?php foreach ($c['filtros'] as $campo => $f): ?>
                        <div class="form-group">
                            <label for="filtro_<?= $campo ?>"><?= esc($f[0]) ?></label>
                            <select id="filtro_<?= $campo ?>" class="form-control filtro-rapido" data-campo="<?= $campo ?>" data-padrao="<?= esc((string) array_key_first($f[1]), 'attr') ?>"<?= empty($f[2]) && count($f[1]) <= 3 ? ' data-segmentos' : '' ?>>
                                <?php foreach ($f[1] as $valor => $texto): ?>
                                    <option value="<?= esc((string) $valor, 'attr') ?>"><?= esc($texto) ?></option>
                                <?php endforeach ?>
                            </select>
                        </div>
                    <?php endforeach ?>
                    <?php if (!empty($c['datas'])): ?>
                        <div class="form-group">
                            <label for="filtro_data_de"><?= esc($rotuloDatas) ?></label>
                            <input type="date" id="filtro_data_de" class="form-control filtro-rapido" data-campo="data_de" data-padrao="<?= $dataDe ?>"<?= $dataDe ? ' value="' . $dataDe . '"' : '' ?>>
                        </div>
                        <div class="form-group">
                            <label for="filtro_data_ate">Até</label>
                            <?php // Pautas, ao abrir (e no Limpar): aulas até hoje, as mais recentes primeiro ?>
                            <input type="date" id="filtro_data_ate" class="form-control filtro-rapido" data-campo="data_ate" data-padrao="<?= $ateHoje ? date('Y-m-d') : '' ?>"<?= $ateHoje ? ' value="' . date('Y-m-d') . '"' : '' ?>>
                        </div>
                    <?php endif ?>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <div class="btn-group">
                            <button type="button" id="btnFiltroAvancado" class="btn btn-outline-primary" aria-expanded="false" aria-controls="painel_filtro_avancado"
                                title="Combine condições com qualquer campo do cadastro, inclusive os que não aparecem na grid">
                                <i class="fas fa-sliders-h mr-1"></i> Filtro avançado <span class="badge badge-primary fa-qtd d-none"></span>
                            </button>
                            <button type="button" class="btn btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false" title="Filtros salvos e prontos">
                                <span class="sr-only">Filtros salvos</span>
                            </button>
                            <div class="dropdown-menu dropdown-menu-right" id="menu_filtros_salvos"></div>
                        </div>
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale só para você)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
                <div id="painel_filtro_avancado" class="filtro-avancado"></div>
                <div id="etiquetas_filtro_avancado" class="fa-etiquetas d-none"></div>
            </div>
        </section>
        <section class="card tn-card-grid" aria-label="<?= esc($c['titulo'], 'attr') ?>">
            <div class="card-body">
                <div id="grid-lista"></div>
            </div>
        </section>
    </div>
</div>

<?php if ($pode_excluir): ?>
    <?= $this->section('delete_content') ?>
    <div class="row col-sm-12">
        <p class="mb-2"><?= esc($c['remover_pergunta'] ?? 'Remover definitivamente o(s) registro(s) selecionado(s)?') ?></p>
        <p class="mb-2 font-weight-bold d-none" id="remover_detalhe"></p>
        <p class="text-muted small mb-0"><?= esc($c['remover']) ?> <?= esc($c['remover_regra'] ?? 'Se algum selecionado estiver em uso, nenhum é removido.') ?></p>
    </div>
    <?= $this->endSection() ?>
    <?= $this->include('includes/modals/delete') ?>
<?php endif ?>

<?= $this->endSection() ?>
