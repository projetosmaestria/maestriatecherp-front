import { GetListSpan, DecimalToFloat, DecimalInterno } from "./helper.js"
import { lerItens, totalCalculado, agendarImpostos, Impostos } from "./impostos.js";
import { CalculaValorParcelas } from "./forma_pagamento.js";
import { api_get } from "../../helpers/api/get.js";
// Preço de venda do item para o cliente (POST /pedidos_venda/precos): o mesmo do computador (preco_venda.js)
import { limparUnidade, gravarUnidadeNaLinha, precoNoModal, conferirModal, dadosDaLinha } from "./preco_venda.js";

// Linha do item aberto no modal (null = item novo): tabela do item e liberação do supervisor
let linhaEmEdicao = null;
const aplicarPrecoCelular = (override) => precoNoModal({ override, linha: override ? null : linhaEmEdicao, aoAplicar: () => CalculaValoresProdutos(override ? "m_per_desc" : null) });

function getBaseUrlApi() {
    if (typeof api_url !== 'undefined' && api_url) return api_url;
    if (typeof window !== 'undefined' && window.api_url) return window.api_url;
    return '';
}

function extrairEstoque(response) {
    if (!response) return '0';
    if (response.estoque_real !== undefined && response.estoque_real !== null && response.estoque_real !== '-') {
        return response.estoque_real;
    }
    if (Array.isArray(response.estoque)) {
        const setorAtual = $('#setor_id').val();
        if (setorAtual) {
            const itemSetor = response.estoque.find(s => s.codigo == setorAtual || s.setor == setorAtual);
            if (itemSetor && itemSetor.item && itemSetor.item.estoque !== undefined) {
                return itemSetor.item.estoque;
            }
        }
        let soma = 0;
        let temItem = false;
        response.estoque.forEach(s => {
            if (s.item && s.item.estoque !== undefined) {
                soma += parseFloat(s.item.estoque) || 0;
                temItem = true;
            } else if (typeof s.estoque === 'number' || typeof s.estoque === 'string') {
                soma += parseFloat(s.estoque) || 0;
                temItem = true;
            }
        });
        if (temItem) return soma;
    }
    if (typeof response.estoque === 'number' || (typeof response.estoque === 'string' && response.estoque !== '')) {
        return response.estoque;
    }
    return '0';
}

function formatarEstoque(val) {
    if (val === undefined || val === null || val === '') return '0';
    const num = parseFloat(String(val).replace(',', '.'));
    if (!isNaN(num)) {
        const decimals = $('#decimal_prod_qtde_vendas').val() || 2;
        return num.toFixed(decimals).replace('.', ',');
    }
    return String(val);
}

let paginaAtualMobile = 1;
let limitMobile = 10;
let totalProdutosMobile = 0;
let timeoutBuscaMobile = null;
let eventosMobileIniciados = false;
let selecionandoItemMobile = false;
let produtosAtuaisMobile = [];

function GetProdutoId(override = true){
    let prodVal = $('#produto_id').val();
    if (!prodVal) return;
    prodVal = String(prodVal).trim();

    const apiBase = getBaseUrlApi();
    const tabelaVal = $('#m_tabela').val() || $('#tabela_id').val();
    const params = {
        ativo: 'S',
        setor: $('#setor_id').val(),
        empresa: $('#filial_id').val(),
        ...(tabelaVal ? { tabela: tabelaVal } : {})
    };

    $('#produto_spin').show();
    api_get('/produto/' + encodeURIComponent(prodVal), params).then(response => {
        $('#produto_spin').hide();
        
        if (response != null && response.codigo) {
            const desc = response.descricao || response.nome || '';
            $('#produto_id').val(response.codigo);
            $('#produto').text(desc);
            $('#produto_ref').text(response.codigo + ' / ' + desc);
            $('[id*="descricao"][id*="desc_prod"]').val(desc);
            $('#produto_p').text('');

            // Foto
            const fotoUrl = apiBase + '/produto/foto/' + response.codigo;
            $('#produto_img').attr('src', fotoUrl).show();
            
            // Marca
            const marcaNome = (response.marca && response.marca.descricao) 
                ? response.marca.descricao 
                : (response.marca_nome || '');
            if (marcaNome && marcaNome !== '-') {
                $('#marca_ref').text('Marca: ' + marcaNome).show();
            } else {
                $('#marca_ref').hide();
            }

            // Estoque formatado (garantindo que nunca seja objeto)
            const estqValor = extrairEstoque(response);
            const estqFormatado = formatarEstoque(estqValor);
            $('#estoque_ref').text('Estoque: ' + estqFormatado).show();
            if ($('#estoque_real_ref').length) {
                $('#estoque_real_ref').text('Estoque: ' + estqFormatado).show();
            }

            // Preço sugerido
            let precoVal = 0;
            if (response.tabela && response.tabela.produto && response.tabela.produto.preco !== undefined) {
                precoVal = response.tabela.produto.preco;
            } else if (response.preco !== undefined) {
                precoVal = response.preco;
            }
            const decimalsUnit = $('#decimal_prod_unit_vendas').val() || 2;
            const precoFormatado = parseFloat(precoVal || 0).toFixed(decimalsUnit).replace('.', ',');
            $('#preco_ref').text('Preço sugerido: R$ ' + precoFormatado).show();

            if (override) {
                $('#m_preco').val(precoFormatado);
                CalculaValoresProdutos();
            }
            // Preço para o cliente e a forma de pagamento, mínimo e de onde veio (sobrepõe o da tabela)
            aplicarPrecoCelular(override);
        } else {
            $('#produto_id').val('');
            $('#produto').text('');
            $('#produto_ref').text('');
            $('#produto_p').text('Produto não encontrado');
            $('#produto_img').removeAttr('src').hide();
            $('#marca_ref').hide();
            $('#estoque_ref').hide();
            $('#preco_ref').hide();
        }
    }).catch(err => {
        console.error("Erro ao buscar produto por ID:", err);
        $('#produto_spin').hide();
        $('#produto_id').val('');
        $('#produto').text('');
        $('#produto_ref').text('');
        $('#produto_p').text('Produto não encontrado');
        $('#produto_img').removeAttr('src').hide();
        $('#marca_ref').hide();
        $('#estoque_ref').hide();
        $('#preco_ref').hide();
    });
}

