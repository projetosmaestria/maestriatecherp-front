import { api_get } from "../helpers/api/get.js";
import { api_post } from "../helpers/api/post.js";

// Controle da tela de Geração de Ordens de Produção (OP) no módulo PPCP.
$(document).ready(function() {
    // --- ESTADO GLOBAL DA APLICACAO ---
    let currentStep = 0; // 0: Selecionar Pedido, 1: Gerar OP, 2: Sucesso
    let selectedOrder = null;
    let parsedTreeProducts = []; // Contém os produtos do pedido estruturados em árvore
    let isAllExpanded = false;

    // Estado da paginacao de pedidos
    let currentPage = 1;
    let pageSize = 15;
    let totalRecords = 0;

    // --- REQUISICOES DE API ---
    async function callApiGet(endpoint, params = {}) {
        let formattedEndpoint = endpoint;
        if (endpoint === '/pedido') {
            formattedEndpoint = '/pedido/';
        }

        if (typeof headers !== 'undefined') {
            headers['x-access-token'] = localStorage.getItem("x-access-token");
        }

        const res = await api_get(formattedEndpoint, params);
        if (typeof res === 'string' && res.startsWith('HTTP error:')) {
            throw new Error(res);
        }
        return res;
    }

    async function callApiPost(endpoint, body = {}) {
        if (typeof headers !== 'undefined') {
            headers['x-access-token'] = localStorage.getItem("x-access-token");
        }

        const res = await api_post(endpoint, JSON.stringify(body));
        if (typeof res === 'string' && res.startsWith('HTTP error:')) {
            throw new Error(res);
        }
        return res;
    }

    // --- INICIALIZACAO ---
    function init() {
        renderOrders();
        bindEvents();
    }

    // --- VINCULACAO DE EVENTOS ---
    function bindEvents() {
        $('#order-page-size').on('change', function() {
            pageSize = parseInt($(this).val()) || 15;
            currentPage = 1;
            renderOrders();
        });

        let searchTimeout;
        $('#order-search-input').on('input', function() {
            const query = $(this).val();
            
            if (query.trim().length > 0) {
                $('#btn-clear-search-wrap').show();
            } else {
                $('#btn-clear-search-wrap').hide();
            }

            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                currentPage = 1;
                renderOrders();
            }, 300);
        });

        $('#order-status-filter').on('change', function() {
            currentPage = 1;
            renderOrders();
        });

        $('#btn-clear-search').on('click', function() {
            $('#order-search-input').val('');
            $('#btn-clear-search-wrap').hide();
            currentPage = 1;
            renderOrders();
            $('#order-search-input').focus();
        });

        $('#btn-refresh-orders').on('click', function() {
            currentPage = 1;
            renderOrders();
        });

        $('#btn-back-to-orders, #btn-cancel-op').on('click', function() {
            selectedOrder = null;
            parsedTreeProducts = [];
            updateStep(0);
        });

        // Botão para expandir/recolher tudo na TreeTable
        $('#btn-toggle-expand').on('click', function() {
            isAllExpanded = !isAllExpanded;
            setAllExpanded(parsedTreeProducts, isAllExpanded);
            updateToggleExpandButton();
            renderTreeTable();
        });

        // Checkbox principal no cabeçalho para marcar/desmarcar todos na árvore
        $('#chk-select-all-ops').on('change', function() {
            const checked = $(this).is(':checked');
            setAllChecked(parsedTreeProducts, checked);
            renderTreeTable();
        });

        // Eventos delegados na TreeTable para interação dinâmica com os nós
        const tbody = $('#op-products-body');
        
        // 1. Expandir/recolher nó
        tbody.on('click', '.btn-toggle-node', function() {
            const code = $(this).data('code');
            findAndToggleNode(parsedTreeProducts, String(code), 'expanded');
            renderTreeTable();
        });

        // 2. Marcar/desmarcar checkbox de um nó (e propagar para os descendentes)
        tbody.on('change', '.chk-select-op', function() {
            const code = $(this).data('code');
            const checked = $(this).is(':checked');
            findAndSetNodeChecked(parsedTreeProducts, String(code), checked);
            renderTreeTable();
        });

        // 3. Atualizar quantidade e recalcular recursivamente nos filhos
        tbody.on('input', '.txt-op-qty', function() {
            const code = $(this).data('code');
            const newQty = parseFloat($(this).val()) || 0;
            findAndUpdateNodeQty(parsedTreeProducts, String(code), newQty);
            renderTreeTable();
        });

        // Botões para gerar ordens de produção
        $('.btn-generate-production-orders-action').on('click', function() {
            const produtosSelecionados = [];
            
            // Função auxiliar para coletar os itens selecionados (checked) de forma recursiva
            function coletarMarcados(nodes) {
                for (const node of nodes) {
                    if (node.checked) {
                        produtosSelecionados.push({
                            produtoId: node.prodId,
                            quantidade: node.qty
                        });
                    }
                    if (node.children && node.children.length > 0) {
                        coletarMarcados(node.children);
                    }
                }
            }
            coletarMarcados(parsedTreeProducts);

            if (produtosSelecionados.length === 0) {
                Swal.fire('Atenção', 'Selecione pelo menos um produto na estrutura para gerar a ordem de produção.', 'warning');
                return;
            }

            Swal.fire({
                title: 'Gerar Ordens de Produção?',
                text: `Isso gerará ${produtosSelecionados.length} ordens de produção no sistema correspondentes aos componentes selecionados na engenharia.`,
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#28a745',
                cancelButtonColor: '#d33',
                confirmButtonText: 'Sim, Gerar OPs',
                cancelButtonText: 'Cancelar'
            }).then((result) => {
                if (result.isConfirmed) {
                    Swal.fire({
                        title: 'Gerando Ordens de Produção...',
                        html: 'Criando ordens de produção, roteiros e vinculando ao pedido de venda...',
                        allowOutsideClick: false,
                        didOpen: () => {
                            Swal.showLoading();
                        }
                    });

                    const opPayload = {
                        pedidoId: selectedOrder ? selectedOrder.codigo : null,
                        produtos: produtosSelecionados
                    };

                    callApiPost('/prod_engenharia/gerar_op', opPayload).then(response => {
                        Swal.close();
                        if (response && response.success) {
                            let listHtml = '<ul class="text-left font-weight-bold" style="max-height: 200px; overflow-y: auto;">';
                            response.data.forEach(op => {
                                listHtml += `<li>OP ${op.codProducao}: ${op.descricao} (${parseFloat(op.quantidade)} itens)</li>`;
                            });
                            listHtml += '</ul>';

                            Swal.fire({
                                title: 'Sucesso!',
                                html: `Ordens de produção criadas com sucesso!<br><br>${listHtml}`,
                                icon: 'success'
                            }).then(() => {
                                updateStep(2);
                            });
                        } else {
                            console.error("Erro retornado pela API de OPs:", response.message);
                            Swal.fire('Erro', response.message || 'Erro ao gerar ordens de produção.', 'error');
                        }
                    }).catch(err => {
                        Swal.close();
                        console.error("Erro de comunicação ao gerar OPs:", err);
                        Swal.fire('Erro', 'Ocorreu um erro de comunicação com o servidor.', 'error');
                    });
                }
            });
        });

        $('#btn-reset-flow').on('click', function() {
            resetFlow();
        });
    }

    function updateStep(step) {
        currentStep = step;
        
        $('.flow-panel').hide();
        
        const step0 = $('#step-0-indicator');
        const step1 = $('#step-1-indicator');
        const line1 = $('#step-connector-1');

        $('.step-circle').removeClass('active completed').html('');
        $('.step-title').removeClass('font-weight-bold text-primary text-success').addClass('text-muted');
        $('.step-line').removeClass('active');

        step0.find('.step-circle').text('1');
        step1.find('.step-circle').text('2');

        if (step === 0) {
            $('#panel-select-order').show();
            step0.find('.step-circle').addClass('active');
            step0.find('.step-title').addClass('font-weight-bold text-primary').removeClass('text-muted');
        } else if (step === 1) {
            $('#panel-generate-op').show();
            
            step0.find('.step-circle').addClass('completed').html('<i class="fas fa-check"></i>');
            step0.find('.step-title').addClass('font-weight-bold text-success').removeClass('text-muted');
            line1.addClass('active');

            step1.find('.step-circle').addClass('active');
            step1.find('.step-title').addClass('font-weight-bold text-primary').removeClass('text-muted');
        } else if (step === 2) {
            $('#panel-success').show();
            
            step0.find('.step-circle').addClass('completed').html('<i class="fas fa-check"></i>');
            step1.find('.step-circle').addClass('completed').html('<i class="fas fa-check"></i>');
            
            step0.find('.step-title').addClass('font-weight-bold text-success').removeClass('text-muted');
            step1.find('.step-title').addClass('font-weight-bold text-success').removeClass('text-muted');
            
            line1.addClass('active');
        }
    }

    function resetFlow() {
        selectedOrder = null;
        parsedTreeProducts = [];
        $('#order-search-input').val('');
        currentPage = 1;
        pageSize = 15;
        $('#order-page-size').val("15");
        $('#order-status-filter').val("").trigger('change');
        $('#btn-clear-search-wrap').hide();
        
        renderOrders();
        updateStep(0);
    }

    // Atualiza o estado visual do botão expandir/recolher tudo
    function updateToggleExpandButton() {
        const btn = $('#btn-toggle-expand');
        if (isAllExpanded) {
            btn.html('<i class="fas fa-angle-double-up mr-1"></i><span>Recolher Tudo</span>');
            btn.removeClass('btn-primary').addClass('btn-light border');
        } else {
            btn.html('<i class="fas fa-angle-double-down mr-1"></i><span>Expandir Tudo</span>');
            btn.removeClass('btn-light border').addClass('btn-primary');
        }
    }

    // --- TRADUZIR SITUACAO E FORMATAR BADGES ---
    function getStatusExtenso(situacao, tipo) {
        switch(situacao) {
            case 'AI': return { nome: 'Aprovado Integral', class: 'bg-success' };
            case 'EA': 
                if(tipo === "1") return { nome: 'Orçamento', class: 'bg-info' };
                else if(tipo === "3") return { nome: 'Ordem de Serviço', class: 'bg-primary' };
                return { nome: 'Em andamento', class: 'bg-primary' };
            case 'RE': return { nome: 'Reprovado', class: 'bg-danger' };
            case 'FI': return { nome: 'Faturado', class: 'bg-warning text-dark' };
            case 'FP': return { nome: 'Faturado Parcial', class: 'bg-info' };
            case 'BM': return { nome: 'Baixa Manual', class: 'bg-secondary' };
            case 'CA': return { nome: 'Cancelado', class: 'bg-danger' };
            default: return { nome: 'Status Desconhecido', class: 'bg-secondary' };
        }
    }

    // --- RENDERIZAR PEDIDOS ---
    function renderOrders() {
        const tbody = $('#order-table-body');
        const query = $('#order-search-input').val();
        const situacao = $('#order-status-filter').val();
        
        tbody.html(`
            <tr>
                <td colspan="6" class="text-center py-5 text-muted">
                    <div class="spinner-border spinner-border text-primary mb-3" role="status"></div>
                    <div>Carregando pedidos do sistema...</div>
                </td>
            </tr>
        `);

        const params = {
            offset: (currentPage - 1) * pageSize,
            limit: pageSize,
            texto: query,
            tipo: '1'
        };
        if (situacao) {
            params.situacao = situacao;
        } else {
            params.situacao = 'AI,AP,RE,FI,FP,BM,CA';
        }

        callApiGet('/pedido', params).then(response => {
            tbody.empty();
            
            const pedidos = response.data || [];
            totalRecords = typeof response.total !== 'undefined' ? parseInt(response.total) : pedidos.length;

            if (pedidos.length === 0) {
                tbody.html(`
                    <tr>
                        <td colspan="6" class="text-center py-5 text-muted">
                            <i class="fas fa-search mb-2" style="font-size: 24px; opacity: 0.5;"></i>
                            <div>Nenhum pedido de venda encontrado para os filtros selecionados.</div>
                        </td>
                    </tr>
                `);
                renderPagination();
                return;
            }

            pedidos.forEach(order => {
                const statusInfo = getStatusExtenso(order.situacao, order.tipo);
                const dataCad = (moment(order.data_cadastro).isValid()) ? moment(order.data_cadastro).format('DD/MM/YYYY') : "—";
                const clienteNome = order.cliente ? order.cliente.nome : "—";
                const vendedorNome = order.vendedor ? order.vendedor.nome : "—";

                const trHtml = `
                    <tr>
                        <td class="font-weight-bold text-primary">${order.codigo}</td>
                        <td>${clienteNome}</td>
                        <td>${vendedorNome}</td>
                        <td class="text-center">${dataCad}</td>
                        <td class="text-center">
                            <span class="badge ${statusInfo.class} px-2 py-1">${statusInfo.nome}</span>
                        </td>
                        <td class="text-center">
                            <button type="button" class="btn btn-xs btn-primary btn-select-order text-white" data-id="${order.codigo}">
                                <i class="fas fa-chevron-right mr-1"></i> Selecionar
                            </button>
                        </td>
                    </tr>
                `;
                tbody.append(trHtml);
            });

            $('.btn-select-order').on('click', function() {
                const id = $(this).data('id');
                const order = pedidos.find(o => o.codigo === id);
                if (order) {
                    loadOrderDetails(order);
                }
            });

            renderPagination();

        }).catch(err => {
            console.error("Erro ao carregar pedidos da API:", err);
            tbody.empty();
            totalRecords = 0;

            tbody.html(`
                <tr>
                    <td colspan="6" class="text-center py-5 text-danger">
                        <i class="fas fa-exclamation-triangle mb-2" style="font-size: 24px; opacity: 0.8;"></i>
                        <div class="font-weight-bold">Nenhum pedido foi encontrado devido a uma falha na requisição.</div>
                        <div class="text-muted small mt-1">Erro: ${err.message || err}</div>
                    </td>
                </tr>
            `);

            renderPagination();
        });
    }

    // --- GERAR PAGINACAO ---
    function renderPagination() {
        const totalPages = Math.ceil(totalRecords / pageSize) || 1;
        
        if (currentPage > totalPages) {
            currentPage = totalPages;
        }

        const start = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1;
        const end = Math.min(currentPage * pageSize, totalRecords);
        $('#pagination-info').text(`Mostrando ${start}-${end} de ${totalRecords} pedidos`);

        const paginationList = $('#orders-pagination-list');
        paginationList.empty();

        const prevDisabled = currentPage === 1 ? 'disabled' : '';
        paginationList.append(`
            <li class="page-item ${prevDisabled}">
                <a class="page-link" href="#" data-page="${currentPage - 1}" aria-label="Anterior">
                    <span aria-hidden="true">&laquo;</span>
                </a>
            </li>
        `);

        let startPage = Math.max(1, currentPage - 2);
        let endPage = Math.min(totalPages, currentPage + 2);

        if (startPage > 1) {
            paginationList.append(`
                <li class="page-item">
                    <a class="page-link" href="#" data-page="1">1</a>
                </li>
            `);
            if (startPage > 2) {
                paginationList.append(`
                    <li class="page-item disabled">
                        <span class="page-link">...</span>
                    </li>
                `);
            }
        }

        for (let i = startPage; i <= endPage; i++) {
            const activeClass = i === currentPage ? 'active' : '';
            paginationList.append(`
                <li class="page-item ${activeClass}">
                    <a class="page-link" href="#" data-page="${i}">${i}</a>
                </li>
            `);
        }

        if (endPage < totalPages) {
            if (endPage < totalPages - 1) {
                paginationList.append(`
                    <li class="page-item disabled">
                        <span class="page-link">...</span>
                    </li>
                `);
            }
            paginationList.append(`
                <li class="page-item">
                    <a class="page-link" href="#" data-page="${totalPages}">${totalPages}</a>
                </li>
            `);
        }

        const nextDisabled = currentPage === totalPages || totalRecords === 0 ? 'disabled' : '';
        paginationList.append(`
            <li class="page-item ${nextDisabled}">
                <a class="page-link" href="#" data-page="${currentPage + 1}" aria-label="Próximo">
                    <span aria-hidden="true">&raquo;</span>
                </a>
            </li>
        `);

        paginationList.find('.page-link').off('click').on('click', function(e) {
            e.preventDefault();
            const parent = $(this).parent();
            if (parent.hasClass('disabled') || parent.hasClass('active')) {
                return;
            }
            const page = parseInt($(this).data('page'));
            if (page >= 1 && page <= totalPages) {
                currentPage = page;
                renderOrders();
            }
        });
    }

    // --- MONTAGEM DA ARVORE RECURSIVA ---
    // Busca a estrutura de engenharia cadastrada no banco para um produto e seus filhos recursivamente
    // Preenche recursivamente as propriedades code e level da hierarquia para exibição na TreeTable
    function preencherMetadadosArvore(nodes, level = 0, prefix = '1') {
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            node.level = level + 1;
            node.code = `${prefix}.${i + 1}`;
            node.expanded = false;
            node.checked = true;
            if (node.children && node.children.length > 0) {
                preencherMetadadosArvore(node.children, level + 1, node.code);
            }
        }
    }

    // Busca a estrutura de engenharia montada recursivamente no servidor (requisição única)
    async function carregarEstruturaProduto(produtoId, level = 0, prefix = '1', parentQty = 1) {
        console.log(`[ÁRVORE ENGENHARIA] Carregando estrutura unificada para o produto ID: ${produtoId}`);
        try {
            const res = await callApiGet(`/prod_engenharia/arvore/${produtoId}`);
            const nodes = res.data || [];
            
            // Recalcula recursivamente as quantidades proporcionais com base na quantidade do pai no pedido
            function ajustarQuantidadesProporcionais(itens, pQty) {
                for (let i = 0; i < itens.length; i++) {
                    const item = itens[i];
                    item.qty = item.qty_unitaria * pQty;
                    if (item.children && item.children.length > 0) {
                        ajustarQuantidadesProporcionais(item.children, item.qty);
                    }
                }
            }
            ajustarQuantidadesProporcionais(nodes, parentQty);
            preencherMetadadosArvore(nodes, level, prefix);
            
            return nodes;
        } catch (err) {
            console.error(`[ÁRVORE ENGENHARIA] Falha ao obter a árvore unificada de ${produtoId}:`, err);
            throw err;
        }
    }

    // --- CARREGAR ESTRUTURA DOS ITENS DO PEDIDO ---
    async function loadOrderDetails(order) {
        selectedOrder = order;
        
        $('#selected-order-info').html(`<i class="fas fa-clipboard-list text-muted mr-1"></i> Pedido <strong>${order.codigo}</strong> · Cliente: <strong>${order.cliente ? order.cliente.nome : '—'}</strong>`);

        Swal.fire({
            title: 'Carregando...',
            html: 'Buscando produtos do pedido e construindo a árvore de engenharia recursivamente...',
            allowOutsideClick: false,
            didOpen: () => {
                Swal.showLoading();
            }
        });

        try {
            console.log(`[ÁRVORE ENGENHARIA] Iniciando carregamento do pedido: ${order.codigo}`);
            // 1. Busca os produtos do pedido de venda
            const response = await callApiGet(`/pedido/${order.codigo}`);
            console.log(`[ÁRVORE ENGENHARIA] Resposta do pedido ${order.codigo}:`, response);
            const produtosPedido = response.produtos || [];
            
            if (produtosPedido.length === 0) {
                console.warn(`[ÁRVORE ENGENHARIA] Pedido ${order.codigo} não possui produtos.`);
                Swal.close();
                Swal.fire('Atenção', 'Este pedido não possui produtos cadastrados.', 'warning');
                return;
            }

            // 1.2. Busca as importações de estrutura realizadas para este pedido
            let importacoes = [];
            try {
                const importacoesRes = await callApiGet('/prod_engenharia/importacoes', { pedido_id: order.codigo });
                importacoes = importacoesRes.data || [];
                console.log(`[ÁRVORE ENGENHARIA] Importações encontradas para o pedido:`, importacoes);
            } catch (impErr) {
                console.error(`[ÁRVORE ENGENHARIA] Erro ao carregar importações de estruturas do pedido:`, impErr);
            }

            parsedTreeProducts = [];
            let indexHierarquia = 1;

            // 2. Para cada produto do pedido, verifica se possui engenharia cadastrada e importada na tabela import_estrutura
            for (const item of produtosPedido) {
                const prodCode = item.produto ? item.produto.codigo : item.produto_id;
                const prodDesc = item.produto ? item.produto.descricao : 'Item sem descrição';
                const qtyVal = parseFloat(item.quantidade || 1);
                const unitVal = item.unidade || 'UN';

                console.log(`[ÁRVORE ENGENHARIA] Verificando se o produto ${prodCode} possui estrutura importada para este pedido`);

                const foiImportado = importacoes.some(imp => imp.produto_id === prodCode);

                if (foiImportado) {
                    const prefix = String(indexHierarquia);
                    
                    // Cria o nó raiz (produto principal do pedido)
                    const rootNode = {
                        code: prefix,
                        level: 0,
                        prodId: prodCode,
                        name: prodDesc,
                        unit: unitVal,
                        qty: qtyVal,
                        qty_unitaria: 1,
                        codigo_sax: prodCode,
                        children: [],
                        expanded: false,
                        checked: true
                    };

                    console.log(`[ÁRVORE ENGENHARIA] Carregando filhos recursivamente para o nó raiz: ${prodCode}`);
                    try {
                        rootNode.children = await carregarEstruturaProduto(prodCode, 0, prefix, qtyVal);
                    } catch (structErr) {
                        console.error(`[ÁRVORE ENGENHARIA] Erro ao carregar árvore recursiva do produto ${prodCode}:`, structErr);
                    }
                    
                    parsedTreeProducts.push(rootNode);
                    indexHierarquia++;
                } else {
                    console.log(`[ÁRVORE ENGENHARIA] Produto ${prodCode} não possui registro de importação de estrutura para este pedido.`);
                }
            }

            Swal.close();

            if (parsedTreeProducts.length === 0) {
                console.warn(`[ÁRVORE ENGENHARIA] Nenhum produto do pedido ${order.codigo} possui engenharia cadastrada.`);
                Swal.fire({
                    title: 'Sem Engenharia Importada',
                    text: 'Nenhum dos produtos deste pedido possui estrutura de engenharia cadastrada no sistema. Não é possível gerar OPs.',
                    icon: 'warning'
                });
                return;
            }

            // Exibe a tela de parametrização de OPs
            isAllExpanded = false;
            updateToggleExpandButton();
            renderTreeTable();
            updateStep(1);

        } catch (err) {
            Swal.close();
            console.error("[ÁRVORE ENGENHARIA] Erro geral ao construir a árvore de engenharia:", err);
            
            let detailedError = "";
            if (err instanceof Error) {
                detailedError = err.message + (err.stack ? "\n" + err.stack : "");
            } else if (typeof err === 'object') {
                try {
                    detailedError = JSON.stringify(err, Object.getOwnPropertyNames(err));
                } catch(e) {
                    detailedError = JSON.stringify(err);
                }
            } else {
                detailedError = String(err);
            }
            
            Swal.fire({
                title: 'Erro',
                html: `Ocorreu um erro ao construir a árvore de engenharia do pedido. Detalhes técnicos:<br><br><pre class="text-left font-weight-bold p-3 bg-light text-danger" style="font-size: 11.5px; max-height: 250px; overflow-y: auto; white-space: pre-wrap; font-family: monospace;">${detailedError}</pre>`,
                icon: 'error'
            });
        }
    }

    // --- CONTROLE DOS ESTADOS DOS NOS DA ARVORE ---

    // Toggle expandir/recolher nó
    function findAndToggleNode(nodes, code, property) {
        for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].code === code) {
                nodes[i][property] = !nodes[i][property];
                return true;
            }
            if (nodes[i].children && nodes[i].children.length > 0) {
                if (findAndToggleNode(nodes[i].children, code, property)) return true;
            }
        }
        return false;
    }

    // Expandir ou recolher todos
    function setAllExpanded(nodes, expanded) {
        for (let i = 0; i < nodes.length; i++) {
            nodes[i].expanded = expanded;
            if (nodes[i].children && nodes[i].children.length > 0) {
                setAllExpanded(nodes[i].children, expanded);
            }
        }
    }

    // Marcar/Desmarcar nó (propaga dinamicamente para os filhos)
    function findAndSetNodeChecked(nodes, code, checked) {
        for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].code === code) {
                nodes[i].checked = checked;
                // Propaga recursivamente a mesma seleção para todos os descendentes
                propagateCheck(nodes[i].children, checked);
                return true;
            }
            if (nodes[i].children && nodes[i].children.length > 0) {
                if (findAndSetNodeChecked(nodes[i].children, code, checked)) return true;
            }
        }
        return false;
    }

    function propagateCheck(nodes, checked) {
        for (let i = 0; i < nodes.length; i++) {
            nodes[i].checked = checked;
            if (nodes[i].children && nodes[i].children.length > 0) {
                propagateCheck(nodes[i].children, checked);
            }
        }
    }

    // Marca ou desmarca toda a árvore (cabeçalho)
    function setAllChecked(nodes, checked) {
        for (let i = 0; i < nodes.length; i++) {
            nodes[i].checked = checked;
            if (nodes[i].children && nodes[i].children.length > 0) {
                setAllChecked(nodes[i].children, checked);
            }
        }
    }

    // Atualiza quantidade editada e recalcula recursivamente nos descendentes
    function findAndUpdateNodeQty(nodes, code, qty) {
        for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].code === code) {
                nodes[i].qty = qty;
                // Recalcula quantidades dos filhos proporcionalmente
                recalculateChildrenQty(nodes[i].children, qty);
                return true;
            }
            if (nodes[i].children && nodes[i].children.length > 0) {
                if (findAndUpdateNodeQty(nodes[i].children, code, qty)) return true;
            }
        }
        return false;
    }

    function recalculateChildrenQty(nodes, parentQty) {
        for (let i = 0; i < nodes.length; i++) {
            nodes[i].qty = nodes[i].qty_unitaria * parentQty;
            if (nodes[i].children && nodes[i].children.length > 0) {
                recalculateChildrenQty(nodes[i].children, nodes[i].qty);
            }
        }
    }

    // Conta total de nós na árvore
    function countAll(nodes) {
        let n = 0;
        for (const node of nodes) {
            n++;
            if (node.children && node.children.length > 0) {
                n += countAll(node.children);
            }
        }
        return n;
    }

    // Achata a árvore em array linear de acordo com a visibilidade dos nós expandidos
    function flattenTree(nodes, result = []) {
        for (const node of nodes) {
            result.push(node);
            if (node.expanded && node.children && node.children.length > 0) {
                flattenTree(node.children, result);
            }
        }
        return result;
    }

    // --- RENDERIZAR TREETABLE DE OPS ---
    function renderTreeTable() {
        const tbody = $('#op-products-body');
        tbody.empty();

        const totalItems = countAll(parsedTreeProducts);
        $('#toolbar-summary-text').text(`${totalItems} componente${totalItems !== 1 ? 's' : ''} na estrutura da engenharia`);

        if (parsedTreeProducts.length === 0) {
            tbody.html(`<tr><td colspan="5" class="text-center py-5 text-muted">A estrutura está vazia.</td></tr>`);
            return;
        }

        const visibleRows = flattenTree(parsedTreeProducts);

        visibleRows.forEach(row => {
            const hasChildren = row.children && row.children.length > 0;
            const isRoot = row.level === 0;

            // Desenha guias pontilhadas estruturais baseadas no nível
            let guidesHtml = '';
            for (let l = 0; l < row.level; l++) {
                guidesHtml += `<span class="tree-guide-line"></span>`;
            }

            // Botão de expandir/recolher
            let toggleBtnHtml = '';
            if (hasChildren) {
                const iconClass = row.expanded ? 'fa-chevron-up' : 'fa-chevron-down';
                toggleBtnHtml = `
                    <button type="button" class="toggle-tree-btn btn-toggle-node" data-code="${row.code}" title="${row.expanded ? 'Recolher' : 'Expandir'}">
                        <i class="fas ${iconClass}" style="font-size: 10px;"></i>
                    </button>
                `;
            } else {
                toggleBtnHtml = `
                    <div class="d-inline-flex align-items-center justify-content-center" style="width: 22px; height: 22px; margin-right: 8px;">
                        <div style="width: 6px; height: 6px; border-radius: 50%; background: #ccc; opacity: 0.6;"></div>
                    </div>
                `;
            }

            // Estilos de tipografia por nível
            const fontSize = isRoot ? '14.5px' : (row.level === 1 ? '13.5px' : '13px');
            const fontWeight = isRoot ? 'bold' : (row.level === 1 ? '600' : 'normal');

            // Renderiza linha do componente
            const trHtml = `
                <tr class="product-row">
                    <td>
                        <div class="d-flex align-items-center">
                            <div style="display: inline-flex; align-items: center; flex-shrink: 0;">
                                ${guidesHtml}
                            </div>
                            ${toggleBtnHtml}
                            <span class="badge badge-code badge-code-${Math.min(row.level, 5)} ml-1">${row.code}</span>
                        </div>
                    </td>
                    <td>
                        <div class="d-flex align-items-center flex-wrap" style="gap: 6px;">
                            <input type="checkbox" class="chk-select-op mr-2" data-code="${row.code}" ${row.checked ? 'checked' : ''}>
                            <span class="product-name text-level-${Math.min(row.level, 5)}" style="font-size: ${fontSize}; font-weight: ${fontWeight};">
                                ${row.name}
                            </span>
                            <span class="badge badge-light border text-muted ml-2" style="font-size: 11px;" title="Código no Sax"><i class="fas fa-fingerprint mr-1"></i>SAX: ${row.codigo_sax}</span>
                        </div>
                    </td>
                    <td class="text-center">
                        <span class="badge badge-light border px-2 py-1">${row.unit}</span>
                    </td>
                    <td class="text-right font-weight-bold text-muted">
                        ${row.qty.toFixed(4)} ${row.unit}
                    </td>
                    <td class="text-center">
                        <input type="number" class="form-control form-control-sm mx-auto txt-op-qty text-center" data-code="${row.code}" style="width: 100px;" value="${row.qty}" min="0.0001" step="any" ${row.checked ? '' : 'disabled'}>
                    </td>
                </tr>
            `;
            tbody.append(trHtml);
        });
    }

    init();
});
