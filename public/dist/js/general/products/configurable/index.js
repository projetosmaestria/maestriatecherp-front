import { datatable_html_configurable, datatable_configurable } from "../utils/datatable_configurable.js";
import { filters } from "../../../helpers/filters.js";
import { api_get } from "../../../helpers/api/get.js";

var dataTable;

// Função para detectar dispositivos móveis
function isMobileDevice() {
    return (typeof window.orientation !== "undefined") || 
           (navigator.userAgent.indexOf('IEMobile') !== -1) ||
           (window.innerWidth <= 768);
}

// Renderização de cards de produtos para visualização mobile
function renderCards(data, total, currentPage, pageLength) {
    const container = $('#cards-container');
    container.empty();

    if (!data || data.length === 0) {
        container.html(`
            <div class="col-12 text-center py-4">
                <p class="text-muted"><i class="fas fa-box-open fa-2x mb-2 d-block"></i>Nenhum produto encontrado</p>
            </div>
        `);
        $('#cards-pagination').html('');
        return;
    }

    data.forEach(item => {
        const codigo = item[1] || '';
        const codBarra = item[2] || '-';
        const descricao = item[3] || 'Sem descrição';
        const ident1 = item[4] || '';
        const ident2 = item[5] || '';
        const isAtivo = (item[6] === 'Sim');
        const statusBadge = isAtivo 
            ? '<span class="badge badge-success">Ativo</span>' 
            : '<span class="badge badge-secondary">Inativo</span>';
        const dataCadastro = item[7] || '-';
        const acoesHtml = item[8] || '';

        const card = `
            <div class="col-12 mb-3">
                <div class="card shadow-sm border">
                    <div class="card-header bg-primary text-white d-flex justify-content-between align-items-center">
                        <span class="font-weight-bold">Cód: ${codigo}</span>
                        <div>${statusBadge}</div>
                    </div>
                    <div class="card-body">
                        <h6 class="font-weight-bold mb-2 text-dark" title="${descricao}">${descricao}</h6>
                        <div class="row pt-2 border-top">
                            <div class="col-12 col-md-6">
                                <p class="mb-1"><strong>Cód. Barra:</strong> ${codBarra}</p>
                                ${ident1 ? `<p class="mb-1"><strong>Ident. 1:</strong> ${ident1}</p>` : ''}
                                ${ident2 ? `<p class="mb-1"><strong>Ident. 2:</strong> ${ident2}</p>` : ''}
                            </div>
                            <div class="col-12 col-md-6">
                                <p class="mb-1"><strong>Cadastro:</strong> ${dataCadastro}</p>
                            </div>
                        </div>
                    </div>
                    <div class="card-footer bg-light d-flex justify-content-end">
                        ${acoesHtml}
                    </div>
                </div>
            </div>
        `;
        container.append(card);
    });

    renderCardsPagination(total, currentPage, pageLength);
}

// Renderização da paginação mobile
function renderCardsPagination(total, currentPage, pageLength) {
    const totalPages = Math.ceil(total / pageLength);

    if (totalPages <= 1) {
        $('#cards-pagination').html('');
        return;
    }

    let paginationHtml = `
        <div id="mobile-pagination">
            <a href="#" class="paginate_button previous ${currentPage === 0 ? 'disabled' : ''}" data-page="${currentPage - 1}">
                <i class="fas fa-chevron-left"></i>
            </a>
    `;

    if (totalPages > 0) {
        paginationHtml += `
            <a href="#" class="paginate_button ${currentPage === 0 ? 'current' : ''}" data-page="0">1</a>
        `;
    }

    let startPage = Math.max(1, currentPage - 1);
    let endPage = Math.min(totalPages - 1, currentPage + 1);

    if (endPage - startPage < 4 && totalPages > 5) {
        if (currentPage < 3) {
            endPage = Math.min(4, totalPages - 1);
        } else if (currentPage > totalPages - 4) {
            startPage = Math.max(totalPages - 5, 1);
        }
    }

    if (startPage > 1) {
        paginationHtml += `<span class="paginate_ellipsis">…</span>`;
    }

    for (let i = startPage; i <= endPage; i++) {
        if (i > 0 && i < totalPages - 1) {
            paginationHtml += `
                <a href="#" class="paginate_button ${i === currentPage ? 'current' : ''}" data-page="${i}">${i + 1}</a>
            `;
        }
    }

    if (endPage < totalPages - 2) {
        paginationHtml += `<span class="paginate_ellipsis">…</span>`;
    }

    if (totalPages > 1) {
        paginationHtml += `
            <a href="#" class="paginate_button ${currentPage === totalPages - 1 ? 'current' : ''}" data-page="${totalPages - 1}">${totalPages}</a>
        `;
    }

    paginationHtml += `
            <a href="#" class="paginate_button next ${currentPage >= totalPages - 1 ? 'disabled' : ''}" data-page="${currentPage + 1}">
                <i class="fas fa-chevron-right"></i>
            </a>
        </div>
    `;

    $('#cards-pagination').html(paginationHtml);
}

// Gerenciamento de cliques na paginação dos cards
$(document).on('click', '#mobile-pagination a.paginate_button:not(.disabled)', function(e) {
    e.preventDefault();
    e.stopPropagation();

    const page = parseInt($(this).data('page'));
    if (!isNaN(page) && page >= 0 && dataTable) {
        dataTable.page(page).draw('page');
        $('html, body').animate({
            scrollTop: $('#cards-view').offset().top - 20
        }, 300);
    }
    return false;
});

$(document).on('click', '#cards-pagination .page-link', function(e) {
    e.preventDefault();
    const page = $(this).data('page');
    if (dataTable) {
        dataTable.page(page).draw('page');
    }
});

// Atualizar a visualização quando a janela for redimensionada
$(window).on('resize', function() {
    const isMobileNow = isMobileDevice();
    const currentlyMobile = !$("#cards-view").hasClass('d-none');

    if (isMobileNow !== currentlyMobile) {
        location.reload();
    }
});

$(document).ready(function() {
    // Configura placeholder no campo de busca do filtro
    $("#modalFiltroList input[name='qtxt']").attr("placeholder", "Código, descrição, cód. barras, marca...");

    const mobileView = isMobileDevice();

    if (mobileView) {
        // No mobile, oculta tabela e exibe cards
        $("#datatable-list-products").addClass('d-none');
        $("#cards-view").removeClass('d-none');

        $("#datatable-list-products").html(datatable_html_configurable());
        dataTable = datatable_configurable();

        dataTable.on('draw', function() {
            const data = dataTable.rows({search: 'applied'}).data();
            const info = dataTable.page.info();

            renderCards(
                Array.from(data),
                info.recordsTotal,
                info.page,
                info.length
            );
        });
    } else {
        $("#datatable-list-products").html(datatable_html_configurable());
        dataTable = datatable_configurable();
    }

    filters(dataTable, '/grade/');
});
