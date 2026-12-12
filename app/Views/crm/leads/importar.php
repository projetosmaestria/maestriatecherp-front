<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/** Campo escolhido pela busca padrão: código oculto + texto + botões de buscar e remover. */
$busca = function (string $campo, string $rotulo, string $placeholder, string $ajuda = '') {
    return '<div class="form-group">'
        . '<label for="' . $campo . '_texto">' . esc($rotulo) . '</label>'
        . '<input type="hidden" id="' . $campo . '">'
        . '<div class="input-group"><input type="text" class="form-control campo-busca" id="' . $campo . '_texto" data-campo="' . $campo . '" readonly placeholder="' . esc($placeholder, 'attr') . '">'
        . '<div class="input-group-append">'
        . '<button type="button" class="btn btn-outline-secondary btn-buscar" data-campo="' . $campo . '" title="Buscar"><i class="fas fa-search"></i></button>'
        . '<button type="button" class="btn btn-outline-secondary btn-limpar" data-campo="' . $campo . '" title="Remover seleção"><i class="fas fa-times"></i></button>'
        . '</div></div>'
        . ($ajuda ? '<div class="ajuda">' . $ajuda . '</div>' : '')
        . '</div>';
};
?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1>Importar leads</h1>
                <p class="text-muted mb-0">Cadastre de uma vez os contatos de uma planilha (feira, formulário do site, lista comprada…).</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda(\App\Controllers\Crm\Leads::AJUDA, 'a importação de leads') ?>
                <button type="button" class="btn btn-outline-secondary" id="btn_modelo"><i class="fas fa-download mr-1"></i> Baixar modelo</button>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="form-importar" novalidate onsubmit="return false">
            <!-- 1. Planilha -->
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
                                <div class="ajuda">A primeira linha precisa ter o título das colunas (ex.: Nome, E-mail, Telefone). Até 20.000 leads por vez.</div>
                            </div>
                        </div>
                        <div class="col-12 col-lg-6">
                            <div id="resumo_arquivo" class="text-muted small pt-lg-4">Nenhuma planilha escolhida.</div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 2. Destino -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">2. Onde os leads entram</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="evento" class="obrigatorio">Evento</label>
                                <select id="evento" class="form-control"><option value="">Selecione</option></select>
                                <div class="ajuda" id="evento_ajuda">De onde vieram os contatos. Os padrões cadastrados no evento já preenchem a estratégia, a fase, a situação e as colunas.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="estrategia" class="obrigatorio">Estratégia</label>
                                <select id="estrategia" class="form-control"><option value="">Selecione</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="fase" class="obrigatorio">Fase</label>
                                <select id="fase" class="form-control"><option value="">Escolha a estratégia</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="situacao">Situação</label>
                                <select id="situacao" class="form-control"><option value="">Sem situação</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="probabilidade">Probabilidade</label>
                                <select id="probabilidade" class="form-control" data-segmentos>
                                    <option value="FRIA">Fria</option>
                                    <option value="MEDIA">Média</option>
                                    <option value="QUENTE">Quente</option>
                                </select>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="vencimento">Vencimento</label>
                                <input type="date" id="vencimento" class="form-control">
                                <div class="ajuda" id="vencimento_ajuda">Em branco, cada lead vence em 30 dias.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4"><?= $busca('vendedor', 'Vendedor', 'Sem vendedor') ?></div>
                        <div class="col-12 col-md-6 col-lg-4"><?= $busca('operador', 'Operador', 'Sem operador') ?></div>
                        <div class="col-12 col-md-6 col-lg-4"><?= $busca('captador', 'Captador', 'Sem captador', 'Quem conseguiu os contatos.') ?></div>
                        <div class="col-12 col-md-6 col-lg-4"><?= $busca('indicado_por', 'Indicados por', 'Nenhum lead', 'Lead que indicou todos os contatos da planilha (opcional).') ?></div>
                        <div class="col-12 col-lg-8">
                            <div class="form-group">
                                <label for="duplicados" class="obrigatorio">Lead que já existe</label>
                                <select id="duplicados" class="form-control">
                                    <option value="evento" selected>Acrescentar o evento ao lead que já existe</option>
                                    <option value="ignorar">Ignorar a linha</option>
                                    <option value="criar">Cadastrar mesmo assim, marcado como possível duplicado</option>
                                </select>
                                <div class="ajuda">Conta como o mesmo lead quem tem o mesmo e-mail, CPF/CNPJ ou telefone de um lead cadastrado (ou de uma linha anterior da planilha).</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <!-- 3. Colunas -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">3. Colunas da planilha</h2></div>
                <div class="card-body pb-1">
                    <p class="text-muted small mb-2">Diga de qual coluna da planilha vem cada informação. As colunas com o mesmo nome já vêm ligadas; deixe "Não importar" no que não quiser trazer.</p>
                    <div id="mapa_colunas" class="row"><div class="col-12 text-muted pb-3">Escolha a planilha para ligar as colunas.</div></div>
                    <div class="ajuda mb-3" id="ddd_ajuda"></div>
                </div>
            </div>

            <!-- 4. Conferência -->
            <div class="card">
                <div class="card-header"><h2 class="card-title">4. Conferência</h2></div>
                <div class="card-body">
                    <div id="previa_totais" class="mb-2 text-muted">Clique em "Conferir" para ver o que vai acontecer com cada linha antes de gravar.</div>
                    <select id="previa_filtro" class="form-control form-control-sm d-none mb-2" style="max-width:18rem" data-segmentos>
                        <option value="">Todas</option>
                        <option value="novo">Novos</option>
                        <option value="ja">Já existem</option>
                        <option value="erro">Com erro</option>
                        <option value="aviso">Com aviso</option>
                    </select>
                    <div class="table-responsive"><table class="table grid-padrao d-none" id="previa_tabela">
                        <thead><tr><th class="grid-numero">Linha</th><th>Nome</th><th>O que acontece</th><th>Avisos</th></tr></thead>
                        <tbody></tbody>
                    </table></div>
                    <div id="previa_mais" class="small text-muted"></div>
                </div>
            </div>

            <div class="barra-acoes">
                <a href="<?= base_url('crm/leads') ?>" class="btn btn-outline-secondary">Cancelar</a>
                <button type="button" id="btn_conferir" class="btn btn-outline-primary" disabled><i class="fas fa-search mr-1"></i> Conferir</button>
                <button type="button" id="btn_importar" class="btn btn-primary" disabled><i class="fas fa-file-import mr-1"></i> Importar</button>
            </div>
        </form>
    </div>
</div>
<?= $this->endSection() ?>
