<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div class="tn-titulo">
                <h1>Importar contas a pagar</h1>
                <p>Lança vários títulos a pagar de uma vez a partir de uma planilha (XLSX, XLS ou CSV), no mesmo layout do SAX desktop.</p>
            </div>
            <div class="tela-acoes">
                <?= botao_ajuda('saxweb-importar-contas-a-pagar', 'a importação de contas a pagar') ?>
                <a href="<?= base_url('financial/payables_import/modelo') ?>" class="btn btn-outline-secondary"><i class="fas fa-file-excel mr-1 text-success"></i> Baixar modelo</a>
            </div>
        </div>
    </div>
</div>

<div class="content tela">
    <div class="container-fluid">
        <div class="card">
            <div class="card-header"><h2 class="card-title">1. Arquivo</h2></div>
            <div class="card-body pb-1">
                <div class="row align-items-end">
                    <div class="col-12 col-md-8">
                        <div class="form-group">
                            <label for="arquivo" class="obrigatorio">Planilha</label>
                            <div class="custom-file">
                                <input type="file" class="custom-file-input" id="arquivo" accept=".xlsx,.xls,.csv,.txt">
                                <label class="custom-file-label" for="arquivo" data-browse="Escolher">Escolha o arquivo…</label>
                            </div>
                        </div>
                    </div>
                    <div class="col-12 col-md-4">
                        <div class="form-group"><button type="button" class="btn btn-outline-primary btn-block" id="btnConferir" disabled><i class="fas fa-tasks mr-1"></i> Conferir planilha</button></div>
                    </div>
                </div>
                <details class="mb-3">
                    <summary class="text-muted">Layout das colunas (primeira linha da planilha)</summary>
                    <div class="table-responsive mt-2">
                        <table class="table table-sm table-bordered mb-1 small">
                            <thead><tr><?php foreach ($colunas as $c): ?><th class="text-nowrap"><?= esc($c) ?></th><?php endforeach ?></tr></thead>
                        </table>
                    </div>
                    <ul class="ajuda mb-0 pl-3">
                        <li><strong>FILIAL</strong>: código da empresa (vazio = 1). <strong>FORNECEDOR</strong>: código; vazio usa o <strong>CNPJ/CPF</strong> para achar o fornecedor. <strong>NOME</strong> é só para conferência.</li>
                        <li><strong>VALOR</strong>: 1.234,56 ou 1234.56. <strong>VENCIMENTO</strong> e <strong>DATA_LANCAMENTO</strong>: DD/MM/AAAA (lançamento vazio = hoje). <strong>COMPETENCIA</strong>: MM/AAAA (vazia = mês do vencimento).</li>
                        <li><strong>CENTRO_CUSTO</strong>: código do centro de custo. <strong>PLANO_FINANCEIRO</strong>: código do plano financeiro (conta de lançamento). <strong>TIPO_PAGAMENTO</strong>, <strong>SERIE</strong>, <strong>PROJETO</strong> e <strong>ATIVIDADE</strong>: códigos (opcionais).</li>
                    </ul>
                </details>
            </div>
        </div>

        <div class="card d-none" id="card_conferencia">
            <div class="card-header d-flex flex-wrap align-items-center">
                <h2 class="card-title mr-auto">2. Conferência <small class="text-muted" id="nome_arquivo"></small></h2>
                <select id="filtro_situacao" class="form-control form-control-sm w-auto" data-segmentos>
                    <option value="" selected>Todas</option>
                    <option value="erro">Com erro</option>
                    <option value="aviso">Com aviso</option>
                </select>
            </div>
            <div class="card-body pb-2">
                <div class="pd-indicadores mb-3" id="resumo"></div>
                <div class="table-responsive">
                    <table class="table grid-padrao table-sm mb-0" id="grid">
                        <thead>
                            <tr><th>Linha</th><th>Fornecedor</th><th>Documento</th><th class="text-right">Valor</th><th>Vencimento</th><th>Classificação</th><th>Situação</th></tr>
                        </thead>
                        <tbody></tbody>
                    </table>
                </div>
            </div>
        </div>

        <div class="barra-acoes">
            <a href="<?= base_url('financial/payments') ?>" class="btn btn-outline-secondary"><i class="fas fa-list mr-1"></i> Contas a pagar</a>
            <button type="button" class="btn btn-primary" id="btnImportar" disabled><i class="fas fa-file-import mr-1"></i> Importar</button>
        </div>
    </div>
</div>

<?= $this->endSection() ?>
