<?= $this->extend('templates/admin_template') ?>

<?= $this->section('content') ?>
<?php
$leitura = $method == 'view';
$bloqueio = $leitura ? 'disabled' : '';
$titulo = ['create' => 'Novo modelo de documento', 'edit' => 'Editar modelo de documento', 'view' => 'Modelo de documento'][$method] ?? 'Modelo de documento';
$dados = [];
foreach (['copiar', 'desktop', 'arquivo', 'tipo'] as $k) {
    if (isset($$k)) {
        $dados[] = 'data-' . $k . '="' . esc($$k) . '"';
    }
}
?>
<link rel="stylesheet" href="<?= esc($jodit_css) ?>">

<div class="content-header">
    <div class="container-fluid">
        <div class="tela-cabecalho">
            <div>
                <h1><?= $titulo ?><?= isset($id) ? ' <small class="text-muted">nº ' . esc($id) . '</small>' : '' ?> <span class="badge badge-warning d-none" id="selo_padrao"><i class="fas fa-star mr-1"></i>Padrão</span></h1>
            </div>
            <div class="custom-control custom-switch" title="Modelo inativo não aparece na escolha ao imprimir">
                <input type="checkbox" class="custom-control-input" id="ativo" checked <?= $bloqueio ?>>
                <label class="custom-control-label" for="ativo">Modelo ativo</label>
            </div>
        </div>
    </div>
</div>

