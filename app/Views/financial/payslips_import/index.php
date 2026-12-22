<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
/*
 * Importar holerites ("Importação Planilha Holerite" do desktop). Página única: o arquivo da folha e a competência, a
 * prévia com a situação de cada funcionário (dá para desmarcar e ligar ao colaborador) e a gravação. Dados pela API
 * /holerite/importacao.
 */
?>
<style>
    /* Só o que é exclusivo desta tela: a linha que fica de fora e os códigos a corrigir */
    #ih_grid tr.ih-fora > td { color: #6b7280; background: #f8fafc; }
    #ih_grid .ih-motivo { display: block; font-size: .8rem; color: #92400e; white-space: normal; }
    #ih_grid td.ih-marca, #ih_grid th.ih-marca { width: 34px; text-align: center; }
    #ih_grid td.ih-principal, #ih_grid td.ih-quebra { white-space: normal; }
    #ih_grid td.ih-principal { min-width: 180px; }
    .ih-sugestoes .btn { white-space: normal; text-align: left; }
    #ih_grid .btn-link { min-height: 0; height: auto; line-height: inherit; vertical-align: baseline; text-decoration: underline; white-space: normal; text-align: left; }
    @media (min-width: 768px) { #ih_resumo { grid-template-columns: repeat(auto-fit, minmax(150px, 1fr)); } }
    #ih_codigos td { white-space: normal; }
    @media (max-width: 575.98px) { #ih_grid td.ih-principal { min-width: 0; } }
</style>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Importar holerites</h1>
                <p>Lê o arquivo da folha (Domínio, Pholha ou Questor) e cadastra os holerites da competência. Nada é gravado antes da sua conferência.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-importar-holerites', 'a importação de holerites') ?>
                <a class="btn btn-outline-secondary" <?= has_permission('138.01') ? '' : bloqueio_permissao('138.01') ?> href="<?= base_url('financial/payslips') ?>"><i class="fas fa-money-check mr-1"></i> Holerites</a>
                <div class="btn-group">
                    <button type="button" class="btn btn-outline-secondary dropdown-toggle" id="btn_exportar" data-toggle="dropdown" aria-expanded="false" disabled title="Faça a prévia para exportar">
                        <i class="fas fa-file-export mr-1"></i> Exportar prévia
                    </button>
                    <div class="dropdown-menu dropdown-menu-right">
                        <a class="dropdown-item btn-exportar" href="#" data-formato="xlsx"><i class="fas fa-file-excel text-success mr-2"></i>Planilha Excel (XLSX)</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="csv"><i class="fas fa-file-csv text-secondary mr-2"></i>CSV</a>
                        <a class="dropdown-item btn-exportar" href="#" data-formato="pdf"><i class="fas fa-file-pdf text-danger mr-2"></i>Relatório em PDF</a>
                    </div>
                </div>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <form id="ih_form" novalidate onsubmit="return false">
            <div class="card">
                <div class="card-header"><h2 class="card-title">Arquivo da folha</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-md-4 col-xl-3">
                            <div class="form-group">
                                <label for="ih_sistema" class="obrigatorio">Sistema de folha</label>
                                <select id="ih_sistema" class="form-control"><option value="">Escolha…</option></select>
                            </div>
                        </div>
                        <div class="col-12 col-md-8 col-xl-5">
                            <div class="form-group">
                                <label for="ih_arquivo" class="obrigatorio">Arquivo</label>
                                <div class="custom-file">
                                    <input type="file" class="custom-file-input" id="ih_arquivo">
                                    <label class="custom-file-label text-truncate" for="ih_arquivo" data-browse="Escolher">Escolha o arquivo…</label>
                                </div>
                                <div class="ajuda" id="ih_ajuda_arquivo"></div>
                            </div>
                        </div>
                        <div class="col-12 col-sm-6 col-md-4 col-xl-2">
                            <div class="form-group">
                                <label for="ih_competencia" class="obrigatorio">Competência</label>
                                <input type="month" id="ih_competencia" class="form-control">
                            </div>
                        </div>
                        <div class="col-12 col-md-8 col-xl-4">
                            <div class="form-group">
                                <label for="ih_existentes">Holerite que já existe na competência</label>
                                <select id="ih_existentes" class="form-control" data-segmentos>
                                    <option value="pular" selected>Pular</option>
                                    <option value="substituir" data-rotulo="Substituir">Substituir o importado antes</option>
                                </select>
                                <div class="ajuda">Só o importado antes é substituído. O digitado à mão e o que já gerou pagamento ficam como estão.</div>
                            </div>
                        </div>
                        <div class="col-12 col-xl-8">
                            <div class="form-group pt-xl-4">
                                <div class="custom-control custom-switch">
                                    <input type="checkbox" class="custom-control-input" id="ih_decimo">
                                    <label class="custom-control-label" for="ih_decimo">O arquivo é do 13º salário</label>
                                </div>
                                <div class="ajuda">Entra na competência de dezembro, com a identificação na observação, sem mexer no holerite normal do mês.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div id="ih_previa" hidden>
                <div id="ih_avisos" aria-live="polite"></div>
                <div id="ih_codigos"></div>
                <section class="card tn-card-grid" aria-label="Prévia da importação">
                    <div class="card-header d-flex flex-wrap align-items-center" style="gap:.5rem">
                        <h2 class="card-title mr-auto">Prévia <small class="text-muted" id="ih_titulo"></small></h2>
                        <select id="ih_mostrar" class="form-control form-control-sm w-auto" aria-label="Mostrar">
                            <option value="">Todos os funcionários</option>
                            <option value="entra">Só os que entram</option>
                            <option value="fora">Só os que ficam de fora</option>
                        </select>
                    </div>
                    <div class="card-body">
                        <div class="pd-indicadores px-3 pb-3" id="ih_resumo"></div>
                        <div id="ih_grid"></div>
                    </div>
                </section>
            </div>

            <div class="barra-acoes">
                <button type="button" id="btn_limpar" class="btn btn-outline-secondary">Limpar</button>
                <button type="button" id="btn_previa" class="btn btn-primary"><i class="fas fa-eye mr-1"></i> Ver prévia</button>
                <button type="button" id="btn_importar" class="btn btn-primary" hidden><i class="fas fa-file-import mr-1"></i> <span>Importar</span></button>
            </div>
        </form>
    </div>
</div>

<?= $this->endSection() ?>
