import { datatable_html, datatable } from "../utils/datatable.js";
import { filters } from "../../../helpers/filters.js";
import { api_get } from "../../../helpers/api/get.js";
import { BoxShow, BoxStart, ConverteData } from "../../../helpers/box.js"
import { datatable as dtCliente } from "../../../general/clients/utils/datatable.js";

var dataTable;
var tabelas = []

function Box(id){
    BoxShow()

    api_get('/produto/'+id, {}).then(response => {
        console.log(response)

        // Dados
        $('#box_codigo').text(response.codigo)
        $('#box_descricao').text(response.descricao)
        $('#box_peso').text(parseFloat(response.peso).toFixed(2).replace('.',','))
        $('#box_garantia').text(response.garantia)
        $('#box_class_fiscal').text(response.class_fiscal)
        $('#box_cst').text(response.cest)
        $('#box_aplicacao').text(response.aplicacao)
        
        $('#box_data_cadastro').text(ConverteData(response.data_cadastro))
        //$('#box_data_recad').text(ConverteData(response.data_recad.split('T')[0]))
        $('#box_data_recad').text(ConverteData(response.data_recad))
        $('#box_grupo').text(response.grupo?response.grupo.codigo+' - '+response.grupo.nome:'')
        $('#box_subgrupo').text(response.subgrupo?response.subgrupo.codigo+' - '+response.subgrupo.descricao:'')
        $('#box_marca').text(response.marca?response.marca.codigo+' - '+response.marca.descricao:'')
        $('#box_categoria').text(response.categoria?response.categoria.codigo+' - '+response.categoria.descricao:'')
        
        $('#box_ativo').text(response.ativo=='S'?'Sim':'Não')

        response.tabelas.map(t=>{
            if(t.consulta1 == 'S'){
                $('#box_preco1').text('R$ '+parseFloat(t.tab_prod.preco).toFixed(2).replace('.',','))
                if(t.tab_prod.promocional_marcado == 'S'){
                    $('#box_promocao1').text('R$ '+parseFloat(t.tab_prod.promocao).toFixed(2).replace('.',','))
                    $('#box_validade1').text(ConverteData(t.tab_prod.valid_prom))
                }
            }
            if(t.consulta2 == 'S'){
                $('#box_preco2').text('R$ '+parseFloat(t.tab_prod.preco).toFixed(2).replace('.',','))
                if(t.tab_prod.promocional_marcado == 'S'){
                    $('#box_promocao2').text('R$ '+parseFloat(t.tab_prod.promocao).toFixed(2).replace('.',','))
                    $('#box_validade2').text(ConverteData(t.tab_prod.valid_prom))
                }
            }
        })

        
        // Preço
        //$('#box_tabela').text(response.tabela.codigo+' - '+response.tabela.descricao)
        if(response.ult_compra != null){
            $('#box_ult_data_compra').text(ConverteData(response.ult_compra.data_cadastro))
        }
        
        if(response.tabelas.length > 0){
            tabelas = response.tabelas

            let html = "<option value=''></option>"
            response.tabelas.map(t=>{
                html += "<option value='"+t.codigo+"'>"+t.codigo+" - "+t.descricao+"</option>"
            })
            $('#box_tabela').html(html)

            BoxTabelas()
        }
        

        // Estoque
        if(response.estoque.length > 0){
            let html = ''
            response.estoque.map(e=>{
                html += "<tr>"
                html += "   <td>"+e.codigo+" - "+e.nome+"</td>"
                html += "   <td>"+e.est_atual+"</td>"
                html += "   <td>"+e.item.local_produto+"</td>"
                html += "   <td>"+parseFloat(e.item.estoque).toFixed(2).replace('.',',')+"</td>"
                html += "</tr>"
            })
            $('#box_tb_estoque').html(html)
        }
        //$('#box_grade').text(response.grade)
        
        $('#box_ult_fornecedor').text(response.ult_fornecedor?response.ult_fornecedor.codigo+' - '+response.ult_fornecedor.razao_social:'')
        $('#box_num_fabricante').text(response.num_fabricante)
        
        $('#box_custo_medio').text('R$ '+parseFloat(response.custo_medio).toFixed(2).replace('.',','))
        $('#box_ult_custo').text('R$ '+parseFloat(response.ult_custo).toFixed(2).replace('.',','))
        $('#box_estoque_min').text(parseFloat(response.estoque_min).toFixed(2).replace('.',','))

        $('.overlay').hide()
    })
}