function Lista(pagina = 1) {
    paginaAtualMobile = pagina;
    const isWorkOrderRequest = window.location.pathname.includes('general/sales/work_order');
    const tabelaVal = $('#m_tabela').val() || $('#tabela_id').val();
    const termoBusca = $('#m_busca-addProduto').val() ? $('#m_busca-addProduto').val().trim() : '';
    const offset = (paginaAtualMobile - 1) * limitMobile;

    var params_get = { 
        ...(!isWorkOrderRequest && tabelaVal ? { tabela: tabelaVal } : {}),
        texto: termoBusca,
        setor: $('#setor_id').val(),
        empresa: $('#filial_id').val(),
        offset: offset,
        limit: limitMobile,
        ativo: 'S'
    };

    $('#lista-addProduto').html(
        '<li class="list-group-item text-center py-4 text-muted">' +
        '    <div class="spinner-border spinner-border-sm text-primary" role="status"></div> Carregando produtos...' +
        '</li>'
    );

    api_get('/produto/', params_get).then(response => {
        const produtos = (response && response.data) ? response.data : [];
        produtosAtuaisMobile = produtos;
        totalProdutosMobile = (response && typeof response.total !== 'undefined') ? parseInt(response.total) : produtos.length;

        let html = '';
        if (produtos.length === 0) {
            html = '<li class="list-group-item text-center py-4 text-muted">Nenhum produto encontrado.</li>';
        } else {
            const apiBase = getBaseUrlApi();
            produtos.forEach((r, idx) => {
                let preco = 0;
                if (!isWorkOrderRequest && r.tabela && r.tabela.produto) {
                    preco = r.tabela.produto.preco;
                }
                const decimals = $('#decimal_prod_unit_vendas').val() || 2;
                const precoFormatado = parseFloat(preco || 0).toFixed(decimals).replace('.', ',');
                const marcaNome = r.marca_nome || (r.marca ? r.marca.descricao : '') || '-';
                const estqValor = formatarEstoque(extrairEstoque(r));
        
                html += '<li class="list-group-item list-group-item-action item-produto-mobile p-2" data-index="' + idx + '" data-codigo="' + r.codigo + '" style="cursor: pointer; overflow: hidden;">';
                html += '    <img src="' + apiBase + '/produto/foto/' + r.codigo + '" class="img-thumbnail float-right ml-2" style="width: 65px; height: 65px; object-fit: contain;" onerror="this.onerror=null; this.src=\'/dist/img/no-image.png\';">';
                html += '    <div>';
                html += '        <b>Cód.:</b> <span class="prod-codigo font-weight-bold text-primary">' + r.codigo + '</span>';
                if (r.outro_cod && String(r.outro_cod).trim() !== '') {
                    html += '    <span class="badge badge-light border ml-1" title="Cód. Interno">CI: ' + r.outro_cod + '</span>';
                }
                if (r.num_fabricante && String(r.num_fabricante).trim() !== '') {
                    html += '    <span class="badge badge-light border ml-1" title="Cód. Barras">CB: ' + r.num_fabricante + '</span>';
                }
                html += '    </div>';
                html += '    <div><b>Descrição:</b> <span class="prod-descricao">' + (r.descricao || r.nome || '') + '</span></div>';
                html += '    <div><b>Marca:</b> <span class="prod-marca text-muted">' + marcaNome + '</span></div>';
                html += '    <div><b>Estoque:</b> <span class="badge badge-info font-weight-normal prod-estoque">' + estqValor + '</span></div>';
                html += '    <div><b>Preço:</b> <span class="prod-preco font-weight-bold text-success">R$ ' + precoFormatado + '</span></div>';
                html += '</li>';
            });
        }
        $('#lista-addProduto').html(html);

        atualizarPaginacaoMobile();

        // Rola a lista para o topo ao trocar de página
        $('#modal-addProduto .modal-body').scrollTop(0);
    }).catch(err => {
        console.error("Erro ao listar produtos mobile:", err);
        $('#lista-addProduto').html('<li class="list-group-item text-center py-4 text-danger">Erro ao carregar produtos.</li>');
    });
}

