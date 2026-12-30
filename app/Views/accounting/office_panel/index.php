<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
// Painel do escritório: lê vários clientes pela conta MaestriaTech (Accounting\Office_panel::dados). Exceção aprovada ao padrão de
// listagem: só consulta, sem caixa de seleção e sem filtro avançado; as colunas ficam no navegador.
use App\Libraries\PainelEscritorio;

$colunas = [];
foreach (PainelEscritorio::COLUNAS as $chave => [$rotulo, $padrao, $grupo]) {
    $colunas[] = ['coluna' => $chave, 'rotulo' => $rotulo, 'grupo' => $grupo, 'padrao' => $padrao, 'fixa' => $chave === 'empresa'];
}
?>
<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Painel do escritório</h1>
                <p>A situação do mês das empresas em que você é contador. Clique num item para abrir a tela dele na empresa.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-painel-do-escritorio', 'o painel do escritório') ?>
                <?php if ($disponivel) : ?>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" data-toggle="dropdown" aria-expanded="false">
                        <i class="fas fa-file-export mr-1"></i> Exportar
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <h6 class="dropdown-header">Com os filtros aplicados</h6>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
                <button type="button" class="btn btn-primary" id="btnAtualizar" title="Ler de novo todas as empresas agora">
                    <i class="fas fa-sync-alt mr-1"></i> Atualizar
                </button>
                <?php endif ?>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <?php if (!$disponivel) : ?>
            <div class="alert alert-warning" role="alert"><?= esc($mensagem) ?></div>
        <?php else : ?>
        <div class="card tn-card-filtros">
            <div class="card-body pb-2">
                <form id="filtros-painel" class="tela-filtros" onsubmit="return false" role="search">
                    <div class="form-group filtro-largo">
                        <label for="filtro_texto">Buscar</label>
                        <div class="campo-busca-icone">
                            <i class="fas fa-search" aria-hidden="true"></i>
                            <input type="search" id="filtro_texto" class="form-control" autocomplete="off" placeholder="Nome ou CNPJ">
                        </div>
                    </div>
                    <div class="form-group">
                        <label for="filtro_mes">Mês</label>
                        <input type="month" id="filtro_mes" class="form-control" min="2000-01" max="<?= date('Y-m') ?>">
                    </div>
                    <div class="form-group">
                        <label for="filtro_rapido">Mostrar</label>
                        <select id="filtro_rapido" class="form-control" data-segmentos>
                            <option value="">Todas</option>
                            <?php foreach (PainelEscritorio::FILTROS as $valor => $texto) : ?>
                                <option value="<?= $valor ?>"><?= esc($texto) ?></option>
                            <?php endforeach ?>
                        </select>
                    </div>
                    <div class="tela-resumo tn-resumo" id="resumo_filtros" aria-live="polite"></div>
                    <div class="form-group filtro-botoes">
                        <button type="button" id="btnColunasGrid" class="btn btn-outline-secondary" title="Escolher as colunas da grid (vale neste navegador)">
                            <i class="fas fa-columns mr-1"></i> Colunas
                        </button>
                        <button type="button" id="btnLimparFiltros" class="btn btn-light border" title="Limpar todos os filtros">
                            <i class="fas fa-eraser mr-1"></i> Limpar
                        </button>
                    </div>
                </form>
            </div>
        </div>
        <div id="painel_aviso" class="alert alert-warning d-none" role="alert"></div>
        <div class="card tn-card-grid">
            <div class="card-body">
                <div id="datatable-list-painel"></div>
            </div>
        </div>
        <script type="application/json" id="painel_colunas"><?= json_encode(['chave' => 'painel_escritorio_colunas:' . rtrim(base_url(), '/'), 'colunas' => $colunas], JSON_UNESCAPED_UNICODE | JSON_HEX_TAG) ?></script>
        <?php endif ?>
    </div>
</div>

<?= $this->endSection() ?>