function ChecaCliente(id, clientes){
    for(let i = 0; i < clientes.length; i++){
        if(clientes[i].cliente == id){
            return true
        }
    }
    return false
}
function BoxTabelas(){
    if(tabelas.length > 0){
        let id_tabela = $('#box_tabela').val()
        let id_cliente = $('#box_cliente_id').val()

        let html = ''
        tabelas.map(t=>{
            if((id_tabela == '' || id_tabela == t.codigo) && (id_cliente == '' || ChecaCliente(id_cliente, t.clientes))){
                html += "<tr>"
                html += "   <td>"+t.codigo+" - "+t.descricao+"</td>"
                html += "   <td></td>"
                html += "   <td>R$ "+parseFloat(t.tab_prod.preco).toFixed(2).replace('.',',')+"</td>"
                html += "   <td></td>"
                html += "   <td>R$ "+parseFloat(t.tab_prod.preco_minimo).toFixed(2).replace('.',',')+"</td>"
                html += "   <td>"+ConverteData(t.tab_prod.validade_preco_normal)+"</td>"
                html += "   <td>R$ "+parseFloat(t.tab_prod.promocao).toFixed(2).replace('.',',')+"</td>"
                html += "   <td>"+ConverteData(t.tab_prod.valid_prom)+"</td>"
                html += "</tr>"
            }
        })
        $('#box_tb_tab_precos').html(html)
    }
}

function getCliente() {
    $("#modal-cliente").modal( "show" );
    $('#datatable-cliente').DataTable().destroy();
    dtCliente(true, "#datatable-cliente");

    $('#datatable-cliente tbody').on('click', 'tr', function () {
        $("#box_cliente").val(this.childNodes[0].innerText+' - '+this.childNodes[2].innerText);
        $("#box_cliente_id").val(this.childNodes[0].innerText);
        $("#modal-cliente" ).modal( "hide" );
        BoxTabelas()
    });
}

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
        const codigo = item[0] || '';
        const codigoVal = (typeof codigo === 'string' && codigo.indexOf('<') !== -1) 
            ? codigo.replace(/<[^>]*>/g, '').trim() 
            : codigo;
        const fotoHtml = item[2] || '';
        const descricao = item[3] || 'Sem descrição';
        const marca = item[4] || '-';
        const codBarra = item[5] || '-';
        const ident1 = item[6] || '';
        const estoque = item[7] || '<span class="badge badge-info p-1 font-weight-normal">0</span>';
        const preco = item[8] || '-';
        const ident2 = item[9] || '';
        const isAtivo = (item[10] === 'Sim');
        const statusBadge = isAtivo 
            ? '<span class="badge badge-success">Ativo</span>' 
            : '<span class="badge badge-secondary">Inativo</span>';
        const dataCadastro = item[11] || '-';
        const acoesHtml = item[12] || '';

        const card = `
            <div class="col-12 mb-3">
                <div class="card shadow-sm border">
                    <div class="card-header bg-primary text-white d-flex justify-content-between align-items-center">
                        <span class="font-weight-bold">Cód: ${codigoVal}</span>
                        <div>${statusBadge}</div>
                    </div>
                    <div class="card-body">
                        <div class="d-flex align-items-center mb-2">
                            ${fotoHtml ? `<div class="mr-3 flex-shrink-0">${fotoHtml}</div>` : ''}
                            <div class="flex-grow-1" style="min-width: 0;">
                                <h6 class="font-weight-bold mb-1 text-dark text-truncate" title="${descricao}">${descricao}</h6>
                                <p class="mb-0 text-muted small"><strong>Marca:</strong> ${marca}</p>
                            </div>
                        </div>
                        <div class="row pt-2 border-top">
                            <div class="col-12 col-md-6">
                                <p class="mb-1"><strong>Cód. Barra:</strong> ${codBarra}</p>
                                ${ident1 ? `<p class="mb-1"><strong>Ident. 1:</strong> ${ident1}</p>` : ''}
                                ${ident2 ? `<p class="mb-1"><strong>Ident. 2:</strong> ${ident2}</p>` : ''}
                            </div>
                            <div class="col-12 col-md-6">
                                <p class="mb-1"><strong>Estoque:</strong> ${estoque}</p>
                                <p class="mb-1"><strong>Preço:</strong> <span class="text-success font-weight-bold">${preco}</span></p>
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

        $("#datatable-list-products").html(datatable_html());
        dataTable = datatable();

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
        $("#datatable-list-products").html(datatable_html());
        dataTable = datatable();
    }

    filters(dataTable, '/produto/');

    $("#datatable tbody").on("click", "tr td", function (e) {
        if ($(this).is(':first-child') || $(this).is(':last-child') || $(e.target).closest('.btn-group, a, button, input').length) {
            return;
        }
        let codigo = $(this).closest("tr").find(".prod-codigo-val").text().trim();
        if (!codigo) {
            codigo = $(this).closest("tr").find("td:nth-child(2)").text().trim();
        }
        if (codigo) {
            Box(codigo);
        }
    });

    BoxStart();

    $('#box_cliente').on('click',()=>{
        getCliente();
    });
    $('#box_tabela').on('change',()=>{
        BoxTabelas();
    });
});
