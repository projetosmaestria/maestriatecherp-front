<?php
/*
 * Editor do texto com tags (public/dist/js/param/editor_tags.js): abas Texto e Prévia, o formato e a lista de tags.
 * Usado nos textos dos documentos de cada empresa (param/company_text) e na notificação de tarefas.
 */
?>
<style>
    .editor-tags textarea { font-family: SFMono-Regular, Menlo, Consolas, "Courier New", monospace; font-size: .85rem; min-height: 26rem; white-space: pre; overflow: auto; }
    .editor-tags .lista-tags { max-height: 21rem; overflow: auto; border: 1px solid #dee2e6; border-radius: .25rem; padding: .25rem .5rem; }
    .editor-tags .lista-tags summary { font-weight: 600; font-size: .85rem; padding: .3rem 0; cursor: pointer; }
    .editor-tags .lista-tags button { display: block; width: 100%; text-align: left; border: 0; background: none; padding: .3rem .25rem; font-size: .85rem; border-radius: .2rem; }
    .editor-tags .lista-tags button:hover, .editor-tags .lista-tags button:focus { background: #eef2f6; }
    .editor-tags .lista-tags code { display: inline-block; min-width: 2.4rem; }
    .editor-tags iframe { width: 100%; height: 32rem; border: 1px solid #dee2e6; border-radius: .25rem; background: #fff; }
    .editor-tags pre { min-height: 26rem; max-height: 32rem; border: 1px solid #dee2e6; border-radius: .25rem; background: #fff; padding: .75rem; font-size: .8rem; }
    @media (max-width: 767.98px) { .editor-tags textarea, .editor-tags pre { min-height: 16rem; } .editor-tags .lista-tags { max-height: 14rem; } }
</style>
<div class="editor-tags">
    <div class="d-flex flex-wrap align-items-end justify-content-between mb-2">
        <div class="form-group mb-2 mr-3">
            <label for="forma">Formato</label>
            <select id="forma" class="form-control" data-segmentos>
                <option value="H" selected>HTML</option>
                <option value="M">Texto (matricial)</option>
            </select>
        </div>
        <button type="button" id="btnSugestao" class="btn btn-sm btn-outline-secondary mb-2"><i class="fas fa-magic mr-1"></i> Usar o texto sugerido</button>
    </div>
    <ul class="nav nav-tabs" role="tablist">
        <li class="nav-item"><a class="nav-link active" id="link_texto" data-toggle="tab" href="#aba_texto" role="tab" aria-controls="aba_texto" aria-selected="true">Texto</a></li>
        <li class="nav-item"><a class="nav-link" id="link_previa" data-toggle="tab" href="#aba_previa" role="tab" aria-controls="aba_previa" aria-selected="false">Prévia</a></li>
    </ul>
    <div class="tab-content pt-3">
        <div class="tab-pane fade show active" id="aba_texto" role="tabpanel" aria-labelledby="link_texto">
            <div class="row">
                <div class="col-lg-8 mb-3">
                    <label for="texto" class="sr-only">Texto</label>
                    <textarea id="texto" class="form-control" spellcheck="false"></textarea>
                </div>
                <div class="col-lg-4">
                    <div class="form-group mb-2">
                        <label for="busca_tag">Inserir informação (tag)</label>
                        <input type="search" id="busca_tag" class="form-control form-control-sm" placeholder="Procurar: nome, valor, data..." autocomplete="off">
                    </div>
                    <div id="tags" class="lista-tags"></div>
                    <div class="form-group mt-2 mb-0">
                        <label for="largura_tag">Largura da informação</label>
                        <input type="number" id="largura_tag" class="form-control form-control-sm" min="0" max="999" value="0" inputmode="numeric">
                        <small class="ajuda">0 = a informação inteira. Outro número = exatamente esse tanto de caracteres, para alinhar textos de impressora matricial.</small>
                    </div>
                </div>
            </div>
        </div>
        <div class="tab-pane fade" id="aba_previa" role="tabpanel" aria-labelledby="link_previa">
            <p class="text-muted small mb-2">Com dados de exemplo e o texto que está na tela, mesmo sem salvar.</p>
            <p class="alert alert-warning py-2 d-none" id="tags_desconhecidas"></p>
            <iframe id="previa_html" sandbox="" title="Prévia do documento"></iframe>
            <pre id="previa_texto" class="d-none"></pre>
        </div>
    </div>
</div>