function atualizarPaginacaoMobile() {
    const totalPaginas = Math.ceil(totalProdutosMobile / limitMobile) || 1;
    if (paginaAtualMobile > totalPaginas) {
        paginaAtualMobile = totalPaginas;
    }

    const inicio = totalProdutosMobile > 0 ? (paginaAtualMobile - 1) * limitMobile + 1 : 0;
    const fim = Math.min(paginaAtualMobile * limitMobile, totalProdutosMobile);

    $('#m_produtos_info').text('Exibindo ' + inicio + ' a ' + fim + ' de ' + totalProdutosMobile + ' produtos');
    $('#textoPagAtual').text('Página ' + paginaAtualMobile + ' de ' + totalPaginas);

    if (paginaAtualMobile <= 1) {
        $('#btnPagPrimeira').addClass('disabled');
        $('#btnPagAnterior').addClass('disabled');
    } else {
        $('#btnPagPrimeira').removeClass('disabled');
        $('#btnPagAnterior').removeClass('disabled');
    }

    if (paginaAtualMobile >= totalPaginas) {
        $('#btnPagProxima').addClass('disabled');
        $('#btnPagUltima').addClass('disabled');
    } else {
        $('#btnPagProxima').removeClass('disabled');
        $('#btnPagUltima').removeClass('disabled');
    }
}

function inicializarEventosPaginacaoMobile() {
    if (eventosMobileIniciados) return;
    eventosMobileIniciados = true;

    // Busca com debounce para digitação suave
    $('#m_busca-addProduto').off('input keyup').on('input', function() {
        clearTimeout(timeoutBuscaMobile);
        timeoutBuscaMobile = setTimeout(() => {
            Lista(1);
        }, 350);
    });

    // Botão de limpar busca
    $('#btnLimparBuscaMobile').off('click').on('click', function() {
        $('#m_busca-addProduto').val('').focus();
        Lista(1);
    });

    // Alteração de limite por página
    $('#m_produtos_limit').off('change').on('change', function() {
        limitMobile = parseInt($(this).val()) || 10;
        Lista(1);
    });

    // Navegação de páginas
    $('#btnPagPrimeira').off('click').on('click', function() {
        if (!$(this).hasClass('disabled') && paginaAtualMobile > 1) {
            Lista(1);
        }
    });

    $('#btnPagAnterior').off('click').on('click', function() {
        if (!$(this).hasClass('disabled') && paginaAtualMobile > 1) {
            Lista(paginaAtualMobile - 1);
        }
    });

    $('#btnPagProxima').off('click').on('click', function() {
        const totalPaginas = Math.ceil(totalProdutosMobile / limitMobile) || 1;
        if (!$(this).hasClass('disabled') && paginaAtualMobile < totalPaginas) {
            Lista(paginaAtualMobile + 1);
        }
    });

    $('#btnPagUltima').off('click').on('click', function() {
        const totalPaginas = Math.ceil(totalProdutosMobile / limitMobile) || 1;
        if (!$(this).hasClass('disabled') && paginaAtualMobile < totalPaginas) {
            Lista(totalPaginas);
        }
    });

    // Garante que o body mantenha modal-open e bloqueie scroll de fundo
    $(document).on('hidden.bs.modal', function() {
        if ($('.modal:visible').length) {
            $('body').addClass('modal-open');
        }
    });
}

