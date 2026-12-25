<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <header class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Importar planilha de emplacamento</h1>
                <p>Confira o que vai entrar antes de gravar.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda(\App\Controllers\General\TagliariSheets::AJUDA, 'a importação da planilha') ?>
                <a class="btn btn-outline-secondary" href="<?= base_url('modelo_planilha_emplacamento.XLSX') ?>" download><i class="fas fa-download mr-1"></i> Baixar modelo</a>
            </div>
        </header>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-importar" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">1. Planilha</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-6">
                            <div class="form-group">
                                <label for="arquivo" class="obrigatorio">Arquivo</label>
                                <div class="custom-file">
                                    <input type="file" class="custom-file-input" id="arquivo" accept=".xlsx,.xls,.csv,.txt">
                                    <label class="custom-file-label" for="arquivo" data-browse="Escolher">XLSX, XLS ou CSV de até 10 MB</label>
                                </div>
                                <div class="ajuda">Use os títulos do modelo na primeira linha. Mês e Chassi são obrigatórios. Até 20.000 linhas por vez.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6"><div id="resumo_arquivo" class="text-muted small pt-lg-4">Nenhuma planilha escolhida.</div></div>
                    </div>
                </div>
            </div>
            <div class="card">
                <div class="card-header"><h2 class="card-title">2. Conferência</h2></div>
                <div class="card-body">
                    <div id="previa_totais" class="mb-2 text-muted">Escolha a planilha para ver o que vai acontecer com cada linha. O chassi que já está gravado não é alterado.</div>
                    <div class="form-group mb-2 d-none" id="grupo_previa_filtro">
                        <select id="previa_filtro" class="form-control form-control-sm" aria-label="Mostrar" data-segmentos>
                            <option value="">Todas</option>
                            <option value="novo">Novos</option>
                            <option value="existe" data-rotulo="Gravados">Já gravados</option>
                            <option value="erro">Com erro</option>
                            <option value="aviso">Com aviso</option>
                        </select>
                    </div>
                    <div class="table-responsive"><table class="table grid-padrao d-none" id="previa_tabela">
                        <thead><tr><th>Linha</th><th>Produto</th><th class="d-none d-md-table-cell">Proprietário</th><th class="d-none d-md-table-cell">Sub-região</th><th>O que acontece</th></tr></thead>
                        <tbody></tbody>
                    </table></div>
                    <div id="previa_mais" class="small text-muted"></div>
                </div>
            </div>
            <div class="barra-acoes">
                <a href="<?= base_url('general/TagliariSheets') ?>" class="btn btn-outline-secondary">Cancelar</a>
                <button type="button" id="btn_importar" class="btn btn-primary" disabled><i class="fas fa-file-import mr-1"></i> <span>Importar</span></button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
