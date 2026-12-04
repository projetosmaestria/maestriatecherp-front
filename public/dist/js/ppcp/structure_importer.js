import { api_get } from "../helpers/api/get.js";
import { api_post } from "../helpers/api/post.js";
import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";

// Script de controle do Importador de Estruturas no módulo PPCP.
$(document).ready(function() {
    // --- ESTADO GLOBAL DA APLICACAO ---
    let currentStep = 0; // 0: Select Order, 1: Select Product, 2: Upload File, 3: Preview Tree, 4: Success
    let selectedOrder = null;
    let selectedProduct = null;
    let parsedTreeData = null;
    let uploadedFileName = '';
    let isAllExpanded = true;
    let isAllOpsExpanded = true;

    // Estado da paginacao de pedidos
    let currentPage = 1;
    let pageSize = 15;
    let totalRecords = 0;

    // Cores sofisticadas para diferenciação visual dos níveis hierárquicos
    const LEVEL_COLORS = ['#1e3a8a', '#047857', '#b45309', '#6d28d9', '#0369a1', '#be185d', '#4b5563', '#374151', '#1f2937', '#111827'];

    // --- REQUISICOES DE API ---
    async function callApiGet(endpoint, params = {}) {
        // Garante a barra final na rota de pedidos
        let formattedEndpoint = endpoint;
        if (endpoint === '/pedido') {
            formattedEndpoint = '/pedido/';
        }

        // Atualiza dinamicamente o x-access-token do headers antes do envio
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
        // Atualiza dinamicamente o x-access-token do headers antes do envio
        if (typeof headers !== 'undefined') {
            headers['x-access-token'] = localStorage.getItem("x-access-token");
        }

        // 403 (caminho da permissão), 409 e 422 mostram o aviso da API antes de seguir com o erro
        const r = await api_requisicao("POST", endpoint, body);
        if (!r.ok) {
            if ([403, 409, 422].includes(r.status)) await avisarErroApi(r, "Não foi possível concluir");
            throw new Error(r.status === 403 ? "Sem permissão para esta operação." : (r.mensagem || `HTTP error: ${r.status}`));
        }
        return r.dados;
    }

    // --- INICIALIZACAO ---
    function init() {
        renderOrders();
        bindEvents();
    }

    // --- VINCULACAO DE EVENTOS ---
    function bindEvents() {
        // Evento de alteracao da quantidade de itens por pagina
        $('#order-page-size').on('change', function() {
            pageSize = parseInt($(this).val()) || 15;
            currentPage = 1; // Reseta para a primeira pagina
            renderOrders();
        });

        // Evento de pesquisa de pedidos por texto
        let searchTimeout;
        $('#order-search-input').on('input', function() {
            const query = $(this).val();
            
            if (query.trim().length > 0) {
                $('#btn-clear-search-wrap').show();
            } else {
                $('#btn-clear-search-wrap').hide();
            }

            // Debounce para evitar sobrecarga nas chamadas de API
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                currentPage = 1; // Reseta para a primeira pagina
                renderOrders();
            }, 300);
        });

        // Evento de alteração do filtro de situação
        $('#order-status-filter').on('change', function() {
            currentPage = 1; // Reseta para a primeira pagina
            renderOrders();
        });

        // Botão para limpar o campo de busca
        $('#btn-clear-search').on('click', function() {
            $('#order-search-input').val('');
            $('#btn-clear-search-wrap').hide();
            currentPage = 1; // Reseta para a primeira pagina
            renderOrders();
            $('#order-search-input').focus();
        });

        // Botão de atualizar lista
        $('#btn-refresh-orders').on('click', function() {
            currentPage = 1; // Reseta para a primeira pagina
            renderOrders();
        });

        // Botão voltar para listagem de pedidos
        $('#btn-back-to-orders').on('click', function() {
            selectedOrder = null;
            selectedProduct = null;
            updateStep(0);
        });

        // Botão voltar para seleção de produtos
        $('#btn-back-to-products').on('click', function() {
            selectedProduct = null;
            updateStep(1);
        });

        // Botão voltar do Preview para Upload (exibe modal de confirmação)
        $('#btn-back-to-upload').on('click', function() {
            $('#modalConfirmReset').modal('show');
        });

        // Confirmar reinício do processo no modal
        $('#btn-modal-reset-confirm').on('click', function() {
            $('#modalConfirmReset').modal('hide');
            resetFlow();
        });

        // Eventos de drag e drop do arquivo
        const dropzone = $('#dropzone-file-container');
        
        dropzone.on('dragover', function(e) {
            e.preventDefault();
            e.stopPropagation();
            $(this).addClass('bg-light border-primary');
        });

        dropzone.on('dragleave', function(e) {
            e.preventDefault();
            e.stopPropagation();
            $(this).removeClass('bg-light border-primary');
        });

        dropzone.on('drop', function(e) {
            e.preventDefault();
            e.stopPropagation();
            $(this).removeClass('bg-light border-primary');
            
            const files = e.originalEvent.dataTransfer.files;
            if (files.length > 0) {
                handleFile(files[0]);
            }
        });

        // Input tradicional de arquivo
        $('#excel-file-input').on('change', function(e) {
            const files = e.target.files;
            if (files.length > 0) {
                handleFile(files[0]);
            }
        });

        // Baixar planilha de exemplo
        $('#btn-download-sample').on('click', function() {
            downloadSampleFile();
        });

        // Toolbar da TreeTable de revisão (expandir/recolher dinâmicos)
        $('#btn-toggle-expand').on('click', function() {
            isAllExpanded = !isAllExpanded;
            setAllExpanded(parsedTreeData.products, isAllExpanded);
            updateToggleExpandButton();
            renderTreeTable();
        });

        $('#btn-toggle-ops-visibility').on('click', function() {
            isAllOpsExpanded = !isAllOpsExpanded;
            setAllOpsExpanded(parsedTreeData.products, isAllOpsExpanded);
            updateToggleOpsButton();
            renderTreeTable();
        });

        // Abrir modal de confirmação
        $('#btn-show-confirm-modal').on('click', function() {
            const total = countAll(parsedTreeData.products);
            const totalOps = countOperations(parsedTreeData.products);
            const maxLvl = maxLevel(parsedTreeData.products);
            const rootCount = parsedTreeData.products.length;

            $('#confirm-total-products').text(total);
            $('#confirm-root-products').text(rootCount);
            $('#confirm-max-levels').text(maxLvl + 1);
            
            if (totalOps > 0) {
                $('#confirm-total-operations').text(totalOps);
                $('#confirm-row-ops').show();
            } else {
                $('#confirm-row-ops').hide();
            }

            $('#modalConfirmCadastro').modal('show');
        });

        // Confirmar Cadastro de Estrutura no modal
        $('#btn-modal-confirm-submit').on('click', function() {
            $('#modalConfirmCadastro').modal('hide');
            
            const flatList = [];
            function flattenForPost(nodes) {
                for (const node of nodes) {
                    flatList.push({
                        code: node.code,
                        name: node.name,
                        unit: node.unit,
                        qty: node.qty,
                        codigo_sax: node.codigo_sax,
                        peso: node.peso,
                        marca: node.marca,
                        modelo: node.modelo,
                        codigo: node.codigo,
                        material: node.material,
                        etapas_adicionais: (node.etapas_adicionais || []).map(e => typeof e === 'object' ? { name: e.name, cod_celula_ter: e.cod_celula_ter } : e),
                        cor: node.cor,
                        faces: node.faces,
                        as_m2: node.as_m2,
                        is_cor: node.is_cor,
                        codigo_cor_original: node.codigo_cor_original,
                        descricao_cor_original: node.descricao_cor_original
                    });
                    if (node.children && node.children.length > 0) {
                        flattenForPost(node.children);
                    }
                }
            }
            flattenForPost(parsedTreeData.products);

            Swal.fire({
                title: 'Gravando Estrutura...',
                html: 'Cadastrando produtos, vinculando engenharia e gerando roteiros...',
                allowOutsideClick: false,
                didOpen: () => {
                    Swal.showLoading();
                }
            });

            const payload = {
                pedido_id: selectedOrder.codigo,
                produto_pai_id: selectedProduct.produto ? selectedProduct.produto.codigo : selectedProduct.codigo,
                itens: flatList
            };

            callApiPost('/prod_engenharia/importar', payload).then(response => {
                Swal.close();
                if (response && response.success) {
                    const total = countAll(parsedTreeData.products);
                    $('#success-screen-text').text(`${total} componente${total !== 1 ? 's foram' : ' foi'} processado${total !== 1 ? 's' : ''} e cadastrado${total !== 1 ? 's' : ''} com sucesso no sistema.`);
                    
                    // Vai direto para o sucesso (passo 4)
                    updateStep(4);
                } else {
                    console.error("[IMPORTADOR FRONT] Erro retornado pela API:", response.message);
                    Swal.fire('Erro', response.message || 'Erro ao processar importação.', 'error');
                }
            }).catch(err => {
                Swal.close();
                console.error("[IMPORTADOR FRONT] Erro de comunicação com o servidor:", err);
                Swal.fire('Erro', 'Ocorreu um erro de comunicação com o servidor.', 'error');
            });
        });



        // Reiniciar fluxo do importador
        $('#btn-reset-flow').on('click', function() {
            resetFlow();
        });
    }

    function updateStep(step) {
        currentStep = step;
        
        // Esconde todos os paineis
        $('.flow-panel').hide();
        
        // Seletores de elementos do Stepper
        const step0 = $('#step-0-indicator');
        const step1 = $('#step-1-indicator');
        const step2 = $('#step-2-indicator');
        const line1 = $('#step-connector-1');
        const line2 = $('#step-connector-2');

        // Reseta estados do stepper
        $('.step-circle').removeClass('active completed').html('');
        $('.step-title').removeClass('font-weight-bold text-primary text-success').addClass('text-muted');
        $('.step-line').removeClass('active');

        // Restaura os números iniciais por padrão
        step0.find('.step-circle').text('1');
        step1.find('.step-circle').text('2');
        step2.find('.step-circle').text('3');

        if (step === 0) {
            $('#panel-select-order').show();
            step0.find('.step-circle').addClass('active');
            step0.find('.step-title').addClass('font-weight-bold text-primary').removeClass('text-muted');
        } else if (step === 1) {
            $('#panel-select-product').show();
            step0.find('.step-circle').addClass('active');
            step0.find('.step-title').addClass('font-weight-bold text-primary').removeClass('text-muted');
        } else if (step === 2) {
            $('#panel-upload-file').show();
            
            // Passo 1 completo
            step0.find('.step-circle').addClass('completed').html('<i class="fas fa-check"></i>');
            step0.find('.step-title').addClass('font-weight-bold text-success').removeClass('text-muted');
            line1.addClass('active');

            // Passo 2 ativo
            step1.find('.step-circle').addClass('active');
            step1.find('.step-title').addClass('font-weight-bold text-primary').removeClass('text-muted');
        } else if (step === 3) {
            $('#panel-preview-tree').show();
            
            // Passos 1 e 2 completos
            step0.find('.step-circle').addClass('completed').html('<i class="fas fa-check"></i>');
            step0.find('.step-title').addClass('font-weight-bold text-success').removeClass('text-muted');
            line1.addClass('active');

            step1.find('.step-circle').addClass('completed').html('<i class="fas fa-check"></i>');
            step1.find('.step-title').addClass('font-weight-bold text-success').removeClass('text-muted');
            line2.addClass('active');

            // Passo 3 ativo
            step2.find('.step-circle').addClass('active');
            step2.find('.step-title').addClass('font-weight-bold text-primary').removeClass('text-muted');
        } else if (step === 4) {
            $('#panel-success').show();
            
            // Todos completos
            step0.find('.step-circle').addClass('completed').html('<i class="fas fa-check"></i>');
            step1.find('.step-circle').addClass('completed').html('<i class="fas fa-check"></i>');
            step2.find('.step-circle').addClass('completed').html('<i class="fas fa-check"></i>');
            
            step0.find('.step-title').addClass('font-weight-bold text-success').removeClass('text-muted');
            step1.find('.step-title').addClass('font-weight-bold text-success').removeClass('text-muted');
            step2.find('.step-title').addClass('font-weight-bold text-success').removeClass('text-muted');
            
            line1.addClass('active');
            line2.addClass('active');
        }
    }

    function resetFlow() {
        selectedOrder = null;
        selectedProduct = null;
        parsedTreeData = null;
        uploadedFileName = '';
        $('#excel-file-input').val('');
        $('#upload-error-alert').hide();
        $('#order-search-input').val('');
        
        currentPage = 1;
        pageSize = 15;
        $('#order-page-size').val("15");

        // Restaura selecoes padrao simples (apenas pedidos ativos)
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

    // Atualiza o estado visual do botão mostrar/ocultar operações
    function updateToggleOpsButton() {
        const btn = $('#btn-toggle-ops-visibility');
        if (isAllOpsExpanded) {
            btn.html('<i class="fas fa-eye-slash mr-1"></i><span>Ocultar Operações</span>');
            btn.removeClass('btn-success').addClass('btn-outline-secondary');
        } else {
            btn.html('<i class="fas fa-eye mr-1"></i><span>Mostrar Operações</span>');
            btn.removeClass('btn-outline-secondary').addClass('btn-success');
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

    // --- PASSO 1: PESQUISAR E RENDERIZAR PEDIDOS (DA API NODE.JS) ---
    function renderOrders() {
        const tbody = $('#order-table-body');
        const query = $('#order-search-input').val();
        const situacao = $('#order-status-filter').val();
        
        // Exibe loading na tabela
        tbody.html(`
            <tr>
                <td colspan="8" class="text-center py-5 text-muted">
                    <div class="spinner-border spinner-border text-primary mb-3" role="status"></div>
                    <div>Carregando pedidos do sistema...</div>
                </td>
            </tr>
        `);

        // Parâmetros de pesquisa coerentes com general/sales (apenas pedidos)
        const params = {
            offset: (currentPage - 1) * pageSize,
            limit: pageSize,
            texto: query,
            tipo: '1', // Apenas pedidos de venda
            tela: 'ppcp' // escolha de pedidos do PPCP: a API aceita com a 424.02 mesmo sem 017.03/019.03
        };
        if (situacao) {
            params.situacao = situacao;
        } else {
            // Caso "Todas as situações" esteja selecionada, envia apenas os status válidos
            params.situacao = 'AI,AP,RE,FI,FP,BM,CA';
        }

        callApiGet('/pedido', params).then(response => {
            tbody.empty();
            
            const pedidos = response.data || [];
            totalRecords = typeof response.total !== 'undefined' ? parseInt(response.total) : pedidos.length;

            if (pedidos.length === 0) {
                tbody.html(`
                    <tr>
                        <td colspan="8" class="text-center py-5 text-muted">
                            <i class="fas fa-search mb-2" style="font-size: 1.5rem; opacity: 0.5;"></i>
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
                        <td class="text-dark font-weight-bold">${order.id_interna || '—'}</td>
                        <td>${clienteNome}</td>
                        <td>${order.marcas || '—'}</td>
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

            // Seleção de pedido real
            $('.btn-select-order').on('click', function() {
                const id = $(this).data('id');
                const order = pedidos.find(o => o.codigo === id);
                if (order) {
                    loadOrderDetails(order);
                }
            });

            renderPagination();

        }).catch(err => {
            console.error("Erro ao carregar pedidos da API Node.js:", err);
            
            // Limpa o corpo da tabela e zera o controle de registros
            tbody.empty();
            totalRecords = 0;

            // Renderiza mensagem indicando que nenhum pedido foi encontrado e o erro correspondente
            tbody.html(`
                <tr>
                    <td colspan="8" class="text-center py-5 text-danger">
                        <i class="fas fa-exclamation-triangle mb-2" style="font-size: 1.5rem; opacity: 0.8;"></i>
                        <div class="font-weight-bold">Nenhum pedido foi encontrado devido a uma falha na requisição.</div>
                        <div class="text-muted small mt-1">Erro: ${err.message || err}</div>
                    </td>
                </tr>
            `);

            renderPagination();
        });
    }

    // --- GERAR PAGINACAO DINAMICA DE PEDIDOS ---
    function renderPagination() {
        const totalPages = Math.ceil(totalRecords / pageSize) || 1;
        
        // Ajusta se a página atual extrapolar o limite
        if (currentPage > totalPages) {
            currentPage = totalPages;
        }

        const start = totalRecords === 0 ? 0 : (currentPage - 1) * pageSize + 1;
        const end = Math.min(currentPage * pageSize, totalRecords);
        $('#pagination-info').text(`Mostrando ${start}-${end} de ${totalRecords} pedidos`);

        const paginationList = $('#orders-pagination-list');
        paginationList.empty();

        // Botão Anterior
        const prevDisabled = currentPage === 1 ? 'disabled' : '';
        paginationList.append(`
            <li class="page-item ${prevDisabled}">
                <a class="page-link" href="#" data-page="${currentPage - 1}" aria-label="Anterior">
                    <span aria-hidden="true">&laquo;</span>
                </a>
            </li>
        `);

        // Determinar intervalo de páginas para exibir (máximo 5 páginas visíveis por vez)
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

        // Botão Próximo
        const nextDisabled = currentPage === totalPages || totalRecords === 0 ? 'disabled' : '';
        paginationList.append(`
            <li class="page-item ${nextDisabled}">
                <a class="page-link" href="#" data-page="${currentPage + 1}" aria-label="Próximo">
                    <span aria-hidden="true">&raquo;</span>
                </a>
            </li>
        `);

        // Ações de clique nas páginas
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

    // --- CARREGAR PRODUTOS DE UM PEDIDO REAL ---
    function loadOrderDetails(order) {
        selectedOrder = order;
        
        $('#selected-order-badge-id').html(`<i class="fas fa-hashtag text-muted mr-1"></i> ${order.codigo}`);
        $('#selected-order-client-name').text(order.cliente ? order.cliente.nome : "—");
        
        const statusInfo = getStatusExtenso(order.situacao, order.tipo);
        $('#selected-order-status').text(statusInfo.nome).removeClass().addClass(`badge ml-auto px-3 py-2 text-white ${statusInfo.class}`);

        const tbody = $('#product-table-body');
        tbody.html(`
            <tr>
                <td colspan="5" class="text-center py-5 text-muted">
                    <div class="spinner-border spinner-border-sm text-primary mr-2" role="status"></div>
                    Buscando itens do pedido...
                </td>
            </tr>
        `);

        updateStep(1);

        // Faz chamada GET /pedido/:id na API para carregar a lista detalhada com produtos
        callApiGet(`/pedido/${order.codigo}`).then(response => {
            tbody.empty();
            
            selectedOrder.produtos = response.produtos || [];
            
            if (selectedOrder.produtos.length === 0) {
                tbody.html(`
                    <tr>
                        <td colspan="5" class="text-center py-5 text-muted">
                            Este pedido não possui produtos cadastrados para importar.
                        </td>
                    </tr>
                `);
                return;
            }

            selectedOrder.produtos.forEach(item => {
                const prodCode = item.produto ? item.produto.codigo : (item.produto_id || '—');
                const prodDesc = item.produto ? item.produto.descricao : 'Item sem descrição';
                const qtyVal = item.quantidade || 0;
                const unitVal = item.unidade || 'un';

                const trHtml = `
                    <tr>
                        <td class="font-weight-bold text-dark">${prodCode}</td>
                        <td>${prodDesc}</td>
                        <td class="text-right font-weight-bold text-secondary">${qtyVal}</td>
                        <td class="text-center"><span class="badge badge-light border">${unitVal}</span></td>
                        <td class="text-center">
                            <button type="button" class="btn btn-xs btn-primary btn-select-product text-white" data-code="${prodCode}">
                                <i class="fas fa-file-import mr-1"></i> Importar Estrutura
                            </button>
                        </td>
                    </tr>
                `;
                tbody.append(trHtml);
            });

            // Clique do botão de importar estrutura para o produto base
            $('.btn-select-product').on('click', function() {
                const code = $(this).data('code');
                const product = selectedOrder.produtos.find(p => (p.produto ? p.produto.codigo : p.produto_id) === code);
                if (product) {
                    selectedProduct = product;
                    
                    const prodName = product.produto ? product.produto.descricao : 'Item';
                    const prodCode = product.produto ? product.produto.codigo : code;

                    // Exibe o contexto do upload
                    $('#upload-context-order').html(`<i class="fas fa-clipboard-list text-muted mr-1"></i> Pedido <strong>${selectedOrder.codigo}</strong>`);
                    $('#upload-context-product').html(`<i class="fas fa-cube text-muted mr-1"></i> <strong>${prodCode}</strong> · ${prodName}`);

                    updateStep(2);
                }
            });

        }).catch(err => {
            console.error("Erro ao carregar detalhes do pedido:", err);
            tbody.html(`
                <tr>
                    <td colspan="5" class="text-center py-5 text-danger">
                        <i class="fas fa-exclamation-triangle mr-2"></i> Erro ao carregar itens do pedido.
                    </td>
                </tr>
            `);
        });
    }


    // --- PASSO 2: UPLOAD E PROCESSAMENTO DO ARQUIVO ---
    function handleFile(file) {
        if (!file) return;

        const ext = file.name.split('.').pop().toLowerCase();
        if (!['xlsx', 'xls', 'ods', 'csv'].includes(ext)) {
            showUploadError('Formato inválido. Use arquivos nos formatos .xlsx, .xls, .ods ou .csv.');
            return;
        }

        $('#upload-error-alert').hide();
        $('#dropzone-text-default').hide();
        $('#dropzone-text-loading').show();
        
        uploadedFileName = file.name;

        // Leitura assíncrona do Excel via FileReader e SheetJS
        parseExcelFile(file).then(result => {
            parsedTreeData = result;
            
            const prodName = selectedProduct.produto ? selectedProduct.produto.descricao : (selectedProduct.nome || 'Item');
            const prodCode = selectedProduct.produto ? selectedProduct.produto.codigo : (selectedProduct.codigo || '—');

            // Prepara cabeçalho do Preview com pedido, cliente e produto base unificados
            const clienteNome = selectedOrder.cliente?.nome || selectedOrder.cliente || '—';
            $('#preview-order-product-info').html(`<i class="fas fa-clipboard-check text-success mr-2"></i>${selectedOrder.codigo} - ${clienteNome} &gt; ${prodCode} - ${prodName}`);

            // Inicializa toggles de exibição como abertos por padrão
            isAllExpanded = true;
            isAllOpsExpanded = true;
            updateToggleExpandButton();
            updateToggleOpsButton();

            renderTreeTable();
            updateStep(3);
        }).catch(err => {
            if (err.message && err.message.startsWith('INVALID_UNIT_UN_MM')) {
                const parts = err.message.split('|');
                const prodInfo = parts.length > 1 ? `<br><b>(${parts[1]})</b><br>` : ' ';
                
                Swal.fire({
                    title: 'Atenção',
                    html: `O cadastro de unidade de medida do produto${prodInfo}é inválido e precisa ser ajustado.`,
                    icon: 'warning',
                    confirmButtonText: 'OK'
                }).then(() => {
                    resetFlow();
                });
            } else {
                showUploadError(err.message);
            }
        }).finally(() => {
            $('#dropzone-text-default').show();
            $('#dropzone-text-loading').hide();
        });
    }

    function showUploadError(message) {
        $('#upload-error-text').text(message);
        $('#upload-error-alert').show();
        $('#excel-file-input').val('');
    }

    // --- PARSE DE PLANILHA COM SHEETJS ---
    function parseExcelFile(file) {
        return new Promise((resolve, reject) => {
            const reader = new FileReader();

            reader.onload = async function(e) {
                try {
                    const data = new Uint8Array(e.target.result);
                    const workbook = XLSX.read(data, { type: 'array' });

                    // --- ABA 1: PRODUTOS ---
                    const sheet1 = workbook.Sheets[workbook.SheetNames[0]];
                    const rows = XLSX.utils.sheet_to_json(sheet1, { header: 1, defval: '' });

                    const products = [];
                    let headerRow = null;
                    let headerRowIndex = -1;

                    // Mapeamento dinâmico dos índices de colunas
                    let idxPos = -1;
                    let idxQtd = -1;
                    let idxBlanque = -1;
                    let idxMaterial = -1;
                    let idxDescricao = -1;
                    let idxCodigo = -1;
                    let idxPeso = -1;
                    let idxCor = -1;
                    let idxFaces = -1;
                    let idxAsM2 = -1;
                    let idxMarca = -1;
                    let idxEtapas = []; // [{ name, idx }]

                    // Varre as primeiras 15 linhas para encontrar o cabeçalho real
                    for (let i = 0; i < Math.min(rows.length, 15); i++) {
                        const row = rows[i];
                        if (!row) continue;

                        let hasKeywords = false;
                        row.forEach(cell => {
                            const cellStr = String(cell || '').trim().toUpperCase();
                            if (cellStr === 'POS.' || cellStr === 'MATERIAL' || cellStr === 'DESCRIÇÃO' || cellStr === 'DESCRICAO') {
                                hasKeywords = true;
                            }
                        });

                        if (hasKeywords) {
                            headerRow = row;
                            headerRowIndex = i;
                            row.forEach((cell, idx) => {
                                const cellStr = String(cell || '').trim().toUpperCase();
                                if (cellStr === 'POS.') idxPos = idx;
                                else if (cellStr === 'QTD.' || cellStr === 'QUANTIDADE') idxQtd = idx;
                                else if (cellStr === 'BLANQUE') idxBlanque = idx;
                                else if (cellStr === 'MATERIAL') idxMaterial = idx;
                                else if (cellStr === 'DESCRICAO' || cellStr === 'DESCRIÇÃO') idxDescricao = idx;
                                else if (cellStr === 'CODIGO' || cellStr === 'CÓDIGO') idxCodigo = idx;
                                else if (cellStr.startsWith('PESO')) idxPeso = idx;
                                else if (cellStr === 'COR') idxCor = idx;
                                else if (cellStr === 'FACES') idxFaces = idx;
                                else if (cellStr === 'AS(M²)' || cellStr === 'AS(M2)' || cellStr === 'AS (M²)' || cellStr === 'AS (M2)') idxAsM2 = idx;
                                else if (cellStr === 'MARCA') idxMarca = idx;
                                else if (cellStr.startsWith('ETAPA') || cellStr.includes('ETAPA')) {
                                    idxEtapas.push({ name: String(cell || '').trim(), idx });
                                }
                            });
                            break;
                        }
                    }

                    const startIndex = headerRowIndex !== -1 ? headerRowIndex + 1 : 0;

                    for (let i = startIndex; i < rows.length; i++) {
                        const row = rows[i];
                        if (!row || row.every(cell => cell === '')) continue;

                        const currentIdxPos = idxPos !== -1 ? idxPos : 0;
                        const codeVal = String(row[currentIdxPos] ?? '').trim();

                        if (!codeVal || !isValidCode(codeVal)) continue;

                        // Se não mapeou, assume fallbacks padrão baseados no layout novo
                        const currentIdxQtd = idxQtd !== -1 ? idxQtd : 1;
                        const currentIdxBlanque = idxBlanque !== -1 ? idxBlanque : 2;
                        const currentIdxMaterial = idxMaterial !== -1 ? idxMaterial : 6;
                        const currentIdxDescricao = idxDescricao !== -1 ? idxDescricao : 7;
                        const currentIdxCodigo = idxCodigo !== -1 ? idxCodigo : 8;
                        const currentIdxPeso = idxPeso !== -1 ? idxPeso : 21;

                        let qtyVal = String(row[currentIdxQtd] ?? '').trim();
                        const blanqueVal = String(row[currentIdxBlanque] ?? '').trim();
                        const materialVal = String(row[currentIdxMaterial] ?? '').trim();
                        const descVal = String(row[currentIdxDescricao] ?? '').trim();
                        const codVal = String(row[currentIdxCodigo] ?? '').trim();
                        const pesoVal = String(row[currentIdxPeso] ?? '').trim();
                        
                        const corVal = idxCor !== -1 ? String(row[idxCor] ?? '').trim() : '';
                        const facesVal = idxFaces !== -1 ? String(row[idxFaces] ?? '').trim() : '';
                        const asM2Val = idxAsM2 !== -1 ? String(row[idxAsM2] ?? '').trim() : '';
                        const marcaVal = idxMarca !== -1 ? String(row[idxMarca] ?? '').trim() : '';

                        // Determina a unidade:
                        // 1. MATERIAL preenchido e BLANQUE maior que 0 -> M2
                        // 2. MATERIAL preenchido e BLANQUE vazio/zero -> MM
                        // 3. MATERIAL vazio -> UN
                        let unitVal = 'UN';
                        if (materialVal !== '') {
                            const numericBlanque = parseFloat(blanqueVal);
                            if (!isNaN(numericBlanque) && numericBlanque > 0) {
                                unitVal = 'M2';
                                qtyVal = parseFloat((numericBlanque / 1000000).toFixed(6)).toString();
                            } else {
                                unitVal = 'MM';
                            }
                        } else {
                            unitVal = 'UN';
                        }

                        // Extrai etapas de produção informadas nas colunas correspondentes
                        const etapas = [];
                        if (idxEtapas.length > 0) {
                            idxEtapas.forEach(itemEtapa => {
                                const valEtapa = String(row[itemEtapa.idx] ?? '').trim();
                                if (valEtapa !== '') {
                                    // Extrai o número da etapa (ex: "ETAPA 1" -> "1")
                                    const matchNum = itemEtapa.name.toUpperCase().match(/ETAPA\s*(\d+)/);
                                    const seqNum = matchNum ? matchNum[1] : String(etapas.length + 1);
                                    
                                    // Extrai código da célula e a descrição correspondente
                                    let nameLimpo = valEtapa;
                                    let codCelula = 1;
                                    const match = valEtapa.match(/^([0-9]+)\s*-\s*(.*)$/);
                                    if (match) {
                                        codCelula = parseInt(match[1].trim(), 10) || 1;
                                        nameLimpo = match[2].trim();
                                    }
                                    
                                    etapas.push({
                                        seq: seqNum,
                                        name: nameLimpo,
                                        cod_celula_ter: codCelula
                                    });
                                }
                            });
                        } else {
                            // Fallback caso não mapeado dinamicamente
                            for (let colIdx = 9; colIdx <= 20; colIdx++) {
                                const valEtapa = String(row[colIdx] ?? '').trim();
                                if (valEtapa !== '') {
                                    // Extrai código da célula e a descrição correspondente
                                    let nameLimpo = valEtapa;
                                    let codCelula = 1;
                                    const match = valEtapa.match(/^([0-9]+)\s*-\s*(.*)$/);
                                    if (match) {
                                        codCelula = parseInt(match[1].trim(), 10) || 1;
                                        nameLimpo = match[2].trim();
                                    }
                                    
                                    etapas.push({
                                        seq: String(colIdx - 8),
                                        name: nameLimpo,
                                        cod_celula_ter: codCelula
                                    });
                                }
                            }
                        }

                        // Extrai o código do Sax e descrição a partir da coluna material usando regex
                        let codigoSax = '';
                        let descFallback = '';
                        if (materialVal !== '') {
                            const matchMat = materialVal.match(/^([0-9a-zA-Z]+)\s*-\s*(.*)$/);
                            if (matchMat) {
                                codigoSax = matchMat[1].trim();
                                descFallback = matchMat[2].trim();
                            } else {
                                codigoSax = '';
                                descFallback = materialVal;
                            }
                        }

                        products.push({
                            code: codeVal,
                            level: getLevel(codeVal),
                            name: descVal !== '' ? descVal : (descFallback !== '' ? descFallback : 'Componente'),
                            unit: unitVal,
                            qty: qtyVal,
                            description: materialVal,
                            codigo_sax: codigoSax,
                            peso: pesoVal,
                            codigo: codVal,
                            material: materialVal,
                            blanque: blanqueVal,
                            etapas_adicionais: etapas,
                            cor: corVal,
                            faces: facesVal,
                            as_m2: asM2Val,
                            marca: marcaVal
                        });
                    }

                    if (products.length === 0) {
                        reject(new Error('Nenhum componente foi encontrado. Verifique se o formato e estrutura da planilha estão corretos.'));
                        return;
                    }

                    // --- VALIDAÇÃO/CONVERSÃO DE UNIDADE DOS COMPONENTES ---
                    try {
                        const mmProducts = products.filter(p => p.unit === 'MM' && p.codigo_sax);
                        const m2Products = products.filter(p => p.unit === 'M2' && p.codigo_sax);
                        
                        const corItems = [];
                        for (let p of products) {
                            if (p.cor && p.cor.trim() !== '') {
                                const corOriginal = p.cor.trim();
                                let codCor = '';
                                const matchCor = corOriginal.match(/^([0-9a-zA-Z]+)\s*-\s*(.*)$/);
                                if (matchCor) {
                                    codCor = matchCor[1].trim();
                                } else {
                                    const partes = corOriginal.split('-');
                                    if (partes.length > 1) {
                                        codCor = partes[0].trim();
                                    } else if (/^\d+$/.test(corOriginal)) {
                                        codCor = corOriginal;
                                    }
                                }
                                if (codCor && /^\d+$/.test(codCor)) {
                                    codCor = parseInt(codCor, 10).toString();
                                }
                                if (codCor) corItems.push({ codCor, p });
                            }
                        }

                        const uniqueCodes = [...new Set([
                            ...mmProducts.map(p => p.codigo_sax),
                            ...m2Products.map(p => p.codigo_sax),
                            ...corItems.map(c => c.codCor)
                        ])];
                        
                        if (uniqueCodes.length > 0) {
                            const componentDetails = {};
                            await Promise.all(uniqueCodes.map(async (codigo) => {
                                try {
                                    const resp = await callApiGet(`/produto/${codigo}`);
                                    if (resp && !resp.error) componentDetails[codigo] = resp;
                                } catch(e) {
                                    console.error("Falha ao buscar detalhes do produto", codigo, e);
                                }
                            }));
                            
                            // Validação MM
                            for (let p of mmProducts) {
                                if (componentDetails[p.codigo_sax]) {
                                    const detalhes = componentDetails[p.codigo_sax];
                                    const padrao = (detalhes.unidades || []).find(u => u.padr_sai === 'S');
                                    let isUnitValid = false;
                                    if (padrao) {
                                        const desc = String(padrao.descricao || '').toUpperCase();
                                        if (desc === 'M' || desc === 'METROS' || desc === 'MT' || desc === 'METRO') {
                                            let parsedQty = parseFloat(String(p.qty).replace(',', '.')) || 0;
                                            p.qty = (parsedQty / 1000).toString();
                                            p.unit = 'M';
                                            isUnitValid = true;
                                        } else if (desc === 'MM' || desc === 'MILIMETROS' || desc === 'MILÍMETROS') {
                                            isUnitValid = true;
                                        }
                                    }
                                    if (!isUnitValid) {
                                        reject(new Error('INVALID_UNIT_UN_MM|' + p.codigo_sax + ' - ' + p.name));
                                        return;
                                    }
                                }
                            }

                            // Validação M2
                            for (let p of m2Products) {
                                if (componentDetails[p.codigo_sax]) {
                                    const detalhes = componentDetails[p.codigo_sax];
                                    const padrao = (detalhes.unidades || []).find(u => u.padr_sai === 'S');
                                    let isUnitValid = false;
                                    if (padrao) {
                                        const desc = String(padrao.descricao || '').toUpperCase();
                                        if (desc === 'M2' || desc === 'M²' || desc === 'METRO QUADRADO' || desc === 'METROS QUADRADOS') {
                                            isUnitValid = true;
                                        }
                                    }
                                    if (!isUnitValid) {
                                        reject(new Error('INVALID_UNIT_UN_MM|' + p.codigo_sax + ' - ' + p.name));
                                        return;
                                    }
                                }
                            }

                            // Validação Tintas (Cores)
                            for (let c of corItems) {
                                if (componentDetails[c.codCor]) {
                                    const detalhes = componentDetails[c.codCor];
                                    const padrao = (detalhes.unidades || []).find(u => u.padr_sai === 'S');
                                    let isUnitValid = false;
                                    if (padrao) {
                                        const desc = String(padrao.descricao || '').toUpperCase();
                                        if (desc === 'M2' || desc === 'M²' || desc === 'METRO QUADRADO' || desc === 'METROS QUADRADOS') {
                                            isUnitValid = true;
                                        }
                                    }
                                    if (!isUnitValid) {
                                        reject(new Error('INVALID_UNIT_UN_MM|' + c.codCor + ' - Cor/Tinta vinculada ao componente ' + c.p.codigo_sax));
                                        return;
                                    }
                                }
                            }
                        }
                    } catch (e) {
                        reject(e);
                        return;
                    }

                    // --- ABA 2: OPERACOES (ROTEIRO OPCIONAL) ---
                    const opsMap = {};
                    if (workbook.SheetNames.length > 1) {
                        const sheet2 = workbook.Sheets[workbook.SheetNames[1]];
                        const opRows = XLSX.utils.sheet_to_json(sheet2, { header: 1, defval: '' });

                        for (let i = 0; i < opRows.length; i++) {
                            const row = opRows[i];
                            if (!row || row.every(c => c === '')) continue;

                            const code = String(row[0] ?? '').trim();
                            if (!code || !isValidCode(code)) continue;

                            if (!opsMap[code]) opsMap[code] = [];
                            opsMap[code].push({
                                seq: String(row[1] ?? '').trim(),
                                name: String(row[2] ?? '').trim(),
                                time: String(row[3] ?? '').trim(),
                                resource: String(row[4] ?? '').trim(),
                            });
                        }
                    }

                    const headers = {
                        code: 'POS.',
                        name: 'Descrição',
                        unit: 'Unidade',
                        qty: 'Quantidade',
                        description: 'Material'
                    };

                    resolve({
                        products: buildTree(products, opsMap),
                        headers,
                        totalRows: products.length,
                    });
                } catch (err) {
                    reject(new Error('Erro ao processar o arquivo: ' + err.message));
                }
            };

            reader.onerror = () => reject(new Error('Falha na leitura física do arquivo.'));
            reader.readAsArrayBuffer(file);
        });
    }

    // Valida código hierárquico (ex: 1, 1.1, 1.1.2)
    function isValidCode(value) {
        return /^\d+(\.\d+)*$/.test(value);
    }

    // Retorna o nível de profundidade hierárquica baseada nos separadores de ponto
    function getLevel(code) {
        return code.split('.').length - 1;
    }

    // Estrutura a lista plana como uma árvore e insere a cor dinamicamente como subproduto
    function buildTree(flatList, opsMap = {}) {
        const roots = [];
        const map = {};

        for (const item of flatList) {
            let itemOps = [];
            // Prioriza etapas adicionais (aba 1) se houverem, senão tenta do roteiro de operações (aba 2)
            if (item.etapas_adicionais && item.etapas_adicionais.length > 0) {
                itemOps = item.etapas_adicionais.map(etapa => ({
                    seq: etapa.seq,
                    name: etapa.name,
                    time: '',
                    resource: '',
                    cod_celula_ter: etapa.cod_celula_ter
                }));
            } else {
                itemOps = opsMap[item.code] ?? [];
            }
            const node = {
                ...item,
                operations: itemOps,
                children: [],
                expanded: true,
                opsExpanded: true,
            };
            map[item.code] = node;

            const parts = item.code.split('.');
            if (parts.length === 1) {
                roots.push(node);
            } else {
                const parentCode = parts.slice(0, -1).join('.');
                const parent = map[parentCode];
                if (parent) parent.children.push(node);
                else roots.push(node); // Fallback caso o nível pai não exista na lista
            }
        }

        // Insere as cores dinamicamente como subprodutos (filhos)
        function adicionarCores(nodes) {
            for (const node of nodes) {
                if (node.children && node.children.length > 0) {
                    adicionarCores(node.children);
                }

                if (node.cor && node.cor.trim() !== '') {
                    const corOriginal = node.cor.trim();
                    let descCor = corOriginal;
                    let codCor = '';
                    const matchCor = corOriginal.match(/^([0-9a-zA-Z]+)\s*-\s*(.*)$/);
                    if (matchCor) {
                        codCor = matchCor[1].trim();
                        descCor = matchCor[2].trim();
                    } else {
                        const partes = corOriginal.split('-');
                        if (partes.length > 1) {
                            codCor = partes[0].trim();
                            descCor = partes.slice(1).join('-').trim();
                        } else if (/^\d+$/.test(corOriginal)) {
                            codCor = corOriginal;
                            descCor = 'Cor ' + parseInt(corOriginal, 10).toString();
                        }
                    }

                    // Converte para numérico se for apenas número (remove zeros à esquerda)
                    if (codCor && /^\d+$/.test(codCor)) {
                        codCor = parseInt(codCor, 10).toString();
                    }

                    const facesNum = parseFloat(node.faces) || 0;
                    const asM2Num = parseFloat(node.as_m2) || 0;
                    let qtdCor = facesNum * asM2Num;

                    if (qtdCor <= 0) {
                        qtdCor = 1; // Se não houver faces/m2, insere com quantidade 1
                    }

                    if (qtdCor > 0) {
                        const proximoIndex = node.children.length + 1;
                        const corCode = `${node.code}.${proximoIndex}`;
                        
                        const corNode = {
                            code: corCode,
                            level: node.level + 1,
                            name: descCor,
                            unit: 'M2',
                            qty: String(qtdCor),
                            description: `Cor vinculada ao produto: ${node.name}`,
                            codigo_sax: codCor,
                            peso: '0',
                            codigo: codCor,
                            material: corOriginal,
                            blanque: '',
                            etapas_adicionais: [],
                            is_cor: true,
                            codigo_cor_original: codCor,
                            descricao_cor_original: descCor,
                            children: [],
                            operations: [],
                            expanded: true,
                            opsExpanded: true,
                            marca: node.marca
                        };
                        
                        node.children.push(corNode);
                    }
                }
            }
        }

        adicionarCores(roots);

        return roots;
    }

    // Achata a árvore de forma linear para renderização nas linhas da tabela
    function flattenTree(nodes, result = []) {
        for (const node of nodes) {
            result.push(node);
            
            // Adiciona as etapas de operações se visíveis
            if (node.opsExpanded && node.operations.length > 0) {
                for (const op of node.operations) {
                    result.push({
                        _rowType: 'operation',
                        _productCode: node.code,
                        _productLevel: node.level,
                        ...op,
                    });
                }
            }
            
            // Adiciona recursivamente as ramificações filhas se expandidas
            if (node.expanded && node.children.length > 0) {
                flattenTree(node.children, result);
            }
        }
        return result;
    }

    // --- CONTAGEM E METRICAS ---
    function countAll(nodes) {
        let n = 0;
        for (const node of nodes) {
            n++;
            n += countAll(node.children);
        }
        return n;
    }

    function countOperations(nodes) {
        let n = 0;
        function walk(list) {
            for (const node of list) {
                n += node.operations?.length ?? 0;
                walk(node.children);
            }
        }
        walk(nodes);
        return n;
    }

    function maxLevel(nodes) {
        let max = 0;
        function walk(list) {
            for (const n of list) {
                if (n.level > max) max = n.level;
                walk(n.children);
            }
        }
        walk(nodes);
        return max;
    }

    function getByLevelCounts(nodes) {
        const counts = {};
        function walk(list) {
            for (const n of list) {
                counts[n.level] = (counts[n.level] || 0) + 1;
                walk(n.children);
            }
        }
        walk(nodes);
        return counts;
    }

    // --- RECURSAO PARA ALTERACAO DE ESTADOS DE EXPANDIDO/RECOLHIDO ---
    function findAndToggleNode(nodes, code, property) {
        for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].code === code) {
                nodes[i][property] = !nodes[i][property];
                return true;
            }
            if (nodes[i].children.length > 0) {
                if (findAndToggleNode(nodes[i].children, code, property)) return true;
            }
        }
        return false;
    }

    function setAllExpanded(nodes, expanded) {
        for (let i = 0; i < nodes.length; i++) {
            nodes[i].expanded = expanded;
            if (nodes[i].children.length > 0) {
                setAllExpanded(nodes[i].children, expanded);
            }
        }
    }

    // Modifica a exibição do roteiro de operações
    function setAllOpsExpanded(nodes, expanded) {
        for (let i = 0; i < nodes.length; i++) {
            nodes[i].opsExpanded = expanded;
            if (nodes[i].children.length > 0) {
                setAllOpsExpanded(nodes[i].children, expanded);
            }
        }
    }

    // --- PASSO 3: RENDERIZAR A TREETABLE COM OS DETALHES ---
    function renderTreeTable() {
        if (!parsedTreeData) return;

        const headers = parsedTreeData.headers;
        const tree = parsedTreeData.products;

        // 1. Atualizar cabeçalhos da tabela
        $('#th-code').text(headers.code || 'Código Hierárquico');
        $('#th-name').text(headers.name || 'Descrição do Componente');
        $('#th-unit').text(headers.unit || 'Unidade');
        $('#th-qty').text(headers.qty || 'Quantidade');
        $('#th-desc').text(headers.description || 'Observação / Nota');

        // Exibe ou oculta colunas opcionais baseando-se no arquivo fornecido
        if (!headers.unit) $('#th-unit').hide(); else $('#th-unit').show();
        if (!headers.description) $('#th-desc').hide(); else $('#th-desc').show();

        // 2. Atualizar contadores
        const totalProducts = countAll(tree);
        const totalOps = countOperations(tree);
        const maxLvl = maxLevel(tree);
        const rootCount = tree.length;

        $('#stat-total-products').text(totalProducts);
        $('#stat-total-operations').text(totalOps);
        $('#stat-root-products').text(rootCount);
        $('#stat-max-level').text(maxLvl + 1);

        // 3. Atualizar legenda de níveis
        const countsByLevel = getByLevelCounts(tree);
        const legendContainer = $('#legend-badge-container');
        legendContainer.empty();

        Object.entries(countsByLevel).forEach(([level, count]) => {
            const lvlNum = Number(level);
            const badgeClass = lvlNum <= 5 ? `badge-code-${lvlNum}` : 'badge-code-other';
            const badgeHtml = `
                <div class="d-flex align-items-center">
                    <span class="badge ${badgeClass} mr-2" style="font-size: 0.6875rem;">N${lvlNum + 1}</span>
                    <span class="small text-dark">Nível ${lvlNum + 1} · <strong>${count}</strong> ${count === 1 ? 'item' : 'itens'}</span>
                </div>
            `;
            legendContainer.append(badgeHtml);
        });

        if (totalOps > 0) {
            const opLegendHtml = `
                <div class="d-flex align-items-center mr-3">
                    <span class="badge mr-2" style="background: #f5f3ff; color: #6d28d9; border: 1px solid #ddd6fe; font-size: 0.6875rem;">
                        <i class="fas fa-cog"></i> OP
                    </span>
                    <span class="small text-muted">Etapa do roteiro de produção</span>
                </div>
            `;
            legendContainer.append(opLegendHtml);
        }

        // 4. Achatar e renderizar
        const visibleRows = flattenTree(tree);
        const tbody = $('#tree-table-body');
        tbody.empty();

        const colsSpan = 2 + (headers.unit ? 1 : 0) + 1 + (headers.description ? 1 : 0);

        const productRowsCount = visibleRows.filter(r => r._rowType !== 'operation').length;
        const opRowsCount = visibleRows.filter(r => r._rowType === 'operation').length;
        let summaryText = `${productRowsCount} componente${productRowsCount !== 1 ? 's' : ''} visível${productRowsCount !== 1 ? 's' : ''}`;
        if (opRowsCount > 0) {
            summaryText += ` · ${opRowsCount} etapa${opRowsCount !== 1 ? 's' : ''} de roteiro`;
        }
        $('#toolbar-summary-text').text(summaryText);

        if (visibleRows.length === 0) {
            tbody.html(`<tr><td colspan="${colsSpan}" class="text-center py-5 text-muted">A estrutura está vazia.</td></tr>`);
            return;
        }

        visibleRows.forEach((row, idx) => {
            if (row._rowType === 'operation') {
                // Desenha linha de etapa de operação (roteiro de produção)
                const indent = (row._productLevel + 1) * 20;
                const timeHtml = row.time ? `<div class="op-meta"><i class="far fa-clock"></i> ${row.time}h</div>` : '';
                const resourceHtml = row.resource ? `<div class="op-meta"><i class="fas fa-tools"></i> ${row.resource}</div>` : '';
                
                const trHtml = `
                    <tr class="op-row">
                        <td colspan="${colsSpan}">
                            <div class="op-row-content" style="padding-left: ${indent + 12}px;">
                                <div class="op-seq-badge"><i class="fas fa-cog"></i> OP ${row.seq}</div>
                                <span class="op-name text-dark">${row.name || '<em class="text-muted">Sem descrição</em>'}</span>
                                ${timeHtml}
                                ${resourceHtml}
                            </div>
                        </td>
                    </tr>
                `;
                tbody.append(trHtml);
            } else {
                // Desenha linha do componente/produto da árvore
                const hasChildren = row.children && row.children.length > 0;
                const hasOps = row.operations && row.operations.length > 0;
                const indent = row.level * 20;
                const isRoot = row.level === 0;

                // Desenha guias pontilhadas estruturais baseadas no nível
                let guidesHtml = '';
                for (let l = 0; l < row.level; l++) {
                    guidesHtml += `<span class="tree-guide-line"></span>`;
                }

                // Botão de recolher/expandir
                let toggleBtnHtml = '';
                if (hasChildren) {
                    const iconClass = row.expanded ? 'fa-chevron-up' : 'fa-chevron-down';
                    toggleBtnHtml = `
                        <button type="button" class="toggle-tree-btn btn-toggle-node" data-code="${row.code}" title="${row.expanded ? 'Recolher' : 'Expandir'}">
                            <i class="fas ${iconClass}" style="font-size: 0.625rem;"></i>
                        </button>
                    `;
                } else {
                    toggleBtnHtml = `
                        <div class="d-inline-flex align-items-center justify-content-center" style="width: 22px; height: 22px; margin-right: 8px;">
                            <div style="width: 6px; height: 6px; border-radius: 50%; background: #ccc; opacity: 0.6;"></div>
                        </div>
                    `;
                }

                // Badge indicadora de operações
                let opsBadgeHtml = '';
                if (hasOps) {
                    const activeClass = row.opsExpanded ? 'active' : '';
                    opsBadgeHtml = `
                        <button type="button" class="ops-toggle-badge-btn btn-toggle-ops ml-2 ${activeClass}" data-code="${row.code}" title="Mostrar/Ocultar Roteiro">
                            <i class="fas fa-cog"></i> ${row.operations.length}
                        </button>
                    `;
                }

                // Colunas de unidade e quantidade
                const unitHtml = headers.unit ? `<td class="text-center"><span class="badge badge-light border px-2 py-1">${row.unit || ''}</span></td>` : '';
                const qtyVal = !isRoot && row.qty ? `<span class="badge badge-pill badge-primary px-3 py-1 text-white">${row.qty} ${row.unit || ''}</span>` : (isRoot ? '<span class="text-muted">—</span>' : '');
                const qtyHtml = `
                    <td class="text-right font-weight-bold">
                        ${qtyVal}
                    </td>
                `;

                const descHtml = headers.description ? `<td class="text-muted small">${row.description || ''}</td>` : '';

                const fontSize = isRoot ? '14.5px' : (row.level === 1 ? '13.5px' : '13px');
                const fontWeight = isRoot ? 'bold' : (row.level === 1 ? '600' : 'normal');

                const trHtml = `
                    <tr class="product-row">
                        <td>
                            <div class="d-flex align-items-center">
                                <div style="display: inline-flex; align-items: center; flex-shrink: 0;">
                                    ${guidesHtml}
                                </div>
                                ${toggleBtnHtml}
                                <span class="badge badge-code badge-code-${Math.min(row.level, 5)} ml-1">${row.code}</span>
                                ${opsBadgeHtml}
                            </div>
                        </td>
                        <td>
                            <div class="d-flex align-items-center flex-wrap" style="gap: 6px;">
                                <span class="product-name text-level-${Math.min(row.level, 5)}" style="font-size: ${fontSize}; font-weight: ${fontWeight};">
                                    ${row.name || '<em class="text-muted">Sem descrição</em>'}
                                </span>
                                ${row.codigo_sax ? `<span class="badge badge-light border text-muted ml-2" style="font-size: 0.6875rem;" title="Código no Sax"><i class="fas fa-fingerprint mr-1"></i>Maestria ERP: ${row.codigo_sax}</span>` : ''}
                                ${row.peso ? `<span class="badge badge-light border text-muted ml-2" style="font-size: 0.6875rem;" title="Peso"><i class="fas fa-weight-hanging mr-1"></i>${row.peso} kg</span>` : ''}
                                ${row.marca ? `<span class="badge badge-light border text-muted ml-2" style="font-size: 0.6875rem;" title="Marca"><i class="fas fa-tag mr-1"></i>${row.marca}</span>` : ''}
                                ${row.modelo ? `<span class="badge badge-light border text-muted ml-2" style="font-size: 0.6875rem;" title="Modelo"><i class="fas fa-info-circle mr-1"></i>Mod: ${row.modelo}</span>` : ''}
                            </div>
                        </td>
                        ${unitHtml}
                        ${qtyHtml}
                        ${descHtml}
                    </tr>
                `;
                tbody.append(trHtml);
            }
        });

        // Eventos dos botões da TreeTable
        $('.btn-toggle-node').off('click').on('click', function() {
            const code = $(this).data('code');
            findAndToggleNode(tree, String(code), 'expanded');
            renderTreeTable();
        });

        $('.btn-toggle-ops').off('click').on('click', function() {
            const code = $(this).data('code');
            findAndToggleNode(tree, String(code), 'opsExpanded');
            renderTreeTable();
        });
    }

    // --- DOWNLOAD DA PLANILHA DE EXEMPLO ---
    function downloadSampleFile() {
        const a = document.createElement('a');
        a.href = '/planilhas/modelo_estrutura.xlsx';
        a.download = 'modelo_estrutura.xlsx';
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
    }



    // Inicialização
    init();
});