function GetAddProdutoMobile() {
    inicializarEventosPaginacaoMobile();
    selecionandoItemMobile = false;

    // Guarda uma referência ao modal principal (compatível com m_budget e m_work_order)
    const mainModal = $('#modal-produto').length ? $('#modal-produto') : $('#modal-novo_pc');
    
    // Fecha o modal principal temporariamente
    mainModal.modal('hide');
    
    // Configura e abre o modal de produtos
    $('#modal-addProduto').modal({
        show: true,
        backdrop: 'static',
        keyboard: false
    }).off('shown.bs.modal').on('shown.bs.modal', function() {
        $('body').addClass('modal-open');
        $('#m_busca-addProduto').trigger('focus');
    });

    // Ao fechar o modal de busca (caso não tenha selecionado item), reabre o modal de edição
    $('#modal-addProduto').off('hidden.bs.modal').on('hidden.bs.modal', function() {
        if (!selecionandoItemMobile) {
            mainModal.modal({
                show: true,
                backdrop: 'static',
                keyboard: false
            });
            $('body').addClass('modal-open');
        }
    });
    
    // Carrega a primeira página de produtos
    Lista(1);

    // Configura a seleção de produto
    $('#lista-addProduto').off('click', 'li.item-produto-mobile').on('click', 'li.item-produto-mobile', function() {
        selecionandoItemMobile = true;
        const idx = $(this).attr('data-index');
        const prodData = (idx !== undefined && produtosAtuaisMobile[idx]) ? produtosAtuaisMobile[idx] : null;

        let codigo = $(this).attr('data-codigo');
        let descricao = '';
        let preco = '0';
        let marca = '';
        let estoque = '';

        if (prodData) {
            codigo = prodData.codigo;
            descricao = prodData.descricao || prodData.nome || '';
            const decimals = $('#decimal_prod_unit_vendas').val() || 2;
            let precoVal = 0;
            if (prodData.tabela && prodData.tabela.produto) {
                precoVal = prodData.tabela.produto.preco;
            }
            preco = parseFloat(precoVal || 0).toFixed(decimals).replace('.', ',');
            marca = prodData.marca_nome || (prodData.marca ? prodData.marca.descricao : '');
            estoque = formatarEstoque(extrairEstoque(prodData));
        } else {
            const lista = GetListSpan(this.childNodes);
            codigo = codigo || (lista[0] ? lista[0].innerText : '');
            descricao = $(this).find('.prod-descricao').text() || (lista[1] ? lista[1].innerText : '');
            preco = $(this).find('.prod-preco').text().replace('R$', '').trim() || (lista[2] ? lista[2].innerText : '0');
            marca = $(this).find('.prod-marca').text().trim();
            estoque = $(this).find('.prod-estoque').text().trim();
        }

        const apiBase = getBaseUrlApi();

        $("#produto_id").val(codigo);
        $("#produto").text(descricao);
        $('#produto_ref').text(codigo + ' / ' + descricao);
        $('[id*="descricao"][id*="desc_prod"]').val(descricao);
        $("#m_preco").val(preco);
        
        if (codigo) {
            $('#produto_img').attr('src', apiBase + '/produto/foto/' + codigo).show();
        }

        if (marca && marca !== '-') {
            $('#marca_ref').text('Marca: ' + marca).show();
        } else {
            $('#marca_ref').hide();
        }

        if (estoque) {
            $('#estoque_ref').text('Estoque: ' + estoque).show();
            if ($('#estoque_real_ref').length) {
                $('#estoque_real_ref').text('Estoque: ' + estoque).show();
            }
        } else {
            $('#estoque_ref').hide();
        }

        $('#preco_ref').text('Preço sugerido: R$ ' + preco).show();
        aplicarPrecoCelular(true);
        
        // Fecha o modal de produtos
        $('#modal-addProduto').modal('hide');
        
        // Quando o modal de produtos estiver fechado, reabre o modal principal
        $('#modal-addProduto').one('hidden.bs.modal', function() {
            mainModal.modal({
                show: true,
                backdrop: 'static',
                keyboard: false
            });
            
            mainModal.off('shown.bs.modal').on('shown.bs.modal', function() {
                $('body').addClass('modal-open');
                $('#m_quantidade').focus();
                $(this).css('overflow-y', 'auto');
            });
        });
        
        CalculaValoresProdutos();
    });
}