<div class="content tela" data-modo="<?= esc($method) ?>" <?= implode(' ', $dados) ?> <?= bloqueio_permissao('1034.03', 'data-aviso-alterar') ?> <?= bloqueio_permissao('1034.07', 'data-aviso-padrao') ?>>
    <div class="container-fluid">
        <form id="form-modelo" novalidate onsubmit="return false">
            <?php if ($method == 'view' || $method == 'edit'): ?>
                <input type="hidden" id="id" value="<?= esc($id) ?>">
            <?php endif ?>

            <div class="alert alert-warning d-none" id="aviso_revisao" role="status"></div>
            <div class="alert alert-info d-none d-md-none" id="aviso_celular" role="status">
                <i class="fas fa-mobile-alt mr-1"></i> No celular dá para conferir o modelo e gerar a prévia; para editar o texto, prefira o computador.
            </div>

            <div class="card">
                <div class="card-header"><h2 class="card-title">Modelo</h2></div>
                <div class="card-body pb-1">
                    <div class="row">
                        <div class="col-12 col-lg-5">
                            <div class="form-group">
                                <label for="descricao" class="obrigatorio">Descrição</label>
                                <input type="text" class="form-control" id="descricao" maxlength="100" autocomplete="off" placeholder="Ex.: Contrato de prestação de serviços" <?= $bloqueio ?>>
                                <div class="ajuda">Nome que aparece na escolha do modelo ao imprimir. Não repete no mesmo tipo e empresa.</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-3">
                            <div class="form-group">
                                <label for="tipo" class="obrigatorio">Tipo de documento</label>
                                <select class="form-control" id="tipo" <?= $method == 'create' ? '' : 'disabled' ?>>
                                    <option value="orcamento_venda">Orçamento de venda</option>
                                    <option value="pedido_venda">Pedido de venda</option>
                                    <option value="contrato_venda">Contrato de venda</option>
                                    <option value="ordem_servico">Ordem de serviço</option>
                                    <option value="devolucao_venda">Devolução de venda</option>
                                    <option value="ordem_producao">Ordem de produção</option>
                                    <option value="termo_livro_fiscal">Termo do livro fiscal</option>
                                    <option value="recibo_recebimento">Recibo de recebimento</option>
                                </select>
                                <div class="ajuda">Define as variáveis disponíveis. Não muda depois de criado (use Duplicar).</div>
                            </div>
                        </div>
                        <div class="col-12 col-md-6 col-lg-4">
                            <div class="form-group">
                                <label for="filial">Empresa</label>
                                <select class="form-control" id="filial" <?= $bloqueio ?>>
                                    <option value="0">Todas as empresas</option>
                                </select>
                                <div class="ajuda">O modelo de uma empresa vale antes do de "todas" na escolha do padrão.</div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            <div class="md-area" id="area_editor">
                <div class="card md-card-editor">
                    <div class="card-header md-cabecalho-editor">
                        <div class="md-abas" role="tablist" aria-label="Parte do documento">
                            <button type="button" class="btn btn-sm btn-primary" data-area="conteudo" role="tab" aria-selected="true">Documento</button>
                            <button type="button" class="btn btn-sm btn-outline-secondary" data-area="cabecalho" role="tab" aria-selected="false">Cabeçalho</button>
                            <button type="button" class="btn btn-sm btn-outline-secondary" data-area="rodape" role="tab" aria-selected="false">Rodapé</button>
                        </div>
                        <div class="md-acoes-editor">
                            <button type="button" class="btn btn-sm btn-outline-secondary d-xl-none" id="btn_painel" aria-controls="painel_variaveis_wrap" aria-expanded="false">
                                <i class="fas fa-th-list mr-1"></i> Variáveis e blocos
                            </button>
                            <div class="btn-group">
                                <button type="button" class="btn btn-sm btn-outline-primary" id="btn_previa_ficticia" title="PDF com dados fictícios, pelo mesmo caminho da impressão">
                                    <i class="fas fa-file-pdf mr-1"></i> Prévia em PDF
                                </button>
                                <button type="button" class="btn btn-sm btn-outline-primary dropdown-toggle dropdown-toggle-split" data-toggle="dropdown" aria-expanded="false"><span class="sr-only">Mais prévias</span></button>
                                <div class="dropdown-menu dropdown-menu-right">
                                    <a class="dropdown-item" href="#" id="btn_previa_registro"><i class="fas fa-search mr-2"></i>Com um registro real…</a>
                                    <a class="dropdown-item" href="#" id="btn_previa_ficticia2"><i class="fas fa-flask mr-2"></i>Com dados fictícios</a>
                                </div>
                            </div>
                        </div>
                    </div>
                    <div class="card-body p-0">
                        <p class="ajuda md-ajuda-area px-3 pt-2 mb-0" id="ajuda_area"></p>
                        <div class="md-folha" id="folha">
                            <div class="md-editor" data-area="conteudo"><textarea id="editor_conteudo"></textarea></div>
                            <div class="md-editor d-none" data-area="cabecalho"><textarea id="editor_cabecalho"></textarea></div>
                            <div class="md-editor d-none" data-area="rodape"><textarea id="editor_rodape"></textarea></div>
                        </div>
                        <div class="campo-alerta d-none mx-3 mb-2" id="alerta_modelo"></div>
                    </div>
                </div>

                <aside class="md-painel" id="painel_variaveis_wrap" aria-label="Variáveis e blocos prontos">
                    <div class="card mb-0">
                        <div class="card-header md-painel-topo">
                            <div class="md-abas" role="tablist">
                                <button type="button" class="btn btn-sm btn-primary" data-painel="variaveis">Variáveis</button>
                                <button type="button" class="btn btn-sm btn-outline-secondary" data-painel="blocos">Blocos prontos</button>
                            </div>
                            <button type="button" class="close d-xl-none" id="btn_fechar_painel" aria-label="Fechar"><span aria-hidden="true">&times;</span></button>
                        </div>
                        <div class="card-body">
                            <div data-painel-corpo="variaveis">
                                <div class="campo-busca-icone mb-2">
                                    <i class="fas fa-search" aria-hidden="true"></i>
                                    <input type="search" id="busca_variavel" class="form-control form-control-sm" placeholder="Buscar variável" autocomplete="off">
                                </div>
                                <p class="ajuda mt-0"><?= $leitura ? 'Dados trocados pelo cadastro na hora de imprimir.' : 'Clique para inserir onde está o cursor. No documento, a variável aparece como uma etiqueta e é trocada pelo dado do registro ao imprimir.' ?></p>
                                <div id="painel_variaveis" class="md-variaveis"><span class="text-muted">Carregando…</span></div>
                            </div>
                            <div data-painel-corpo="blocos" class="d-none">
                                <p class="ajuda mt-0">Trechos prontos com as variáveis já no lugar. Depois de inserir, ajuste o texto como quiser.</p>
                                <div id="painel_blocos" class="md-blocos"></div>
                            </div>
                        </div>
                    </div>
                </aside>
            </div>

            <div class="secoes-recolhiveis mt-3">
                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_pagina" role="button" aria-expanded="false" aria-controls="secao_pagina">
                            <span>Página <small class="d-none d-md-inline">· A4, orientação, margens, cabeçalho, rodapé e fonte</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_pagina" class="collapse">
                        <div class="card-body pb-1">
                            <div class="row">
                                <div class="col-6 col-md-3 form-group">
                                    <label for="pg_orientacao">Orientação (A4)</label>
                                    <select id="pg_orientacao" class="form-control" data-segmentos <?= $bloqueio ?>>
                                        <option value="retrato">Retrato</option>
                                        <option value="paisagem">Paisagem</option>
                                    </select>
                                </div>
                                <div class="col-6 col-md-3 form-group">
                                    <label for="pg_fonte_tamanho">Tamanho da fonte (pt)</label>
                                    <input type="number" id="pg_fonte_tamanho" class="form-control" min="7" max="16" <?= $bloqueio ?>>
                                </div>
                                <div class="col-6 col-md-3 form-group">
                                    <label for="pg_altura_cabecalho">Altura do cabeçalho (mm)</label>
                                    <input type="number" id="pg_altura_cabecalho" class="form-control" min="0" max="80" <?= $bloqueio ?>>
                                    <div class="ajuda">0 = sem cabeçalho.</div>
                                </div>
                                <div class="col-6 col-md-3 form-group">
                                    <label for="pg_altura_rodape">Altura do rodapé (mm)</label>
                                    <input type="number" id="pg_altura_rodape" class="form-control" min="0" max="60" <?= $bloqueio ?>>
                                    <div class="ajuda">0 = sem rodapé.</div>
                                </div>
                            </div>
                            <div class="row">
                                <?php foreach (['superior' => 'Margem superior', 'inferior' => 'Margem inferior', 'esquerda' => 'Margem esquerda', 'direita' => 'Margem direita'] as $lado => $rotulo): ?>
                                    <div class="col-6 col-md-3 form-group">
                                        <label for="pg_margem_<?= $lado ?>"><?= $rotulo ?> (mm)</label>
                                        <input type="number" id="pg_margem_<?= $lado ?>" class="form-control" min="5" max="50" <?= $bloqueio ?>>
                                    </div>
                                <?php endforeach ?>
                            </div>
                            <p class="ajuda">O cabeçalho e o rodapé se repetem em todas as páginas do PDF; use "Página X de Y" (grupo Página) no rodapé.</p>
                        </div>
                    </div>
                </div>

                <div class="card">
                    <div class="card-header">
                        <a data-toggle="collapse" href="#secao_liberacao" role="button" aria-expanded="false" aria-controls="secao_liberacao">
                            <span>Liberação <small class="d-none d-md-inline">· quem pode imprimir com este modelo</small></span>
                            <i class="fas fa-angle-down"></i>
                        </a>
                    </div>
                    <div id="secao_liberacao" class="collapse">
                        <div class="card-body">
                            <div class="custom-control custom-switch mb-2">
                                <input type="checkbox" class="custom-control-input" id="todos" <?= $bloqueio ?>>
                                <label class="custom-control-label" for="todos">Liberado para todos os usuários</label>
                            </div>
                            <p class="ajuda">Como no SAX desktop: quem não é supervisor só imprime com os modelos liberados a ele. Supervisores usam todos.</p>
                            <div id="lista_usuarios" class="md-usuarios"></div>
                            <?php if (!$leitura): ?>
                                <button type="button" class="btn btn-sm btn-outline-secondary mt-2" id="btn_adicionar_usuario"><i class="fas fa-user-plus mr-1"></i> Adicionar usuário</button>
                            <?php endif ?>
                        </div>
                    </div>
                </div>

                <?php if ($method != 'create'): ?>
                    <div class="card">
                        <div class="card-header">
                            <a data-toggle="collapse" href="#secao_versoes" role="button" aria-expanded="false" aria-controls="secao_versoes">
                                <span>Versões <small class="d-none d-md-inline">· cada gravação guarda a anterior</small></span>
                                <i class="fas fa-angle-down"></i>
                            </a>
                        </div>
                        <div id="secao_versoes" class="collapse">
                            <div class="card-body" id="lista_versoes"><span class="text-muted">Carregando…</span></div>
                        </div>
                    </div>
                    <?= $this->include('includes/historico_alteracoes') ?>
                <?php endif ?>
            </div>

            <div class="barra-acoes">
                <?php if ($leitura): ?>
                    <a href="<?= base_url('param/document_models') ?>" class="btn btn-outline-secondary"><i class="fas fa-arrow-left mr-1"></i> Voltar</a>
                    <button type="button" class="btn btn-outline-secondary" id="btn_arquivo"><i class="fas fa-file-download mr-1"></i> Arquivo do modelo</button>
                    <a <?= bloqueio_permissao('1034.03') ?> href="<?= base_url('param/document_models/edit/' . $id) ?>" class="btn btn-primary"><i class="fas fa-pen mr-1"></i> Editar</a>
                <?php else: ?>
                    <a href="<?= base_url('param/document_models') ?>" class="btn btn-outline-secondary">Cancelar</a>
                    <button type="button" id="btn_salvar" class="btn btn-primary"><i class="fas fa-save mr-1"></i> Salvar</button>
                <?php endif ?>
            </div>
        </form>
    </div>
</div>
<div class="md-fundo-painel d-none" id="fundo_painel"></div>
<?= $this->endSection() ?>
