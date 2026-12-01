import { api_get } from "../../helpers/api/get.js";

/**
 * Utilitário modular para gerenciar modais mobile com paginação server-side,
 * debounce de busca, suporte a busca exata por código com pontuação e
 * prevenção de rolagem indesejada na tela de fundo (scroll chaining).
 */
export function configurarListagemModalMobile(config) {
    const {
        modalId,             // ex: '#modal-cliente'
        inputId,             // ex: '#m_busca-clientes'
        listaId,             // ex: '#lista-clientes'
        endpoint,            // ex: '/cliente/'
        getExtraParams = () => ({}),
        renderItem,          // função (item, index) => HTML string
        onSelectItem,        // função (item, $el) => void
        placeholder = 'Buscar por código ou descrição...',
        limitDefault = 10,
        emptyMessage = 'Nenhum registro encontrado.'
    } = config;

    let paginaAtual = 1;
    let limit = limitDefault;
    let totalRegistros = 0;
    let timeoutBusca = null;
    let dadosAtuais = [];
    let eventosVinculados = false;

    const $modal = $(modalId);
    const $input = $(inputId);
    const $lista = $(listaId);
    const containerId = 'paginacao_' + modalId.replace('#', '').replace(/-/g, '_');

    function prepararUI() {
        // Envolve o input de busca se ainda não tiver estrutura completa com botão de limpar e aviso
        if ($input.parent().is('.input-group') === false) {
            $input.attr('placeholder', placeholder);
            const $wrapper = $('<div class="input-group input-group-sm"></div>');
            const $btnLimpar = $('<div class="input-group-append"><button type="button" class="btn btn-default btn-limpar-busca-dyn" title="Limpar"><i class="fas fa-times"></i></button></div>');
            $input.wrap($wrapper);
            $input.after($btnLimpar);
            
            const $dica = $(
                '<small class="form-text text-muted mt-1">' +
                '  <i class="fas fa-info-circle text-primary"></i> Busca exata: digite o código seguido de caractere especial (ex: <code>10.</code> ou <code>10#</code>).' +
                '</small>'
            );
            $input.closest('.input-group').after($dica);
        }

        // Injetar container de paginação se ainda não existir
        if ($modal.find('#' + containerId).length === 0) {
            const htmlPaginacao = `
                <div id="${containerId}" class="border-top pt-2 mt-2">
                    <div class="d-flex justify-content-between align-items-center mb-2 flex-wrap">
                        <div class="text-muted small pag-info">Mostrando 0 de 0</div>
                        <div class="d-flex align-items-center">
                            <label class="small text-muted mb-0 mr-1">Por pág.:</label>
                            <select class="form-control form-control-sm select-limit" style="width: auto; height: 28px; padding: 2px 6px;">
                                <option value="10" ${limit === 10 ? 'selected' : ''}>10</option>
                                <option value="25" ${limit === 25 ? 'selected' : ''}>25</option>
                                <option value="50" ${limit === 50 ? 'selected' : ''}>50</option>
                            </select>
                        </div>
                    </div>
                    <nav class="d-flex justify-content-center">
                        <ul class="pagination pagination-sm mb-0">
                            <li class="page-item btn-primeira">
                                <a class="page-link" href="javascript:void(0)" title="Primeira página"><i class="fas fa-angle-double-left"></i></a>
                            </li>
                            <li class="page-item btn-anterior">
                                <a class="page-link" href="javascript:void(0)" title="Página anterior"><i class="fas fa-angle-left"></i></a>
                            </li>
                            <li class="page-item disabled btn-atual">
                                <span class="page-link text-dark font-weight-bold pag-texto-atual">Página 1 de 1</span>
                            </li>
                            <li class="page-item btn-proxima">
                                <a class="page-link" href="javascript:void(0)" title="Próxima página"><i class="fas fa-angle-right"></i></a>
                            </li>
                            <li class="page-item btn-ultima">
                                <a class="page-link" href="javascript:void(0)" title="Última página"><i class="fas fa-angle-double-right"></i></a>
                            </li>
                        </ul>
                    </nav>
                </div>
            `;
            $lista.after(htmlPaginacao);
        }

        // Garante que o dialog seja rolável e o modal isole touch
        $modal.find('.modal-dialog').addClass('modal-dialog-scrollable');
    }

    function atualizarBarraPaginacao() {
        const $container = $('#' + containerId);
        const totalPaginas = Math.ceil(totalRegistros / limit) || 1;
        if (paginaAtual > totalPaginas) paginaAtual = totalPaginas;

        const inicio = totalRegistros > 0 ? (paginaAtual - 1) * limit + 1 : 0;
        const fim = Math.min(paginaAtual * limit, totalRegistros);

        $container.find('.pag-info').text(`Exibindo ${inicio} a ${fim} de ${totalRegistros}`);
        $container.find('.pag-texto-atual').text(`Página ${paginaAtual} de ${totalPaginas}`);

        $container.find('.btn-primeira, .btn-anterior').toggleClass('disabled', paginaAtual <= 1);
        $container.find('.btn-proxima, .btn-ultima').toggleClass('disabled', paginaAtual >= totalPaginas);
    }

    function carregar(pagina = 1) {
        paginaAtual = pagina;
        const offset = (paginaAtual - 1) * limit;
        const termo = $input.val() ? $input.val().trim() : '';

        const params = {
            offset: offset,
            limit: limit,
            texto: termo,
            ...getExtraParams()
        };

        $lista.html(
            '<li class="list-group-item text-center py-4 text-muted">' +
            '  <div class="spinner-border spinner-border-sm text-primary" role="status"></div> Carregando...' +
            '</li>'
        );

        api_get(endpoint, params).then(response => {
            let data = [];
            if (response) {
                if (Array.isArray(response)) {
                    data = response;
                    totalRegistros = response.length;
                } else if (Array.isArray(response.data)) {
                    data = response.data;
                    totalRegistros = typeof response.total !== 'undefined' 
                        ? parseInt(response.total) 
                        : (typeof response.count !== 'undefined' ? parseInt(response.count) : data.length);
                }
            }
            dadosAtuais = data;

            if (data.length === 0) {
                $lista.html(`<li class="list-group-item text-center py-4 text-muted">${emptyMessage}</li>`);
            } else {
                let html = '';
                data.forEach((item, index) => {
                    html += renderItem(item, index);
                });
                $lista.html(html);
            }

            atualizarBarraPaginacao();
            $modal.find('.modal-body').scrollTop(0);
        }).catch(err => {
            console.error(`Erro ao carregar dados de ${endpoint}:`, err);
            $lista.html('<li class="list-group-item text-center py-4 text-danger">Erro ao carregar dados.</li>');
        });
    }

    function vincularEventos() {
        if (eventosVinculados) return;
        eventosVinculados = true;

        prepararUI();

        const $container = $('#' + containerId);

        // Busca com debounce para digitação fluida
        $input.off('input keyup').on('input', function() {
            clearTimeout(timeoutBusca);
            timeoutBusca = setTimeout(() => {
                carregar(1);
            }, 350);
        });

        // Botão de limpar busca
        $modal.on('click', '.btn-limpar-busca-dyn', function() {
            $input.val('').focus();
            carregar(1);
        });

        // Seletor de limite por página
        $container.find('.select-limit').off('change').on('change', function() {
            limit = parseInt($(this).val()) || 10;
            carregar(1);
        });

        // Botões de navegação
        $container.find('.btn-primeira').off('click').on('click', function() {
            if (!$(this).hasClass('disabled') && paginaAtual > 1) carregar(1);
        });
        $container.find('.btn-anterior').off('click').on('click', function() {
            if (!$(this).hasClass('disabled') && paginaAtual > 1) carregar(paginaAtual - 1);
        });
        $container.find('.btn-proxima').off('click').on('click', function() {
            const totalPaginas = Math.ceil(totalRegistros / limit) || 1;
            if (!$(this).hasClass('disabled') && paginaAtual < totalPaginas) carregar(paginaAtual + 1);
        });
        $container.find('.btn-ultima').off('click').on('click', function() {
            const totalPaginas = Math.ceil(totalRegistros / limit) || 1;
            if (!$(this).hasClass('disabled') && paginaAtual < totalPaginas) carregar(totalPaginas);
        });

        // Seleção de item na lista
        $lista.off('click', 'li').on('click', 'li', function(e) {
            if ($(e.target).closest('.btn-edit-cliente').length) return;

            const idx = $(this).index();
            const item = dadosAtuais[idx];
            if (item) {
                onSelectItem(item, $(this));
                $modal.modal('hide');
            }
        });

        // Manter a classe modal-open no body sempre que um modal for aberto ou fechado
        $modal.off('shown.bs.modal').on('shown.bs.modal', function() {
            $('body').addClass('modal-open');
            $input.trigger('focus');
        });

        $(document).on('hidden.bs.modal', function() {
            if ($('.modal:visible').length) {
                $('body').addClass('modal-open');
            }
        });
    }

    function abrirModal() {
        vincularEventos();
        prepararUI();
        $modal.modal('show');
        carregar(1);
    }

    return {
        abrirModal,
        carregar,
        vincularEventos
    };
}
