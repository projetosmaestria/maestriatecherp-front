import { api_get } from "../helpers/api/get.js";
import { api_post } from "../helpers/api/post.js";
import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";

// Controle da tela de Geração de Ordens de Produção (OP) no módulo PPCP.
$(document).ready(function() {
    // --- ESTADO GLOBAL DA APLICACAO ---
    let currentStep = 0; // 0: Selecionar Pedido, 1: Gerar OP, 2: Sucesso
    let selectedOrder = null;
    let parsedTreeProducts = []; // Contém os produtos do pedido estruturados em árvore
    let isAllExpanded = false;
    let isAllOpsExpanded = true;
    let celulasTrab = []; // Lista de células de trabalho carregada da API
    let maquinasList = []; // Lista de maquinas carregada da API
    let recursosList = []; // Lista de recursos carregada da API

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

        // 403 (caminho da permissão), 409 e 422 mostram o aviso da API antes de seguir com o erro; a recusa do serviço
        // da ordem de produção traz a lista dos problemas de cada produto (erros)
        const r = await api_requisicao("POST", endpoint, body);
        if (!r.ok) {
            const lista = r.dados && Array.isArray(r.dados.erros) ? r.dados.erros : [];
            if ([409, 422].includes(r.status) && lista.length) {
                await Swal.fire({ icon: 'warning', title: 'Nenhuma OP foi gerada', html: `<ul class="text-left small mb-0">${lista.map((t) => `<li>${escaparHtml(t)}</li>`).join('')}</ul>` });
                const erro = new Error(r.mensagem || `HTTP error: ${r.status}`);
                erro.avisado = true;
                throw erro;
            }
            const avisado = [403, 409, 422].includes(r.status);
            if (avisado) await avisarErroApi(r, "Não foi possível concluir");
            throw Object.assign(new Error(r.status === 403 ? "Sem permissão para esta operação." : (r.mensagem || `HTTP error: ${r.status}`)), { avisado });
        }
        return r.dados;
    }

    // --- UTILITARIOS DATAS E TEMPO ---
    function getCurrentDateTimeLocal() {
        const now = new Date();
        now.setMinutes(now.getMinutes() - now.getTimezoneOffset());
        return now.toISOString().slice(0, 16);
    }
    
    function parseTimeToMinutes(timeStr) {
        if (!timeStr) return 0;
        const parts = String(timeStr).split(':');
        if (parts.length === 3) {
            return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10) + parseInt(parts[2], 10) / 60;
        } else if (parts.length === 2) {
            return parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10);
        }
        return parseFloat(timeStr) || 0;
    }

    // Duração de uma operação na previsão: tempo previsto + setup da etapa do roteiro
    function duracaoOperacao(op) {
        return parseTimeToMinutes(op.time) + parseTimeToMinutes(op.setup);
    }

    function getTotalOperationMinutes(node) {
        let total = 0;
        if (node.operations && node.operations.length > 0) {
            for (const op of node.operations) {
                total += duracaoOperacao(op);
            }
        }
        // Como o desktop (CadProducao.pas): o tempo previsto da etapa vale como está, sem multiplicar pela quantidade
        return total;
    }

    function calculateEndDate(startDateTimeStr, totalMinutes) {
        if (!startDateTimeStr || totalMinutes === 0) return '';
        const d = new Date(startDateTimeStr);
        if (isNaN(d.getTime())) return '';
        d.setMinutes(d.getMinutes() + totalMinutes);
        d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
        return d.toISOString().slice(0, 16);
    }

    // --- INICIALIZACAO ---
    function init() {
        carregarAuxiliares();
        renderOrders();
        bindEvents();
    }

    // Carrega a lista de células de trabalho, máquinas e recursos disponíveis
    async function carregarAuxiliares() {
        try {
            const resCelulas = await callApiGet('/prod_engenharia/celulas');
            if (resCelulas && resCelulas.success && Array.isArray(resCelulas.data)) {
                celulasTrab = resCelulas.data;
            }
            const resMaquinas = await callApiGet('/prod_engenharia/maquinas');
            if (resMaquinas && resMaquinas.success && Array.isArray(resMaquinas.data)) {
                maquinasList = resMaquinas.data;
            }
            const resRecursos = await callApiGet('/prod_engenharia/recursos');
            if (resRecursos && resRecursos.success && Array.isArray(resRecursos.data)) {
                recursosList = resRecursos.data;
            }
        } catch (err) {
            console.warn('[AUX] Falha ao carregar auxiliares:', err);
        }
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

        // Botão para mostrar/ocultar operações na TreeTable
        $('#btn-toggle-ops-visibility').on('click', function() {
            isAllOpsExpanded = !isAllOpsExpanded;
            setAllOpsExpanded(parsedTreeProducts, isAllOpsExpanded);
            updateToggleOpsButton();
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

        // 2.5. Mostrar/ocultar operações do nó
        tbody.on('click', '.btn-toggle-ops', function() {
            const code = $(this).data('code');
            findAndToggleNode(parsedTreeProducts, String(code), 'opsExpanded');
            renderTreeTable();
        });

        // 3. Atualizar quantidade e recalcular recursivamente nos filhos
        tbody.on('input', '.txt-op-qty', function() {
            const code = $(this).data('code');
            const newQty = parseFloat($(this).val()) || 0;
            findAndUpdateNodeQty(parsedTreeProducts, String(code), newQty);
            renderTreeTable();
        });

        // Formata progressivamente como HH:MM:SS enquanto o usuário digita
        // O campo é livre: os dois-pontos são inseridos automaticamente conforme os dígitos aparecem
        tbody.on('input', '.input-op-time', function() {
            const input = this;
            // Extrai somente os dígitos digitados (ignora os dois-pontos auto-inseridos)
            const digits = input.value.replace(/\D/g, '').slice(0, 6);

            // Monta o valor formatado progressivamente conforme o total de dígitos
            let formatted;
            if (digits.length <= 2) {
                formatted = digits;
            } else if (digits.length <= 4) {
                formatted = digits.slice(0, 2) + ':' + digits.slice(2);
            } else {
                formatted = digits.slice(0, 2) + ':' + digits.slice(2, 4) + ':' + digits.slice(4);
            }

            input.value = formatted;
            // Mantém o cursor sempre no final para não confundir o fluxo de digitação
            input.setSelectionRange(formatted.length, formatted.length);

            // Atualiza o estado em memória e recalcula a cascata de datas sem re-renderizar a tabela
            // (evita que o campo perca o foco durante a digitação)
            const code = $(input).data('code');
            const seq  = $(input).data('seq');
            const calcDigits = digits.padEnd(6, '0');
            const calcTime = `${calcDigits.slice(0,2)}:${calcDigits.slice(2,4)}:${calcDigits.slice(4,6)}`;
            findAndUpdateOperationTime(parsedTreeProducts, String(code), seq, calcTime);
            recalcularTodasAsDatas();
            atualizarColunasDatas();
        });

        // Ao sair do campo, completa automaticamente com zeros para o formato HH:MM:SS completo
        // e confirma a alteração no estado da árvore
        tbody.on('change', '.input-op-time', function() {
            const digits = $(this).val().replace(/\D/g, '').padEnd(6, '0').slice(0, 6);
            const finalTime = `${digits.slice(0,2)}:${digits.slice(2,4)}:${digits.slice(4,6)}`;
            $(this).val(finalTime);

            const code = $(this).data('code');
            const seq  = $(this).data('seq');
            findAndUpdateOperationTime(parsedTreeProducts, String(code), seq, finalTime);
            renderTreeTable();
        });

        // 4. Atualizar data de início da operação manualmente
        tbody.on('change', '.input-op-start-date', function() {
            const code = $(this).attr('data-code');
            const seq  = $(this).attr('data-seq');
            const newDate = $(this).val();
            findAndUpdateOperationField(parsedTreeProducts, String(code), seq, 'data_inicio', newDate);
            findAndUpdateOperationField(parsedTreeProducts, String(code), seq, 'manualStartDate', true);
            recalcularTodasAsDatas();
            atualizarColunasDatas();
        });

        // 4.5. Atualizar data de término da operação manualmente
        tbody.on('change', '.input-op-end-date', function() {
            const code = $(this).attr('data-code');
            const seq  = $(this).attr('data-seq');
            const newDate = $(this).val();
            findAndUpdateOperationField(parsedTreeProducts, String(code), seq, 'data_fim', newDate);
            findAndUpdateOperationField(parsedTreeProducts, String(code), seq, 'manualEndDate', true);
            recalcularTodasAsDatas();
            atualizarColunasDatas();
        });

        // 4.6. Atualizar data de início do produto/componente manualmente
        tbody.on('change', '.input-product-start-date', function() {
            const code = $(this).attr('data-code');
            const newDate = $(this).val();
            findAndUpdateNodeStartDate(parsedTreeProducts, String(code), newDate, true);
            recalcularTodasAsDatas();
            atualizarColunasDatas();
        });

        // 4.7. Atualizar data de término do produto/componente manualmente
        tbody.on('change', '.input-product-end-date', function() {
            const code = $(this).attr('data-code');
            const newDate = $(this).val();
            findAndUpdateNodeEndDate(parsedTreeProducts, String(code), newDate);
            recalcularTodasAsDatas();
            atualizarColunasDatas();
        });

        // Atualiza as opções do select de Máquina
        function atualizarOpcoesMaquina(selectEl, idCelula) {
            // Nova escolha: só máquinas ativas (Cadastros > Máquinas)
            const filtradas = maquinasList.filter(m => String(m.CELULA_TRAB) === String(idCelula) && m.ATIVO !== 'N');
            let html = '';
            if (filtradas.length === 0) {
                html = '<option value="">-- Nenhuma vinculada --</option>';
            } else {
                html = '<option value="">-- Máquina --</option>' + filtradas.map(m => `<option value="${m.CODIGO}" data-celula="${m.CELULA_TRAB}">${m.CODIGO} - ${m.DESCRICAO}</option>`).join('');
            }
            const hadSelect2 = selectEl.hasClass("select2-hidden-accessible");
            if (hadSelect2) selectEl.select2('destroy');
            selectEl.html(html);
            if (hadSelect2) selectEl.select2({width: '150px', dropdownAutoWidth: true});
            return filtradas.length > 0 ? filtradas[0].CODIGO : '';
        }

        // Atualiza as opções do select de Recurso
        function atualizarOpcoesRecurso(selectEl, idMaquina) {
            // Nova escolha: só recursos ativos (Cadastros > Recursos)
            const filtradas = recursosList.filter(r => String(r.COD_TIPO) === String(idMaquina) && r.ATIVO !== 'N');
            let html = '';
            if (filtradas.length === 0) {
                html = '<option value="">-- Nenhum vinculado --</option>';
            } else {
                html = '<option value="">-- Recurso --</option>' + filtradas.map(r => `<option value="${r.CODIGO}" data-maquina="${r.COD_TIPO}">${r.CODIGO} - ${r.NOME}</option>`).join('');
            }
            const hadSelect2 = selectEl.hasClass("select2-hidden-accessible");
            if (hadSelect2) selectEl.select2('destroy');
            selectEl.html(html);
            if (hadSelect2) selectEl.select2({width: '150px', dropdownAutoWidth: true});
            return filtradas.length > 0 ? filtradas[0].CODIGO : '';
        }

        // Troca de célula de trabalho de uma etapa de operação
        tbody.on('change', '.select-celula-op', async function() {
            const newCelula = parseInt($(this).val(), 10) || null;
            const code = $(this).data('code');
            const seq  = $(this).data('seq');

            // Atualiza o estado local para manter consistência visual
            findAndUpdateOperationField(parsedTreeProducts, String(code), seq, 'cod_celula_ter', newCelula);

            // Refaz as opções da máquina e auto seleciona a primeira vinculada, se houver
            const maquinaSelect = $(this).closest('.op-row-content').find('.select-maquina-op');
            if (maquinaSelect.length && newCelula) {
                const primeiraMaquinaCod = atualizarOpcoesMaquina(maquinaSelect, newCelula);
                if (primeiraMaquinaCod) {
                    maquinaSelect.val(primeiraMaquinaCod).trigger('change');
                } else {
                    maquinaSelect.val('').trigger('change');
                }
            } else if (maquinaSelect.length && !newCelula) {
                atualizarOpcoesMaquina(maquinaSelect, null);
                maquinaSelect.val('').trigger('change');
            }

            // A célula escolhida aqui vale só para a operação da OP gerada (vai no envio da geração), como no desktop;
            // o roteiro do produto não muda (para mudar o roteiro, use PPCP > Cadastros > Roteiros de produção)
        });

        // Troca de Máquina
        tbody.on('change', '.select-maquina-op', function() {
            const newMaquina = parseInt($(this).val(), 10) || null;
            const code = $(this).data('code');
            const seq  = $(this).data('seq');

            findAndUpdateOperationField(parsedTreeProducts, String(code), seq, 'cod_maquina', newMaquina);

            // Refaz as opções do recurso e auto seleciona o primeiro vinculado, se houver
            const recursoSelect = $(this).closest('.op-row-content').find('.select-recurso-op');
            if (recursoSelect.length && newMaquina) {
                const primeiroRecursoCod = atualizarOpcoesRecurso(recursoSelect, newMaquina);
                if (primeiroRecursoCod) {
                    recursoSelect.val(primeiroRecursoCod).trigger('change');
                } else {
                    recursoSelect.val('').trigger('change');
                }
            } else if (recursoSelect.length && !newMaquina) {
                atualizarOpcoesRecurso(recursoSelect, null);
                recursoSelect.val('').trigger('change');
            }
        });

        // Troca de Recurso
        tbody.on('change', '.select-recurso-op', function() {
            const newRecurso = parseInt($(this).val(), 10) || null;
            const code = $(this).data('code');
            const seq  = $(this).data('seq');

            findAndUpdateOperationField(parsedTreeProducts, String(code), seq, 'resource', newRecurso);
        });

        // Trocar o roteiro de um produto (roteiros do produto e do grupo do produto)
        tbody.on('click', '.btn-trocar-roteiro', function() {
            trocarRoteiro($(this).attr('data-code'));
        });

        // Botões para gerar ordens de produção
        $('.btn-generate-production-orders-action').on('click', function() {
            const produtosSelecionados = [];
            
            // Função auxiliar para coletar os componentes de forma recursiva (mesmo insumos)
            function coletarComponentesCustom(nodes, list = []) {
                for (const node of nodes) {
                    list.push({
                        subprodutoId: node.prodId,
                        quantidade: node.qty
                    });
                    if (node.children && node.children.length > 0) {
                        coletarComponentesCustom(node.children, list);
                    }
                }
                return list;
            }

            // Sincroniza qualquer input de data ativo na tela antes de coletar
            $('#op-products-body .input-op-start-date').each(function() {
                const code = $(this).attr('data-code');
                const seq = $(this).attr('data-seq');
                const val = $(this).val();
                if (val) {
                    findAndUpdateOperationField(parsedTreeProducts, String(code), seq, 'data_inicio', val);
                    findAndUpdateOperationField(parsedTreeProducts, String(code), seq, 'manualStartDate', true);
                }
            });
            $('#op-products-body .input-op-end-date').each(function() {
                const code = $(this).attr('data-code');
                const seq = $(this).attr('data-seq');
                const val = $(this).val();
                if (val) {
                    findAndUpdateOperationField(parsedTreeProducts, String(code), seq, 'data_fim', val);
                    findAndUpdateOperationField(parsedTreeProducts, String(code), seq, 'manualEndDate', true);
                }
            });
            $('#op-products-body .input-product-start-date').each(function() {
                const code = $(this).attr('data-code');
                const val = $(this).val();
                if (val) {
                    findAndUpdateNodeStartDate(parsedTreeProducts, String(code), val, true);
                }
            });
            $('#op-products-body .input-product-end-date').each(function() {
                const code = $(this).attr('data-code');
                const val = $(this).val();
                if (val) {
                    findAndUpdateNodeEndDate(parsedTreeProducts, String(code), val);
                }
            });
            recalcularTodasAsDatas();

            // Função auxiliar para coletar os itens selecionados (checked) de forma recursiva
            function coletarMarcados(nodes) {
                for (const node of nodes) {
                    const temFilhos = node.children && node.children.length > 0;
                    if (node.checked && temFilhos) {
                        produtosSelecionados.push({
                            produtoId: node.prodId,
                            itemId: node.itemId || null,
                            sequencia: node.sequencia || null,
                            quantidade: node.qty,
                            data_inicio: node.startDate,
                            data_fim: node._endDate || calculateEndDate(node.startDate, getTotalOperationMinutes(node)),
                            // Roteiro sugerido ou trocado na tela (a API confere se é do produto ou do grupo do produto)
                            roteiro_id: node.roteiro ? node.roteiro.codigo : null,
                            // Envia as operações com os tempos e vínculos editados pelo usuário (casadas pelo código da etapa)
                            operacoes: (node.operations || []).map(op => ({
                                etapa: op.itemoperacaoId || null,
                                seq: op.seq,
                                time: op.time || '00:00:00',
                                celula: op.cod_celula_ter || null,
                                maquina: op.cod_maquina || null,
                                recurso: op.resource || null,
                                data_inicio: op.data_inicio || null,
                                data_fim: op.data_fim || null
                            })),
                            componentesCustom: coletarComponentesCustom(node.children)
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
                                const origem = op.roteiro ? ` · roteiro ${op.roteiro.numero} ${op.roteiro.origem === 'grupo' ? `do grupo ${escaparHtml(op.roteiro.grupo)}` : 'do produto'}` : ' · sem roteiro';
                                listHtml += `<li>OP ${op.codProducao}: ${escaparHtml(op.descricao)} (${parseFloat(op.quantidade)} itens)<span class="font-weight-normal text-muted">${origem}</span> <a href="${window.base_url || ''}/ppcp/production_orders/view/${encodeURIComponent(op.producaoId)}" target="_blank" rel="noopener" class="font-weight-normal">Abrir</a></li>`;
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
                        // Recusa da API já mostrada (lista dos problemas, permissão): não repete o aviso
                        if (err && err.avisado) return;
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

        // Evita a ordenação automática ao clicar nas colunas da TreeTable
        document.addEventListener('click', function(e) {
            if (e.target.closest('#tree-table-main thead th')) {
                e.preventDefault();
                e.stopPropagation();
                e.stopImmediatePropagation();
            }
        }, true);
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
        
        isAllOpsExpanded = true;
        updateToggleOpsButton();
        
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
    // Tira o ruído de ponto flutuante (0,8999999 → 0,9) sem truncar casas que importam
    function arredondarQtd(v) {
        return Math.round((Number(v) || 0) * 1e6) / 1e6;
    }

    function getStatusExtenso(situacao, tipo) {
        switch(situacao) {
            case 'AI': return { nome: 'Aprovado Integral', class: 'bg-success' };
            case 'AP': return { nome: 'Aprovado Parcial', class: 'bg-success' };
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
                <td colspan="10" class="text-center py-5 text-muted">
                    <div class="spinner-border spinner-border text-primary mb-3" role="status"></div>
                    <div>Carregando pedidos do sistema...</div>
                </td>
            </tr>
        `);

        const params = {
            offset: (currentPage - 1) * pageSize,
            limit: pageSize,
            texto: query,
            tipo: '1',
            tela: 'ppcp' // escolha de pedidos do PPCP: a API aceita com a 424.02 mesmo sem 017.03/019.03
        };
        if (situacao) {
            params.situacao = situacao;
        } else {
            // Situações que aceitam produção (serviço services/ppcp/ordem_producao.js da API, como o desktop)
            params.situacao = 'AI,AP,FI,FP,BM';
        }

        callApiGet('/pedido', params).then(response => {
            tbody.empty();
            
            const pedidos = response.data || [];
            totalRecords = typeof response.total !== 'undefined' ? parseInt(response.total) : pedidos.length;

            if (pedidos.length === 0) {
                tbody.html(`
                    <tr>
                        <td colspan="10" class="text-center py-5 text-muted">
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

                const totalProds = parseInt(order.total_itens || order.qtd_itens || order.total_produtos_qtd || order.total_produtos) || 0;
                const totalOps = parseInt(order.total_op_geradas) || 0;
                
                let opStatusText = "Pendente";
                let opStatusClass = "bg-secondary";
                
                if (totalOps > 0) {
                     if (totalOps >= totalProds) {
                        opStatusText = "Gerado Integral";
                        opStatusClass = "bg-success";
                    } else {
                        opStatusText = "Gerado Parcial";
                        opStatusClass = "bg-warning text-dark";
                    }
                }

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
                        <td class="text-center font-weight-bold text-dark">${totalOps}/${totalProds}</td>
                        <td class="text-center">
                            <span class="badge ${opStatusClass} px-2 py-1">${opStatusText}</span>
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
                    const totalProds = parseInt(order.total_itens || order.qtd_itens || order.total_produtos_qtd || order.total_produtos) || 0;
                    const totalOps = parseInt(order.total_op_geradas) || 0;
                    if (totalProds > 0 && totalOps >= totalProds) {
                        // Pergunta ao usuário se ele deseja gerar ordens de produção novamente
                        Swal.fire({
                            title: 'Pedido já gerado integralmente',
                            text: 'Todos os produtos deste pedido já possuem Ordens de Produção geradas. Deseja gerar novamente?',
                            icon: 'question',
                            showCancelButton: true,
                            confirmButtonColor: '#28a745',
                            cancelButtonColor: '#d33',
                            confirmButtonText: 'Sim, prosseguir',
                            cancelButtonText: 'Não'
                        }).then((result) => {
                            if (result.isConfirmed) {
                                loadOrderDetails(order);
                            }
                        });
                        return;
                    }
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
                    <td colspan="10" class="text-center py-5 text-danger">
                        <i class="fas fa-exclamation-triangle mb-2" style="font-size: 1.5rem; opacity: 0.8;"></i>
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
    // Preenche recursivamente as propriedades code e level da hierarquia para exibição na TreeTable
    function preencherMetadadosArvore(nodes, level = 0, prefix = '1', parentStartDate = null, parentDisabled = false, itemId = null, sequencia = null, parentTemOp = false) {
        const defaultDate = parentStartDate || getCurrentDateTimeLocal();
        for (let i = 0; i < nodes.length; i++) {
            const node = nodes[i];
            node.level = level + 1;
            node.code = `${prefix}.${i + 1}`;
            node.expanded = false;
            node.checked = parentTemOp ? false : true;
            node.disabled = false;
            node.temOp = parentTemOp;
            node.itemId = itemId;
            node.sequencia = sequencia;
            node.opsExpanded = true;
            node.startDate = defaultDate;
            if (node.children && node.children.length > 0) {
                preencherMetadadosArvore(node.children, level + 1, node.code, defaultDate, false, itemId, sequencia, parentTemOp);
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
                    item.qty = arredondarQtd(item.qty_unitaria * pQty);
                    if (item.children && item.children.length > 0) {
                        ajustarQuantidadesProporcionais(item.children, item.qty);
                    }
                }
            }
            ajustarQuantidadesProporcionais(nodes, parentQty);
            // Default date set handled later or when appending children
            return {
                nodes: nodes,
                operations: res.operations || [],
                roteiro: res.roteiro || null,
                roteiros: res.roteiros || []
            };
        } catch (err) {
            console.error(`[ÁRVORE ENGENHARIA] Falha ao obter a árvore unificada de ${produtoId}:`, err);
            throw err;
        }
    }

    // --- CARREGAR ESTRUTURA DOS ITENS DO PEDIDO ---
    async function loadOrderDetails(order) {
        selectedOrder = order;
        
        $('#selected-order-info').html(`<i class="fas fa-clipboard-list text-muted mr-1"></i> Pedido <strong>${order.codigo}</strong> · Cód. Interno: <strong>${order.id_interna || '—'}</strong> · Cliente: <strong>${order.cliente ? order.cliente.nome : '—'}</strong> · Marca: <strong>${order.marcas || '—'}</strong>`);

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

            parsedTreeProducts = [];
            let indexHierarquia = 1;
            let semEngenharia = [];

            // 2. Para cada produto do pedido, verifica se possui engenharia cadastrada
            for (const item of produtosPedido) {
                const prodCode = item.produto ? item.produto.codigo : item.produto_id;
                const prodDesc = item.produto ? item.produto.descricao : 'Item sem descrição';
                const qtyVal = parseFloat(item.quantidade || 1);
                const unitVal = item.unidade || 'UN';
                const temOp = item.tem_op || false;

                const prefix = String(indexHierarquia);
                
                // Cria o nó raiz (produto principal do pedido) mantendo habilitado mesmo se já possuir OP
                const rootNode = {
                    code: prefix,
                    level: 0,
                    prodId: prodCode,
                    itemId: item.codigo,
                    sequencia: item.sequencia,
                    name: prodDesc,
                    marca_nome: item.produto ? (item.produto.marca_nome || '') : '',
                    unit: unitVal,
                    qty: qtyVal,
                    qty_unitaria: 1,
                    codigo_sax: prodCode,
                    num_original: item.produto ? item.produto.num_original : '',
                    children: [],
                    expanded: false,
                    checked: temOp ? false : true,
                    disabled: false,
                    temOp: temOp,
                    opsExpanded: true,
                    startDate: getCurrentDateTimeLocal(),
                    operations: []
                };

                console.log(`[ÁRVORE ENGENHARIA] Carregando filhos recursivamente para o nó raiz: ${prodCode}`);
                try {
                    const result = await carregarEstruturaProduto(prodCode, 0, prefix, qtyVal);
                    if (result.nodes && result.nodes.length > 0) {
                        // Passa o status de OP existente do nó pai para preenchimento dos nós filhos
                        preencherMetadadosArvore(result.nodes, 0, prefix, rootNode.startDate, false, rootNode.itemId, rootNode.sequencia, rootNode.temOp);
                        rootNode.children = result.nodes;
                    }
                    rootNode.operations = result.operations || [];
                    rootNode.roteiro = result.roteiro || null;
                    rootNode.roteiros = result.roteiros || [];
                } catch (structErr) {
                    console.error(`[ÁRVORE ENGENHARIA] Erro ao carregar árvore recursiva do produto ${prodCode}:`, structErr);
                }
                parsedTreeProducts.push(rootNode);
                indexHierarquia++;
            }

            Swal.close();

            if (parsedTreeProducts.length === 0) {
                console.warn(`[ÁRVORE ENGENHARIA] Nenhum produto do pedido ${order.codigo} possui dados para gerar OPs.`);
                Swal.fire({
                    title: 'Atenção',
                    text: 'Não há produtos válidos neste pedido para gerar OPs.',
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
                html: `Ocorreu um erro ao construir a árvore de engenharia do pedido. Detalhes técnicos:<br><br><pre class="text-left font-weight-bold p-3 bg-light text-danger" style="font-size: 0.7188rem; max-height: 250px; overflow-y: auto; white-space: pre-wrap; font-family: monospace;">${detailedError}</pre>`,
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
            nodes[i].qty = arredondarQtd(nodes[i].qty_unitaria * parentQty);
            if (nodes[i].children && nodes[i].children.length > 0) {
                recalculateChildrenQty(nodes[i].children, nodes[i].qty);
            }
        }
    }

    function findNode(nodes, code) {
        if (!nodes) return null;
        for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].code === code) return nodes[i];
            if (nodes[i].children && nodes[i].children.length > 0) {
                const found = findNode(nodes[i].children, code);
                if (found) return found;
            }
        }
        return null;
    }

    // Localiza a operação pelo código do produto pai e pelo seq e atualiza o time
    function findAndUpdateOperationTime(nodes, code, seq, newTime) {
        if (!nodes) return false;
        for (let i = 0; i < nodes.length; i++) {
            if (nodes[i].code === code) {
                if (nodes[i].operations && nodes[i].operations.length > 0) {
                    const op = nodes[i].operations.find(o => String(o.seq) === String(seq));
                    if (op) op.time = newTime;
                }
                return true;
            }
            if (nodes[i].children && nodes[i].children.length > 0) {
                if (findAndUpdateOperationTime(nodes[i].children, code, seq, newTime)) return true;
            }
        }
        return false;
    }

    // Atualiza qualquer campo de uma operação na árvore pelo código do produto e seq
    function findAndUpdateOperationField(nodes, code, seq, field, value) {
        if (!nodes) return false;
        for (let i = 0; i < nodes.length; i++) {
            if (String(nodes[i].code) === String(code)) {
                if (nodes[i].operations && nodes[i].operations.length > 0) {
                    const op = nodes[i].operations.find(o => String(o.seq) === String(seq));
                    if (op) {
                        op[field] = value;
                        if (field === 'data_inicio') {
                            op.manualStartDate = true;
                            if (String(nodes[i].operations[0].seq) === String(seq)) {
                                nodes[i].startDate = value;
                                nodes[i].manualStartDate = true;
                            }
                        }
                        if (field === 'data_fim') {
                            op.manualEndDate = true;
                            if (String(nodes[i].operations[nodes[i].operations.length - 1].seq) === String(seq)) {
                                nodes[i]._endDate = value;
                                nodes[i].manualEndDate = true;
                            }
                        }
                    }
                }
                return true;
            }
            if (nodes[i].children && nodes[i].children.length > 0) {
                if (findAndUpdateOperationField(nodes[i].children, code, seq, field, value)) return true;
            }
        }
        return false;
    }

    function findAndUpdateNodeStartDate(nodes, code, dateStr, propagate) {
        if (!nodes) return false;
        for (let i = 0; i < nodes.length; i++) {
            if (String(nodes[i].code) === String(code)) {
                nodes[i].startDate = dateStr;
                nodes[i].manualStartDate = true;
                if (nodes[i].operations && nodes[i].operations.length > 0) {
                    nodes[i].operations[0].data_inicio = dateStr;
                    nodes[i].operations[0].manualStartDate = true;
                }
                if (propagate) propagateStartDate(nodes[i].children, dateStr);
                return true;
            }
            if (nodes[i].children && nodes[i].children.length > 0) {
                if (findAndUpdateNodeStartDate(nodes[i].children, code, dateStr, propagate)) return true;
            }
        }
        return false;
    }

    function findAndUpdateNodeEndDate(nodes, code, dateStr) {
        if (!nodes) return false;
        for (let i = 0; i < nodes.length; i++) {
            if (String(nodes[i].code) === String(code)) {
                nodes[i]._endDate = dateStr;
                nodes[i].manualEndDate = true;
                if (nodes[i].operations && nodes[i].operations.length > 0) {
                    const lastOp = nodes[i].operations[nodes[i].operations.length - 1];
                    lastOp.data_fim = dateStr;
                    lastOp.manualEndDate = true;
                }
                return true;
            }
            if (nodes[i].children && nodes[i].children.length > 0) {
                if (findAndUpdateNodeEndDate(nodes[i].children, code, dateStr)) return true;
            }
        }
        return false;
    }

    function propagateStartDate(nodes, dateStr) {
        if (!nodes) return;
        for (let i = 0; i < nodes.length; i++) {
            nodes[i].startDate = dateStr;
            propagateStartDate(nodes[i].children, dateStr);
        }
    }

    // Propaga datas de baixo para cima em cascata na árvore de engenharia.
    // Nós folha usam o startDate definido pelo usuário.
    // Nós pai recebem o startDate = data de fim do filho mais tardio.
    // Retorna a data de fim calculada para este nó.
    function propagarDatasCascata(node) {
        const totalMin = getTotalOperationMinutes(node);

        if (!node.children || node.children.length === 0) {
            // Nó folha (materia prima/insumo): não tem data de início e fim
            node.startDate = '';
            node._endDate = '';
            return '';
        }

        // Processa filhos recursivamente e coleta a maior data de fim entre eles
        let maxEndDateMs = null;
        let maxEndDate = null;
        for (const child of node.children) {
            const childEnd = propagarDatasCascata(child);
            if (childEnd) {
                const ms = new Date(childEnd).getTime();
                if (!isNaN(ms) && (maxEndDateMs === null || ms > maxEndDateMs)) {
                    maxEndDateMs = ms;
                    maxEndDate = childEnd;
                }
            }
        }

        // Se a primeira operação tem data definida pelo usuário, ela define o início do produto
        if (node.operations && node.operations.length > 0) {
            const primeiraOp = node.operations[0];
            if (primeiraOp && primeiraOp.manualStartDate && primeiraOp.data_inicio) {
                node.startDate = primeiraOp.data_inicio;
                node.manualStartDate = true;
            }
        }

        // O nó pai começa quando o último filho terminar (a menos que o início do produto ou da primeira operação seja manual)
        if (maxEndDate && !node.manualStartDate) {
            node.startDate = maxEndDate;
        }

        // Calcula as datas de início e fim das operações deste nó
        if (node.operations && node.operations.length > 0 && node.startDate) {
            let correnteInicioOp = node.startDate;
            for (const op of node.operations) {
                const duracaoOpMinutos = duracaoOperacao(op);
                
                if (op.manualStartDate && op.data_inicio) {
                    correnteInicioOp = op.data_inicio;
                } else {
                    op.data_inicio = correnteInicioOp;
                }
                
                if (op.manualEndDate && op.data_fim) {
                    correnteInicioOp = op.data_fim;
                } else {
                    op.data_fim = (duracaoOpMinutos > 0)
                        ? calculateEndDate(op.data_inicio, duracaoOpMinutos)
                        : op.data_inicio;
                    correnteInicioOp = op.data_fim;
                }
            }
        }

        // A data de término do produto é a data de término da última operação ou manual
        if (node.manualEndDate && node._endDate) {
            // Mantém a data de término manual do nó pai
        } else if (node.operations && node.operations.length > 0) {
            const ultimaOp = node.operations[node.operations.length - 1];
            if (ultimaOp && ultimaOp.data_fim) {
                node._endDate = ultimaOp.data_fim;
            } else {
                node._endDate = node.startDate || '';
            }
        } else {
            node._endDate = (totalMin > 0 && node.startDate)
                ? calculateEndDate(node.startDate, totalMin)
                : (node.startDate || '');
        }

        return node._endDate;
    }

    // Dispara o recálculo de datas em cascata para toda a árvore
    function recalcularTodasAsDatas() {
        for (const root of parsedTreeProducts) {
            propagarDatasCascata(root);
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
            
            // Adiciona as etapas de operações se visíveis
            if (node.opsExpanded && node.operations && node.operations.length > 0) {
                for (const op of node.operations) {
                    result.push({
                        _rowType: 'operation',
                        _productCode: node.code,
                        _productLevel: node.level,
                        ...op,
                    });
                }
            }

            if (node.expanded && node.children && node.children.length > 0) {
                flattenTree(node.children, result);
            }
        }
        return result;
    }

    // Conta total de etapas de operações na árvore
    function countOperations(nodes) {
        let n = 0;
        function walk(list) {
            for (const node of list) {
                n += node.operations?.length ?? 0;
                if (node.children && node.children.length > 0) {
                    walk(node.children);
                }
            }
        }
        walk(nodes);
        return n;
    }

    // Controla a visibilidade das operações recursivamente
    function setAllOpsExpanded(nodes, expanded) {
        for (let i = 0; i < nodes.length; i++) {
            nodes[i].opsExpanded = expanded;
            if (nodes[i].children && nodes[i].children.length > 0) {
                setAllOpsExpanded(nodes[i].children, expanded);
            }
        }
    }

    // Atualiza o estado do botão global de operações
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

    // Atualiza somente as células de data (início e fim) no DOM, sem re-renderizar a tabela.
    // Atualiza somente as células de data (início e fim) no DOM, sem re-renderizar a tabela.
    // Usado durante a digitação do tempo de operação ou datas para manter o foco no campo.
    function atualizarColunasDatas() {
        function percorrer(nodes) {
            for (const node of nodes) {
                // Atualiza os inputs de data do produto
                const prodStartInput = $(`#op-products-body tr.product-row[data-node-code="${node.code}"] .input-product-start-date`);
                if (prodStartInput.length && !prodStartInput.is(':focus')) {
                    prodStartInput.val(node.startDate || '');
                }
                const prodEndInput = $(`#op-products-body tr.product-row[data-node-code="${node.code}"] .input-product-end-date`);
                if (prodEndInput.length && !prodEndInput.is(':focus')) {
                    prodEndInput.val(node._endDate || '');
                }

                // Atualiza os inputs das operações do nó
                if (node.operations && node.operations.length > 0) {
                    node.operations.forEach(op => {
                        const row = $(`#op-products-body tr.op-row`).find(`.input-op-start-date[data-code="${node.code}"][data-seq="${op.seq}"]`);
                        if (row.length && !row.is(':focus')) {
                            row.val(op.data_inicio || '');
                        }
                        const rowEnd = $(`#op-products-body tr.op-row`).find(`.input-op-end-date[data-code="${node.code}"][data-seq="${op.seq}"]`);
                        if (rowEnd.length && !rowEnd.is(':focus')) {
                            rowEnd.val(op.data_fim || '');
                        }
                    });
                }
                if (node.children && node.children.length > 0) {
                    percorrer(node.children);
                }
            }
        }
        percorrer(parsedTreeProducts);
    }

    // --- ROTEIRO DE PRODUÇÃO DE CADA PRODUTO ---
    // Selo com o roteiro sugerido: o do produto ou, se o produto não tem roteiro próprio, o do grupo do produto
    // (services/ppcp/roteiro.js na API). "Trocar roteiro" lista os roteiros do produto e do grupo e recarrega as etapas.
    const escaparHtml = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    function textoRoteiro(r) {
        return `Roteiro ${r.numero} · ${r.origem === 'grupo' ? `do grupo ${escaparHtml(r.grupo)}` : 'do produto'}`;
    }
    function seloRoteiro(row) {
        const r = row.roteiro;
        const trocar = (row.roteiros || []).length > 1 && !row.disabled
            ? `<button type="button" class="btn btn-link btn-sm p-0 btn-trocar-roteiro" data-code="${row.code}" style="font-size: 0.6875rem;" title="Escolher outro roteiro do produto ou do grupo"><i class="fas fa-exchange-alt mr-1"></i>Trocar roteiro</button>`
            : '';
        if (!r) {
            return `<span class="badge badge-warning" style="font-size: 0.6875rem;" title="O produto não tem roteiro e o grupo dele também não: a OP sai sem operações e, com componentes, não é gerada">
                <i class="fas fa-exclamation-triangle mr-1"></i>Sem roteiro</span>`;
        }
        const cor = r.origem === 'grupo' ? 'badge-info' : 'badge-light border text-dark';
        const titulo = r.origem === 'grupo'
            ? 'O produto não tem roteiro próprio: vale o roteiro do grupo dele'
            : 'Roteiro do próprio produto';
        return `<span class="badge ${cor}" style="font-size: 0.6875rem;" title="${titulo}"><i class="fas fa-route mr-1"></i>${textoRoteiro(r)}${r.padrao ? ' · padrão' : ''}</span>${trocar}`;
    }

    async function trocarRoteiro(code) {
        const node = findNode(parsedTreeProducts, String(code));
        if (!node) return;
        const atual = node.roteiro ? String(node.roteiro.codigo) : '';
        const cartoes = (node.roteiros || []).map((r) => `
            <label class="d-flex align-items-start border rounded p-2 mb-2 text-left" style="gap:.5rem; cursor:pointer">
                <input type="radio" name="roteiro_escolhido" value="${escaparHtml(r.codigo)}" ${String(r.codigo) === atual ? 'checked' : ''} style="margin-top:.3rem">
                <span><strong>${textoRoteiro(r)}</strong>${r.padrao ? ' <i class="fas fa-star text-warning" title="Padrão"></i>' : ''}
                    <span class="d-block text-muted small">${r.etapas} etapa${r.etapas === 1 ? '' : 's'} · ${escaparHtml(r.tempo_total)} previstos${r.setor ? ` · setor ${escaparHtml(r.setor)}` : ''}</span></span>
            </label>`).join('');
        const escolha = await Swal.fire({
            title: 'Trocar roteiro',
            html: `<p class="text-muted small text-left mb-2">${escaparHtml(node.name)}: as etapas da OP passam a ser as do roteiro escolhido (vale só para esta OP; os tempos e vínculos já editados nas etapas são descartados).</p>${cartoes}`,
            showCancelButton: true, confirmButtonText: 'Usar este roteiro', cancelButtonText: 'Cancelar',
            preConfirm: () => {
                const v = $('input[name="roteiro_escolhido"]:checked').val();
                if (!v) Swal.showValidationMessage('Escolha um roteiro.');
                return v;
            },
        });
        if (!escolha.isConfirmed || String(escolha.value) === atual) return;
        const r = await api_requisicao('GET', `/prod_engenharia/roteiro/${encodeURIComponent(escolha.value)}/etapas?produto=${encodeURIComponent(node.prodId)}`);
        if (!r.ok) { avisarErroApi(r, 'Não foi possível trocar o roteiro'); return; }
        node.operations = r.dados.operations || [];
        node.roteiro = r.dados.roteiro || null;
        node.roteiros = r.dados.roteiros || node.roteiros;
        node.opsExpanded = true;
        renderTreeTable();
        toastr['success'](`${node.name}: ${textoRoteiro(node.roteiro).replace(/&amp;/g, '&')}.`);
    }

    // --- RENDERIZAR TREETABLE DE OPS ---
    function renderTreeTable() {
        // Recalcula todas as datas em cascata antes de renderizar
        recalcularTodasAsDatas();

        const tbody = $('#op-products-body');
        tbody.empty();

        const totalItems = countAll(parsedTreeProducts);
        const totalOps = countOperations(parsedTreeProducts);
        let summaryText = `${totalItems} componente${totalItems !== 1 ? 's' : ''} na estrutura`;
        if (totalOps > 0) {
            summaryText += ` · ${totalOps} etapa${totalOps !== 1 ? 's' : ''} de roteiro`;
        }
        $('#toolbar-summary-text').text(summaryText);

        if (parsedTreeProducts.length === 0) {
            tbody.html(`<tr><td colspan="5" class="text-center py-5 text-muted">A estrutura está vazia.</td></tr>`);
            return;
        }

        const visibleRows = flattenTree(parsedTreeProducts);

        visibleRows.forEach(row => {
            if (row._rowType === 'operation') {
                // Desenha linha de etapa de operação (roteiro de produção)
                const indent = (row._productLevel + 1) * 20;
                const timeValue = row.time || '00:00:00';
                // Monta o select de célula de trabalho
                const celulaAtual = row.cod_celula_ter || '';
                // Inativos só aparecem quando já são os gravados na etapa
                const celulaOptions = celulasTrab.filter(c => c.ATIVO !== 'N' || String(c.CODIGO) === String(celulaAtual)).map(c => {
                    const selected = String(c.CODIGO) === String(celulaAtual) ? 'selected' : '';
                    return `<option value="${c.CODIGO}" ${selected}>${c.CODIGO} - ${c.NOME}</option>`;
                }).join('');
                const celulaSelectHtml = `
                    <div class="op-meta op-celula-wrap" title="Célula de trabalho">
                        <i class="fas fa-industry" style="color:#6b7280;font-size:0.625rem;"></i>
                        <select class="select-celula-op"
                            data-code="${row._productCode}"
                            data-seq="${row.seq}"
                            data-itemoperacao-id="${row.itemoperacaoId || ''}"
                            ${row.disabled ? 'disabled' : ''}
                        >
                            <option value="">-- Célula --</option>
                            ${celulaOptions}
                        </select>
                    </div>`;

                // Monta o select de máquina
                const maquinaAtual = row.cod_maquina || '';
                const maquinasFiltradas = maquinasList.filter(m => String(m.CELULA_TRAB) === String(celulaAtual) && (m.ATIVO !== 'N' || String(m.CODIGO) === String(maquinaAtual)));
                let maquinaOptions = '';
                if (maquinasFiltradas.length === 0) {
                    maquinaOptions = '<option value="">-- Nenhuma vinculada --</option>';
                } else {
                    maquinaOptions = '<option value="">-- Máquina --</option>' + maquinasFiltradas.map(m => {
                        const selected = String(m.CODIGO) === String(maquinaAtual) ? 'selected' : '';
                        return `<option value="${m.CODIGO}" data-celula="${m.CELULA_TRAB}" ${selected}>${m.CODIGO} - ${m.DESCRICAO}</option>`;
                    }).join('');
                }
                const maquinaSelectHtml = `
                    <div class="op-meta op-maquina-wrap" title="Máquina">
                        <i class="fas fa-cogs" style="color:#6b7280;font-size:0.625rem;"></i>
                        <select class="select-maquina-op"
                            data-code="${row._productCode}"
                            data-seq="${row.seq}"
                            data-itemoperacao-id="${row.itemoperacaoId || ''}"
                            ${row.disabled ? 'disabled' : ''}
                        >
                            ${maquinaOptions}
                        </select>
                    </div>`;

                // Monta o select de recurso
                const recursoAtual = row.resource || '';
                const recursosFiltrados = recursosList.filter(r => String(r.COD_TIPO) === String(maquinaAtual) && (r.ATIVO !== 'N' || String(r.CODIGO) === String(recursoAtual)));
                let recursoOptions = '';
                if (recursosFiltrados.length === 0) {
                    recursoOptions = '<option value="">-- Nenhum vinculado --</option>';
                } else {
                    recursoOptions = '<option value="">-- Recurso --</option>' + recursosFiltrados.map(r => {
                        const selected = String(r.CODIGO) === String(recursoAtual) ? 'selected' : '';
                        return `<option value="${r.CODIGO}" data-maquina="${r.COD_TIPO}" ${selected}>${r.CODIGO} - ${r.NOME}</option>`;
                    }).join('');
                }
                const recursoSelectHtml = `
                    <div class="op-meta op-recurso-wrap" title="Recurso">
                        <i class="fas fa-tools" style="color:#6b7280;font-size:0.625rem;"></i>
                        <select class="select-recurso-op"
                            data-code="${row._productCode}"
                            data-seq="${row.seq}"
                            data-itemoperacao-id="${row.itemoperacaoId || ''}"
                            ${row.disabled ? 'disabled' : ''}
                        >
                            ${recursoOptions}
                        </select>
                    </div>`;
                
                const dataInicioOpValue = row.data_inicio || '';
                const dataFimOpValue = row.data_fim || '';
                
                const trHtml = `
                    <tr class="op-row">
                        <td colspan="5">
                            <div class="op-row-content" style="padding-left: ${indent + 12}px;">
                                <div class="op-seq-badge"><i class="fas fa-cog"></i> OP ${row.seq}</div>
                                <span class="op-name text-dark">${row.name || '<em class="text-muted">Sem descrição</em>'}</span>
                                <div class="op-meta op-time-wrap" title="Duração da operação (HH:MM:SS)">
                                    <i class="far fa-clock"></i>
                                    <input type="text"
                                        class="input-op-time"
                                        data-code="${row._productCode}"
                                        data-seq="${row.seq}"
                                        value="${timeValue}"
                                        placeholder="HH:MM:SS"
                                        maxlength="8"
                                        style="width:80px;border:1px solid #ced4da;border-radius:4px;background:#fff;font-size:0.7188rem;color:#333;padding:2px 5px;font-weight:600;"
                                        ${row.disabled ? 'disabled' : ''}
                                    >
                                </div>
                                ${celulaSelectHtml}
                                ${maquinaSelectHtml}
                                ${recursoSelectHtml}
                            </div>
                        </td>
                        <td class="text-center" style="vertical-align: middle;">
                            <div class="op-meta op-start-date-wrap" title="Data/Hora Início da Operação" style="display: inline-flex; align-items: center; gap: 5px; background: #fffdf5; border: 1px solid #fef3c7; border-radius: 4px; padding: 4px 6px; margin: 0 auto;">
                                <i class="far fa-calendar-alt" style="color:#d97706;font-size:0.625rem;"></i>
                                <input type="datetime-local"
                                    class="input-op-start-date"
                                    data-code="${row._productCode}"
                                    data-seq="${row.seq}"
                                    value="${dataInicioOpValue}"
                                    style="border: none; background: transparent; font-size: 0.6875rem; color: #b45309; font-weight: 600; outline: none; padding: 0; width: 130px;"
                                    ${row.disabled ? 'disabled' : ''}
                                >
                            </div>
                        </td>
                        <td class="text-center" style="vertical-align: middle;">
                            <div class="op-meta op-end-date-wrap" title="Data/Hora Fim da Operação" style="display: inline-flex; align-items: center; gap: 5px; background: #fdf5f5; border: 1px solid #fecaca; border-radius: 4px; padding: 4px 6px; margin: 0 auto;">
                                <i class="far fa-calendar-check" style="color:#dc2626;font-size:0.625rem;"></i>
                                <input type="datetime-local"
                                    class="input-op-end-date"
                                    data-code="${row._productCode}"
                                    data-seq="${row.seq}"
                                    value="${dataFimOpValue}"
                                    style="border: none; background: transparent; font-size: 0.6875rem; color: #b91c1c; font-weight: 600; outline: none; padding: 0; width: 130px;"
                                    ${row.disabled ? 'disabled' : ''}
                                >
                            </div>
                        </td>
                    </tr>
                `;
                tbody.append(trHtml);
            } else {
                const hasChildren = row.children && row.children.length > 0;
                const hasOps = row.operations && row.operations.length > 0;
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

                // Estilos de tipografia por nível
                const fontSize = isRoot ? '14.5px' : (row.level === 1 ? '13.5px' : '13px');
                const fontWeight = isRoot ? 'bold' : (row.level === 1 ? '600' : 'normal');

                // Usa a data de fim calculada pela cascata
                let endDateHtml = '-';
                if (row._endDate) {
                    const parsedEnd = moment(row._endDate);
                    if (parsedEnd.isValid()) {
                        endDateHtml = parsedEnd.format('DD/MM/YYYY HH:mm');
                    }
                }

                // Renderiza linha do componente
                const trHtml = `
                    <tr class="product-row" data-node-code="${row.code}">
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
                            <div class="d-flex flex-column" style="gap: 6px;">
                                <!-- Nome e Checkbox do Produto -->
                                <div class="d-flex align-items-center">
                                    ${hasChildren ? `<input type="checkbox" class="chk-select-op mr-2" data-code="${row.code}" ${row.checked ? 'checked' : ''} ${row.disabled ? 'disabled' : ''}>` : `<div class="mr-2 d-inline-block" style="width: 13px; height: 13px;"></div>`}
                                    <span class="product-name text-level-${Math.min(row.level, 5)}" style="font-size: ${fontSize}; font-weight: ${fontWeight};">
                                        ${row.name}
                                    </span>
                                </div>
                                <!-- Informações Complementares (Badges) -->
                                <div class="d-flex align-items-center flex-wrap" style="gap: 6px; padding-left: 21px;">
                                    ${row.marca_nome ? `<span class="badge badge-light border text-primary" style="font-size: 0.6875rem; font-weight: 600;" title="Marca"><i class="fas fa-tag mr-1"></i>${row.marca_nome}</span>` : ''}
                                    <span class="badge badge-light border text-muted" style="font-size: 0.6875rem;" title="Código no Sax"><i class="fas fa-fingerprint mr-1"></i>Sax: ${row.codigo_sax}</span>
                                    <span class="badge badge-light border text-muted" style="font-size: 0.6875rem;" title="Identificação 1"><i class="fas fa-tag mr-1"></i>Identificação 1: ${row.num_original || '—'}</span>
                                    ${row.temOp ? `<span class="badge badge-danger" style="font-size: 0.6875rem;"><i class="fas fa-info-circle mr-1"></i>OP já gerada</span>` : ''}
                                    ${hasChildren ? seloRoteiro(row) : ''}
                                </div>
                            </div>
                        </td>
                        <td class="text-center">
                            <span class="badge badge-light border px-2 py-1">${row.unit}</span>
                        </td>
                        <td class="text-right font-weight-bold text-muted">
                            ${row.qty.toFixed(4)} ${row.unit}
                        </td>
                        <td class="text-center">
                            <input type="number" class="form-control form-control-sm mx-auto txt-op-qty text-center" data-code="${row.code}" style="width: 100px;" value="${row.qty}" min="0.0001" step="any" ${row.checked && !row.disabled ? '' : 'disabled'}>
                        </td>
                        <td class="text-center" style="vertical-align: middle;">
                            ${hasChildren ? `
                                <div class="product-date-wrap" style="display: inline-flex; align-items: center; gap: 4px;">
                                    <input type="datetime-local"
                                        class="form-control form-control-sm input-product-start-date"
                                        data-code="${row.code}"
                                        value="${row.startDate || ''}"
                                        style="font-size: 0.6875rem; width: 145px; font-weight: 600; color: #b45309; background: #fffdf5; border: 1px solid #fef3c7;"
                                        ${row.disabled ? 'disabled' : ''}
                                        title="Início Previsto do Produto"
                                    >
                                </div>
                            ` : `<span class="text-muted font-italic" style="font-size: 0.6875rem;">-</span>`}
                        </td>
                        <td class="text-center" style="vertical-align: middle;">
                            ${hasChildren ? `
                                <div class="product-date-wrap" style="display: inline-flex; align-items: center; gap: 4px;">
                                    <input type="datetime-local"
                                        class="form-control form-control-sm input-product-end-date"
                                        data-code="${row.code}"
                                        value="${row._endDate || ''}"
                                        style="font-size: 0.6875rem; width: 145px; font-weight: 600; color: #b91c1c; background: #fdf5f5; border: 1px solid #fecaca;"
                                        ${row.disabled ? 'disabled' : ''}
                                        title="Fim Previsto do Produto"
                                    >
                                </div>
                            ` : `<span class="text-muted font-italic" style="font-size: 0.6875rem;">-</span>`}
                        </td>
                    </tr>
                `;
                tbody.append(trHtml);
            }
        });

        // Inicializa o Select2 nos campos de célula, máquina e recurso para permitir busca por texto
        if ($.fn.select2) {
            $('.select-celula-op').select2({
                width: '150px',
                dropdownAutoWidth: true,
                placeholder: '-- Célula --'
            });
            $('.select-maquina-op').select2({
                width: '150px',
                dropdownAutoWidth: true,
                placeholder: '-- Máquina --'
            });
            $('.select-recurso-op').select2({
                width: '150px',
                dropdownAutoWidth: true,
                placeholder: '-- Recurso --'
            });
        }
    }

    init();
});