// `posicao`: linha da lista (o mesmo produto pode estar em mais de uma); sem ela, a primeira linha do produto
function ModalProduto(id = null, posicao = null){
    const apiBase = getBaseUrlApi();
    if(id != null){
        let pos = Number.isInteger(posicao) && posicao >= 0 ? posicao : null;
        for(let i = 0; pos === null && i < $('.produtos_id').length; i++){
            if($('.produtos_id')[i].value == id){
                pos = i;
                break;
            }
        }

        if (pos === null) return;

        let elTr = $('.produto_tr').eq(pos);
        let prod_id = $('.produtos_id')[pos].value;
        let prod_seq = $('.produtos_seq')[pos] ? $('.produtos_seq')[pos].value : (pos + 1);
        let prod_qtd = $('.produtos_qtd')[pos].innerText;
        let prod_preco = $('.produtos_preco')[pos].innerText;
        let prod_p_desc = $('.produtos_p_desc')[pos].innerText;
        let prod_desc = $('.produtos_desc')[pos].innerText;
        let prod_total = $('.produtos_total')[pos].innerText;

        let prod_desc_txt = elTr.find('.prod_desc_span').text() || elTr.find('b:contains("Descrição")').next().text() || '';
        let prod_marca_txt = elTr.attr('data-marca') || elTr.find('.prod_marca_span').text() || '';
        let prod_estq_txt = elTr.attr('data-estoque') || elTr.find('.prod_estq_span').text() || '';

        $('#produto_id').val(prod_id);
        $('#produto').text(prod_desc_txt);
        $('#produto_ref').text(prod_id + (prod_desc_txt ? ' / ' + prod_desc_txt : ''));
        $('#m_quantidade').val(prod_qtd || 1);
        $('#m_preco').val(prod_preco);
        $('#m_per_desc').val(prod_p_desc);
        $('#m_desconto').val(prod_desc);
        $('#m_total').val(prod_total);

        $('#position').val(pos);
        limparUnidade();
        linhaEmEdicao = { tabela: elTr.find('.produtos_tabela').val() || '', itemUnid: elTr.find('.produtos_item_unid').val() || '', liberacao: elTr.find('.produtos_liberacao').val() || '', liberado: elTr.find('.produtos_liberado').val() || '' };
        $('#preco_origem').empty(); $('#preco_alerta').hide().empty();

        // Exibe a foto imediatamente ao abrir para edição
        if (prod_id) {
            $('#produto_img').attr('src', apiBase + '/produto/foto/' + prod_id).show();
        }

        // Exibe marca e estoque preliminarmente a partir da lista
        if (prod_marca_txt && prod_marca_txt !== '-') {
            $('#marca_ref').text('Marca: ' + prod_marca_txt).show();
        } else {
            $('#marca_ref').hide();
        }

        if (prod_estq_txt) {
            $('#estoque_ref').text('Estoque: ' + prod_estq_txt).show();
            if ($('#estoque_real_ref').length) {
                $('#estoque_real_ref').text('Estoque: ' + prod_estq_txt).show();
            }
        } else {
            $('#estoque_ref').hide();
        }
        
        // Busca os dados atualizados da API sem sobrescrever o preço digitado
        GetProdutoId(false);
        
        $('#modal-produto').modal('show');
    }else{
        $('#produto_ref').text('');
        $('#preco_ref').text('');
        $('#marca_ref').text('').hide();
        $('#estoque_ref').text('').hide();
        $('#produto_id').val('');
        $('#produto').text('');
        $('#m_quantidade').val(1);
        $('#m_preco').val(0);
        $('#m_per_desc').val(0);
        $('#m_desconto').val(0);
        $('#m_total').val(0);
        $('#position').val('');
        limparUnidade(); linhaEmEdicao = null;
        $('#preco_origem').empty(); $('#preco_alerta').hide().empty();
        
        $('#produto_img').removeAttr('src').hide();
        
        $('#modal-produto').modal('show');

        $('#modal-produto').off('shown.bs.modal').on('shown.bs.modal', function () {
            $('#produto_id').focus();
        });
    }

    $("#m_tabela").val($('#tabela_id').val());
    $("#tabela_ref").text($('#tabela').text());
}

function CalculaValoresProdutos(id = null){
    let preco = parseFloat($('#m_preco').val().replaceAll('.','').replaceAll(',','.'));
    let quantidade = parseFloat($('#m_quantidade').val().replaceAll('.','').replaceAll(',','.'));
    let per_desc = parseFloat($('#m_per_desc').val().replaceAll('.','').replaceAll(',','.'));
    let desconto = parseFloat($('#m_desconto').val().replaceAll('.','').replaceAll(',','.'));
    let total = preco * quantidade;

    if (id == 'm_per_desc'){
        desconto = total * per_desc / 100;
        if(desconto == NaN) desconto = 0;
        $('#m_desconto').val(desconto.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    }else{
        per_desc = desconto / total * 100;
        if(per_desc == NaN) per_desc = 0;
        $('#m_per_desc').val(per_desc)
    }
    
    total -= desconto;
    
    $('#m_total').val(total.toFixed($('#decimal_prod_unit_vendas').val()).replace('.',','))
    // Aviso de item abaixo do mínimo (e o botão da liberação do supervisor)
    conferirModal();
}

async function ProdutoSalvar(item){
    if(item.id != ''){
        $("#btnProdutoAdd").html('<span class="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span> Salvando...')
        $('#btnProdutoAdd').attr('disabled', true)
        const apiBase = getBaseUrlApi();
        const params = {
            ativo: 'S',
            setor: $('#setor_id').val(),
            empresa: $('#filial_id').val()
        };
        await api_get('/produto/' + encodeURIComponent(item.id), params).then(response => {
            if(response && response.codigo != undefined){
                let pos = $('#position').val();
                const marcaNome = (response.marca && response.marca.descricao) 
                    ? response.marca.descricao 
                    : (response.marca_nome || '');
                const estqValor = extrairEstoque(response);
                const estqFormatado = formatarEstoque(estqValor);

                if(pos == ''){
                    let sequencia = 1;
                    
                    if($('.produto_sequencia').length > 0){
                        sequencia = parseInt($('.produto_sequencia')[$('.produto_sequencia').length-1].innerText) + 1;
                    } else if($('.produtos_seq').length > 0) {
                        let maxSeq = 0;
                        $('.produtos_seq').each(function() {
                            let val = parseInt($(this).val()) || 0;
                            if(val > maxSeq) maxSeq = val;
                        });
                        sequencia = maxSeq + 1;
                    }

                    let html = "<li class='list-group-item p-3 mb-2 shadow-sm rounded border produto_tr' id='" + response.codigo + "' data-marca='" + marcaNome + "' data-estoque='" + estqFormatado + "' style='background: #fff;'>";
                    html += "    <input type='hidden' class='produtos_id' value='" + response.codigo + "'>";
                    html += "    <input type='hidden' class='produtos_seq' value='" + sequencia + "'>";
                    // Tabela do item e liberação do supervisor (preco_venda.js); vão no corpo da gravação
                    html += "    <input type='hidden' class='produtos_tabela' value='" + String(item.tabela || '').replace(/'/g, '') + "'>";
                    html += "    <input type='hidden' class='produtos_liberacao' value='" + String(item.liberacao || '').replace(/'/g, '') + "'>";
                    html += "    <input type='hidden' class='produtos_liberado' value='" + String(item.liberado || '').replace(/'/g, '') + "'>";
                    html += "    <input type='hidden' class='produtos_item_unid' value='" + String(item.item_unid || '').replace(/'/g, '') + "'>";

                    html += "    <div class='d-flex align-items-start justify-content-between'>";
                    html += "        <div class='d-flex align-items-start' style='gap: 12px; flex: 1; min-width: 0; margin-right: 8px;'>";
                    html += "            <img class='produto_img img-thumbnail flex-shrink-0' src='" + apiBase + "/produto/foto/" + response.codigo + "' style='width: 60px; height: 60px; object-fit: contain; border-radius: 8px;' onerror=\"this.onerror=null; this.src='/dist/img/no-image.png';\">";
                    html += "            <div style='flex: 1; min-width: 0;'>";
                    html += "                <div class='text-muted small'>Cód: <span class='prod_cod_span font-weight-bold text-dark'>" + response.codigo + "</span></div>";
                    html += "                <div class='font-weight-bold prod_desc_span' style='font-size: 0.95rem; line-height: 1.3; word-break: break-word; overflow-wrap: break-word; white-space: normal;'>" + (response.descricao || response.nome) + "</div>";
                    html += "                <div class='mt-1 d-flex flex-wrap align-items-center' style='gap: 4px; max-width: 100%;'>";
                    if (marcaNome && marcaNome !== '-') {
                        html += "                    <span class='badge badge-light border text-muted px-2 py-1 prod_marca_span' style='font-size: 0.75rem; max-width: 100%; white-space: normal; word-break: break-word; overflow-wrap: anywhere; text-align: left; line-height: 1.25; display: inline-block;' title='Marca: " + marcaNome + "'><i class='fas fa-tag mr-1 text-secondary'></i>" + marcaNome + "</span>";
                    }
                    if (estqFormatado) {
                        html += "                    <span class='badge badge-info font-weight-normal px-2 py-1 prod_estq_span' style='font-size: 0.75rem; max-width: 100%; white-space: normal; word-break: break-word; overflow-wrap: anywhere; line-height: 1.25;'>Estoque: " + estqFormatado + "</span>";
                    }
                    html += "                </div>";
                    html += "            </div>";
                    html += "        </div>";

                    html += "        <div class='dropdown'>";
                    html += "            <button type='button' class='btn btn-sm btn-light text-muted border-0 shadow-none' data-toggle='dropdown' aria-haspopup='true' aria-expanded='false' style='padding: 4px 8px;'>";
                    html += "                <i class='fas fa-ellipsis-v'></i>";
                    html += "            </button>";
                    html += "            <div class='dropdown-menu dropdown-menu-right shadow-sm border' role='menu'>";
                    html += "                <a class='dropdown-item text-primary' href='javascript:void(0)' id='editar_produto-" + response.codigo + "'><i class='fas fa-edit mr-2'></i>Editar</a>";
                    html += "                <a class='dropdown-item text-info' href='javascript:void(0)' id='impostos_produto-" + response.codigo + "'><i class='fas fa-percent mr-2'></i>Impostos</a>";
                    html += "                <div class='dropdown-divider my-1'></div>";
                    html += "                <a class='dropdown-item text-danger' href='javascript:void(0)' id='remover_produto-" + response.codigo + "'><i class='fas fa-trash-alt mr-2'></i>Excluir</a>";
                    html += "            </div>";
                    html += "        </div>";
                    html += "    </div>";

                    html += "    <hr class='my-2' style='border-top: 1px dashed #e9ecef;'>";

                    html += "    <div class='row text-center no-gutters pt-1'>";
                    html += "        <div class='col-3 border-right pr-1'>";
                    html += "            <span class='text-muted d-block small' style='font-size: 0.75rem;'>Qtd <span class='produtos_unidade'>" + $('<i>').text(item.unidade || '').html() + "</span></span>";
                    html += "            <span class='font-weight-bold text-dark produtos_qtd' style='font-size: 0.85rem;'>" + item.quantidade + "</span>";
                    html += "        </div>";
                    html += "        <div class='col-3 border-right px-1'>";
                    html += "            <span class='text-muted d-block small' style='font-size: 0.75rem;'>Unitário</span>";
                    html += "            <span class='produtos_preco' style='font-size: 0.85rem;'>" + item.preco + "</span>";
                    html += "        </div>";
                    html += "        <div class='col-3 border-right px-1' style='overflow: hidden;'>";
                    html += "            <span class='text-muted d-block small text-truncate' style='font-size: 0.75rem;'>Desc.</span>";
                    html += "            <span class='text-danger d-block' style='font-size: 0.82rem; line-height: 1.2;'>";
                    html += "                <span class='produtos_desc font-weight-bold d-block text-truncate'>" + item.desconto + "</span>";
                    html += "                <span class='d-block text-muted text-truncate' style='font-size: 0.72rem;'>(<span class='produtos_p_desc'>" + item.per_desc + "</span>%)</span>";
                    html += "            </span>";
                    html += "        </div>";
                    html += "        <div class='col-3 pl-1'>";
                    html += "            <span class='text-muted d-block small' style='font-size: 0.75rem;'>Total</span>";
                    html += "            <span class='font-weight-bold text-success produtos_total' style='font-size: 0.9rem;'>" + item.total + "</span>";
                    html += "        </div>";
                    html += "    </div>";

                    html += "</li>";

                    $('#lista-produtos').append(html);
                    $('#total_produtos_div').show();
                    
                }else{
                    let elTr = $('.produto_tr').eq(pos);
                    elTr.attr('id', response.codigo);
                    elTr.attr('data-marca', marcaNome);
                    elTr.attr('data-estoque', estqFormatado);
                    if (elTr.find('.produto_img').length) {
                        elTr.find('.produto_img').attr('src', apiBase + "/produto/foto/" + response.codigo);
                    }
                    item.produto_anterior = elTr.find('.produtos_id').val() // a unidade gravada só vale para o mesmo produto
                    elTr.find('.produtos_id').val(response.codigo);
                    elTr.find('.prod_cod_span').text(response.codigo);
                    elTr.find('.prod_desc_span').removeClass('text-truncate').css({ 'word-break': 'break-word', 'overflow-wrap': 'break-word', 'white-space': 'normal' }).text(response.descricao || response.nome);

                    let badgesContainer = elTr.find('.prod_desc_span').next('.d-flex');
                    if (badgesContainer.length === 0) {
                        badgesContainer = $('<div class="mt-1 d-flex flex-wrap align-items-center" style="gap: 4px; max-width: 100%;"></div>');
                        elTr.find('.prod_desc_span').after(badgesContainer);
                    } else {
                        badgesContainer.css('max-width', '100%');
                    }
                    if (marcaNome && marcaNome !== '-') {
                        if (badgesContainer.find('.prod_marca_span').length) {
                            badgesContainer.find('.prod_marca_span').attr('title', 'Marca: ' + marcaNome).html("<i class='fas fa-tag mr-1 text-secondary'></i>" + marcaNome);
                        } else {
                            badgesContainer.prepend("<span class='badge badge-light border text-muted px-2 py-1 prod_marca_span' style='font-size: 0.75rem; max-width: 100%; white-space: normal; word-break: break-word; overflow-wrap: anywhere; text-align: left; line-height: 1.25; display: inline-block;' title='Marca: " + marcaNome + "'><i class='fas fa-tag mr-1 text-secondary'></i>" + marcaNome + "</span>");
                        }
                    } else {
                        badgesContainer.find('.prod_marca_span').remove();
                    }
                    if (estqFormatado) {
                        if (badgesContainer.find('.prod_estq_span').length) {
                            badgesContainer.find('.prod_estq_span').text("Estoque: " + estqFormatado);
                        } else {
                            badgesContainer.append("<span class='badge badge-info font-weight-normal px-2 py-1 prod_estq_span' style='font-size: 0.75rem; max-width: 100%; white-space: normal; word-break: break-word; overflow-wrap: anywhere; line-height: 1.25;'>Estoque: " + estqFormatado + "</span>");
                        }
                    } else {
                        badgesContainer.find('.prod_estq_span').remove();
                    }

                    elTr.find('.produtos_qtd').text(item.quantidade);
                    elTr.find('.produtos_preco').text(item.preco);
                    elTr.find('.produtos_p_desc').text(item.per_desc);
                    elTr.find('.produtos_desc').text(item.desconto);
                    elTr.find('.produtos_total').text(item.total);
                    gravarUnidadeNaLinha(elTr, item)
                    for (const [classe, valor] of [['produtos_tabela', item.tabela], ['produtos_liberacao', item.liberacao], ['produtos_liberado', item.liberado]]) {
                        if (!elTr.find('.' + classe).length) elTr.prepend($("<input type='hidden'>").addClass(classe));
                        elTr.find('.' + classe).val(valor || '');
                    }
                    elTr.find('[id^="editar_produto-"]').attr('id', 'editar_produto-' + response.codigo);
                    elTr.find('[id^="impostos_produto-"]').attr('id', 'impostos_produto-' + response.codigo);
                    elTr.find('[id^="remover_produto-"]').attr('id', 'remover_produto-' + response.codigo);
                }
            }
            
            $("#btnProdutoAdd").html('Adicionar');
            $('#btnProdutoAdd').attr('disabled', false);
        });
    }
}

// `linha`: o elemento da lista (o mesmo produto pode estar em mais de uma linha) ou, nas chamadas antigas, o código
function ProdutoRemover(linha){
    Swal.fire({
        title: "Tem certeza que deseja remover este produto?",
        showCancelButton: true,
        confirmButtonText: "Sim",
        cancelButtonText: `Não`
    }).then((result) => {
        if (result.isConfirmed) {
            (typeof linha === 'object' ? $(linha) : $('#'+linha)).first().remove()
            ProdutoTotais()
            Impostos()
        }
    });
}

function ProdutoTotais(){
    // Totais pelos itens da tela (desconto do item = quantidade × unitário − total da linha), como a gravação
    const itens = lerItens('produtos')
    if (itens.length > 0)
    {
        const qtde = itens.reduce((t, i) => t + i.quantidade, 0)
        const bruto = itens.reduce((t, i) => t + i.bruto, 0)
        const desconto = itens.reduce((t, i) => t + i.desconto, 0)

        $('#total_produtos_div').show();
        $('#total_produtos_lista').text(DecimalInterno(bruto - desconto, 2))

        $('#qtde_produtos').val(DecimalInterno(qtde, parseInt($('#decimal_prod_qtde_vendas').val(), 10) || 2))
        $('#total_produtos').val(DecimalInterno(bruto, 2))
        $('#desconto_produto').val(DecimalInterno(desconto, 2))
        $('#per_desconto_produto').val(DecimalInterno(bruto > 0 ? desconto / bruto * 100 : 0, 2))
    }
    else
    {
        $('#total_produtos_div').hide();
        $('#total_produtos').val('0,00')
        $('#desconto_produto').val('0,00')
    }
}

async function ModalProdutoSalvar(){
    if (!conferirModal()) {
        Swal.fire({ icon: 'warning', title: 'Abaixo do mínimo', html: $('<div>').text($('#preco_alerta').text()).html() + '<br><br>Reduza o desconto ou peça a liberação do supervisor (botão no aviso do produto).' });
        return;
    }
    let item = {
        id: $('#produto_id').val(),
        quantidade: $('#m_quantidade').val(),
        preco: $('#m_preco').val(),
        per_desc: $('#m_per_desc').val(),
        desconto: $('#m_desconto').val(),
        total: $('#m_total').val(),
        ...dadosDaLinha(),
    }
    
    await ProdutoSalvar(item)
                
    ProdutoTotais()
    Impostos()
    
    if($('#position').val() != ''){
        $('#modal-produto').modal('hide')
    }else{
        ModalProduto()
    }
}

function TotalGeral(){
    // Total do cálculo da API (o mesmo TOTAL_GERAL que ela grava, com IPI, ICMS ST, FCP-ST, ICMS recolhido e retenções)
    // + o acréscimo financeiro; enquanto o cálculo não volta, a soma simples, sem impostos. Campo ausente vale 0.
    const valor = (seletor) => DecimalToFloat($(seletor).val()) || 0
    const calculado = totalCalculado()
    const semImpostos = valor('#total_produtos') - valor('#desconto_produto') + valor('#total_servico') - valor('#desconto_servico')
        + valor('#valor_frete') + valor('#valor_seguro') + valor('#outras_despesas')
    let total
    if (calculado !== null) {
        total = calculado + valor('#adic_financeiro')
    } else {
        total = semImpostos + valor('#adic_financeiro')
        agendarImpostos()
    }
    const texto = DecimalInterno(total, 2)
    $('#total_geral_barra').text(texto)
    $('#impostos_total_texto').text(DecimalInterno(calculado !== null ? calculado - semImpostos : 0, 2))
    if ($('#total_geral').val() !== texto) {
        $('#total_geral').val(texto)
        CalculaValorParcelas()
    }
}

export {
    GetProdutoId,
    GetAddProdutoMobile,
    ModalProduto,
    ProdutoSalvar,
    CalculaValoresProdutos,
    ProdutoRemover,
    ProdutoTotais,
    ModalProdutoSalvar,
    TotalGeral
}