import { api_get } from "/dist/js/helpers/api/get.js";
import { api_post } from "/dist/js/helpers/api/post.js";

$(function () {
    let linkedProducts = [];
    let currentEnderecamento = null;

    // Renderiza a tabela e os cards de produtos vinculados
    function renderTable() {
        const tbody = $('#table-vinculos tbody');
        const mobileContainer = $('#mobile-cards-vinculos');
        tbody.empty();
        mobileContainer.empty();
        
        const area = currentEnderecamento ? (currentEnderecamento.id_area && typeof currentEnderecamento.id_area === 'object' ? currentEnderecamento.id_area : currentEnderecamento.area) : null;
        const exigeQtd = area && area.exige_qtd_min_max && String(area.exige_qtd_min_max).toUpperCase() === 'S';
        
        // Atualiza cabeçalho da tabela se necessário
        if (exigeQtd) {
            if ($('#table-vinculos thead tr th').length === 3) {
                $('#table-vinculos thead tr th:eq(1)').after('<th>Mínima</th><th>Máxima</th>');
            }
        } else {
            if ($('#table-vinculos thead tr th').length === 5) {
                $('#table-vinculos thead tr th:eq(2), #table-vinculos thead tr th:eq(3)').remove();
            }
        }

        linkedProducts.forEach((prod, index) => {
            let qtdCols = '';
            if (exigeQtd) {
                qtdCols = `
                    <td>${prod.qtd_minima || 0}</td>
                    <td>${prod.qtd_maxima || 0}</td>
                `;
            }

            // Desktop Row
            tbody.append(`
                <tr data-id="${prod.codigo}" style="${exigeQtd ? 'cursor:pointer' : ''}" class="${exigeQtd ? 'edit-qtd' : ''}" data-index="${index}">
                    <td>${prod.codigo}</td>
                    <td>${prod.descricao}</td>
                    ${qtdCols}
                    <td class="text-center">
                        <button type="button" class="btn btn-danger btn-sm btn-remove" data-index="${index}">
                            <i class="fa fa-trash"></i> Remover
                        </button>
                    </td>
                </tr>
            `);

            // Mobile Card
            let qtdInfo = '';
            if (exigeQtd) {
                qtdInfo = `
                    <div class="card-item-row">
                        <span class="card-item-label">Mín/Máx:</span>
                        <span class="card-item-value">${prod.qtd_minima || 0} / ${prod.qtd_maxima || 0}</span>
                    </div>
                `;
            }

            mobileContainer.append(`
                <div class="card-item ${exigeQtd ? 'edit-qtd' : ''}" data-index="${index}" style="${exigeQtd ? 'cursor:pointer' : ''}">
                    <div class="card-item-header">
                        <span>Produto: ${prod.codigo}</span>
                    </div>
                    <div class="card-item-body">
                        <div class="card-item-row">
                            <span class="card-item-label">Descrição:</span>
                            <span class="card-item-value">${prod.descricao}</span>
                        </div>
                        ${qtdInfo}
                    </div>
                    <div class="card-item-actions">
                        <button type="button" class="btn btn-danger btn-sm btn-block btn-remove" data-index="${index}">
                            <i class="fa fa-trash"></i> Remover Produto
                        </button>
                    </div>
                </div>
            `);
        });
    }

    // Função para pedir quantidades
    async function promptQuantities(productName, initialMin = 0, initialMax = 0) {
        const { value: formValues } = await Swal.fire({
            title: productName,
            html: `
                <p>Informe os limites de estoque para este endereço:</p>
                <div class="form-group text-left">
                    <label>Qtd Mínima Prod</label>
                    <input id="swal-input-min" type="text" inputmode="numeric" pattern="[0-9]*" oninput="this.value = this.value.replace(/[^0-9]/g, '');" class="form-control" value="${initialMin}">
                </div>
                <div class="form-group text-left">
                    <label>Qtd Máxima Prod</label>
                    <input id="swal-input-max" type="text" inputmode="numeric" pattern="[0-9]*" oninput="this.value = this.value.replace(/[^0-9]/g, '');" class="form-control" value="${initialMax}">
                </div>
            `,
            focusConfirm: false,
            showCancelButton: true,
            confirmButtonText: 'Confirmar',
            cancelButtonText: 'Cancelar',
            preConfirm: () => {
                const min = parseInt(document.getElementById('swal-input-min').value) || 0;
                const max = parseInt(document.getElementById('swal-input-max').value) || 0;
                
                if (max > 0 && max <= min) {
                    Swal.showValidationMessage('A quantidade máxima deve ser maior que a quantidade mínima.');
                    return false;
                }
                
                return { min, max };
            },
            didOpen: () => {
                const input = document.getElementById('swal-input-min');
                if (input) input.focus();
            }
        });
        return formValues;
    }

    // Proteção contra conflito de foco entre Bootstrap Modal e SweetAlert2
    $(document).on('focusin', function(e) {
        if ($(e.target).closest(".swal2-container").length) {
            e.stopImmediatePropagation();
        }
    });

    $(document).on('click', '.edit-qtd', async function(e) {
        if ($(e.target).hasClass('btn-remove') || $(e.target).closest('.btn-remove').length) return;
        
        const index = $(this).data('index');
        const prod = linkedProducts[index];
        const res = await promptQuantities(prod.descricao, prod.qtd_minima, prod.qtd_maxima);
        if (res) {
            linkedProducts[index].qtd_minima = res.min;
            linkedProducts[index].qtd_maxima = res.max;
            renderTable();
        }
    });

    // Modal de Seleção de Endereçamento
    $('#enderecamento, #enderecamento_btn').on('click', function() {
        $('#modal-enderecamento').modal('show');
        
        if (!$.fn.DataTable.isDataTable('#datatable-enderecamento')) {
            $('#datatable-enderecamento').DataTable({
                processing: true,
                serverSide: true,
                ajax: async (data, callback) => {
                    const params = {
                        offset: data.start,
                        limit: data.length,
                        texto: data.search.value
                    };
                    try {
                        const response = await api_get('/enderecamento/', params);
                        
                        const mobileContainer = $('#mobile-cards-enderecamento');
                        mobileContainer.empty();
                        
                        response.data.forEach(item => {
                            mobileContainer.append(`
                                <div class="card-item select-enderecamento-card" data-id="${item.codigo}" style="cursor:pointer">
                                    <div class="card-item-header">
                                        <span>Endereçamento: ${item.codigo}</span>
                                    </div>
                                    <div class="card-item-body">
                                        <div class="card-item-row">
                                            <span class="card-item-label">Nome:</span>
                                            <span class="card-item-value">${item.nome}</span>
                                        </div>
                                        <div class="card-item-row">
                                            <span class="card-item-label">Filial:</span>
                                            <span class="card-item-value">${item.id_filial ? item.id_filial.nome_fantasia : ''}</span>
                                        </div>
                                    </div>
                                </div>
                            `);
                        });

                        callback({
                            draw: data.draw,
                            recordsTotal: response.total,
                            recordsFiltered: response.total,
                            data: response.data
                        });
                    } catch (error) {
                        console.error('Erro ao buscar endereçamentos:', error);
                    }
                },
                columns: [
                    { data: 'codigo' },
                    { data: 'nome' },
                    { data: 'id_filial.nome_fantasia', defaultContent: '' },
                    { data: 'id_area.descricao', defaultContent: '' },
                    { data: 'id_setor.descricao', defaultContent: '' }
                ],
                language: { url: "https://cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json" }
            });
        }
    });

    // Selecionar Endereçamento pelo Card (Mobile)
    $(document).on('click', '.select-enderecamento-card', function() {
        const id = $(this).data('id');
        const datatable = $('#datatable-enderecamento').DataTable();
        const rowData = datatable.rows().data().toArray().find(r => r.codigo == id);
        
        if (rowData) {
            $('#enderecamento_id').val(rowData.codigo);
            $('#enderecamento').text(`${rowData.codigo} - ${rowData.nome}`);
            $('#modal-enderecamento').modal('hide');
            currentEnderecamento = rowData;
            loadLinkedProducts(rowData.codigo);
        }
    });

    // Selecionar Endereçamento da Tabela
    $('#datatable-enderecamento tbody').on('click', 'tr', function() {
        const data = $('#datatable-enderecamento').DataTable().row(this).data();
        if (data) {
            console.log('Endereçamento selecionado:', data);
            $('#enderecamento_id').val(data.codigo);
            $('#enderecamento').text(`${data.codigo} - ${data.nome}`);
            $('#modal-enderecamento').modal('hide');
            currentEnderecamento = data;
            loadLinkedProducts(data.codigo);
        }
    });

    // Carrega produtos já vinculados ao endereçamento selecionado
    async function loadLinkedProducts(enderecamento_id) {
        try {
            const response = await api_get('/vinculo_prod_enderecamento/', { enderecamento_id });
            linkedProducts = response.map(v => ({
                codigo: v.produto.codigo,
                descricao: v.produto.descricao,
                qtd_minima: v.qtd_minima || 0,
                qtd_maxima: v.qtd_maxima || 0
            }));
            renderTable();
        } catch (error) {
            console.error('Erro ao carregar vínculos:', error);
            Swal.fire('Erro', 'Erro ao carregar produtos vinculados.', 'error');
        }
    }

    // Modal de Busca de Produtos
    $('#btn_buscar_produto').on('click', function() {
        const enderecamento_id = $('#enderecamento_id').val();
        if (!enderecamento_id) {
            Swal.fire('Aviso', 'Por favor, selecione um endereçamento antes de buscar produtos.', 'warning');
            return;
        }

        const searchTerm = $('#produto_busca').val();
        $('#modal-produto').modal('show');
        
        if ($.fn.DataTable.isDataTable('#datatable-produto')) {
            $('#datatable-produto').DataTable().search(searchTerm).draw();
        } else {
            $('#datatable-produto').DataTable({
                processing: true,
                serverSide: true,
                ajax: async (data, callback) => {
                    const params = {
                        offset: data.start,
                        limit: data.length,
                        texto: data.search.value || $('#produto_busca').val()
                    };
                    try {
                        const response = await api_get('/produto/', params);
                        
                        const mobileContainer = $('#mobile-cards-produto');
                        mobileContainer.empty();
                        
                        response.data.forEach(item => {
                            mobileContainer.append(`
                                <div class="card-item select-produto-card" data-id="${item.codigo}" style="cursor:pointer">
                                    <div class="card-item-header">
                                        <span>Produto: ${item.codigo}</span>
                                    </div>
                                    <div class="card-item-body">
                                        <div class="card-item-row">
                                            <span class="card-item-label">Descrição:</span>
                                            <span class="card-item-value">${item.descricao}</span>
                                        </div>
                                    </div>
                                </div>
                            `);
                        });

                        callback({
                            draw: data.draw,
                            recordsTotal: response.total,
                            recordsFiltered: response.total,
                            data: response.data
                        });
                    } catch (error) {
                        console.error('Erro ao buscar produtos:', error);
                    }
                },
                columns: [
                    { data: 'codigo' },
                    { data: 'descricao' }
                ],
                language: { url: "https://cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json" }
            });
        }
    });

    // Selecionar Produto pelo Card (Mobile)
    $(document).on('click', '.select-produto-card', async function() {
        const id = $(this).data('id');
        const datatable = $('#datatable-produto').DataTable();
        const data = datatable.rows().data().toArray().find(r => r.codigo == id);
        
        if (data) {
            console.log('Adicionando produto via card:', data.codigo, 'Endereçamento atual:', currentEnderecamento);
            if (!linkedProducts.find(p => p.codigo === data.codigo)) {
                const area = currentEnderecamento ? (currentEnderecamento.id_area && typeof currentEnderecamento.id_area === 'object' ? currentEnderecamento.id_area : currentEnderecamento.area) : null;
                const exigeQtd = area && area.exige_qtd_min_max && String(area.exige_qtd_min_max).toUpperCase() === 'S';
                
                console.log('Área detectada:', area, 'Exige Qtd:', exigeQtd);
                
                if (exigeQtd) {
                    $('#modal-produto').modal('hide');
                    // Aguarda o modal fechar completamente para não ter conflito de transição/foco
                    setTimeout(async () => {
                        const res = await promptQuantities(data.descricao);
                        if (!res) return;
                        
                        linkedProducts.push({
                            codigo: data.codigo,
                            descricao: data.descricao,
                            qtd_minima: res.min,
                            qtd_maxima: res.max
                        });
                        renderTable();
                        Swal.fire('Sucesso', 'Produto adicionado à tabela.', 'success');
                    }, 300);
                } else {
                    linkedProducts.push({
                        codigo: data.codigo,
                        descricao: data.descricao,
                        qtd_minima: 0,
                        qtd_maxima: 0
                    });
                    renderTable();
                    Swal.fire('Sucesso', 'Produto adicionado à tabela.', 'success');
                    $('#modal-produto').modal('hide');
                }
            } else {
                Swal.fire('Aviso', 'Este produto já foi adicionado.', 'warning');
            }
        }
    });

    // Busca rápida ao pressionar Enter no campo de busca de produto
    $('#produto_busca').on('keypress', async function(e) {
        if (e.which == 13) { // Enter
            const enderecamento_id = $('#enderecamento_id').val();
            const value = $(this).val().trim();
            
            if (!enderecamento_id) {
                Swal.fire('Aviso', 'Por favor, selecione um endereçamento antes de buscar produtos.', 'warning');
                return;
            }

            if (value === "") return;

            try {
                // Busca o produto pelo código ou descrição exata
                const response = await api_get('/produto/', { texto: value, limit: 1 });
                
                if (response.data && response.data.length > 0) {
                    const data = response.data[0];
                    // Se o código digitado for exatamente o código do produto retornado (ou for o único resultado)
                    if (data.codigo == value || response.total == 1) {
                        if (!linkedProducts.find(p => p.codigo === data.codigo)) {
                            const area = currentEnderecamento ? (currentEnderecamento.id_area && typeof currentEnderecamento.id_area === 'object' ? currentEnderecamento.id_area : currentEnderecamento.area) : null;
                            const exigeQtd = area && area.exige_qtd_min_max && String(area.exige_qtd_min_max).toUpperCase() === 'S';
                            console.log('Adicionando via Enter:', data.codigo, 'Área:', area, 'Exige Qtd:', exigeQtd);
                            let res = { min: 0, max: 0 };
                            if (exigeQtd) {
                                res = await promptQuantities(data.descricao);
                                if (!res) return;
                            }

                            linkedProducts.push({
                                codigo: data.codigo,
                                descricao: data.descricao,
                                qtd_minima: res.min,
                                qtd_maxima: res.max
                            });
                            renderTable();
                            $(this).val(''); // Limpa o campo
                            Swal.fire('Sucesso', `Produto ${data.codigo} adicionado.`, 'success');
                        } else {
                            Swal.fire('Aviso', 'Este produto já foi adicionado.', 'warning');
                        }
                    } else {
                        // Se houver mais de um ou não for exato, abre o modal para escolha
                        $('#btn_buscar_produto').click();
                    }
                } else {
                    Swal.fire('Não encontrado', 'Nenhum produto encontrado com este código.', 'info');
                }
            } catch (error) {
                console.error('Erro na busca rápida:', error);
            }
        }
    });

    $('#datatable-produto tbody').on('click', 'tr', async function() {
        const data = $('#datatable-produto').DataTable().row(this).data();
        if (data) {
            console.log('Adicionando produto via tabela:', data.codigo, 'Endereçamento atual:', currentEnderecamento);
            if (!linkedProducts.find(p => p.codigo === data.codigo)) {
                const area = currentEnderecamento ? (currentEnderecamento.id_area && typeof currentEnderecamento.id_area === 'object' ? currentEnderecamento.id_area : currentEnderecamento.area) : null;
                const exigeQtd = area && area.exige_qtd_min_max && String(area.exige_qtd_min_max).toUpperCase() === 'S';
                
                console.log('Área detectada:', area, 'Exige Qtd:', exigeQtd);
                
                if (exigeQtd) {
                    $('#modal-produto').modal('hide');
                    setTimeout(async () => {
                        const res = await promptQuantities(data.descricao);
                        if (!res) return;

                        linkedProducts.push({
                            codigo: data.codigo,
                            descricao: data.descricao,
                            qtd_minima: res.min,
                            qtd_maxima: res.max
                        });
                        renderTable();
                        Swal.fire('Sucesso', 'Produto adicionado à tabela.', 'success');
                    }, 300);
                } else {
                    linkedProducts.push({
                        codigo: data.codigo,
                        descricao: data.descricao,
                        qtd_minima: 0,
                        qtd_maxima: 0
                    });
                    renderTable();
                    Swal.fire('Sucesso', 'Produto adicionado à tabela.', 'success');
                    $('#modal-produto').modal('hide');
                }
            } else {
                Swal.fire('Aviso', 'Este produto já foi adicionado.', 'warning');
                $('#modal-produto').modal('hide');
            }
        }
    });

    // Remover produto da lista temporária com confirmação
    $(document).on('click', '.btn-remove', function() {
        const index = $(this).data('index');
        
        Swal.fire({
            title: 'Remover produto?',
            text: "Deseja realmente remover este produto da lista?",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Sim, remover!',
            cancelButtonText: 'Cancelar'
        }).then((result) => {
            if (result.isConfirmed) {
                linkedProducts.splice(index, 1);
                renderTable();
                Swal.fire('Removido!', 'O produto foi removido da lista.', 'success');
            }
        });
    });

    // Salvar vínculos no banco de dados
    $('.btnSave').on('click', async function() {
        const enderecamento_id = $('#enderecamento_id').val();
        if (!enderecamento_id) {
            Swal.fire('Aviso', 'Por favor, selecione um endereçamento primeiro.', 'warning');
            return;
        }

        const payload = {
            enderecamento_id: enderecamento_id,
            produtos: linkedProducts.map(p => ({
                produto_id: p.codigo,
                qtd_minima: p.qtd_minima || 0,
                qtd_maxima: p.qtd_maxima || 0
            }))
        };

        Swal.fire({
            title: 'Salvar vínculos?',
            text: "Deseja salvar os produtos vinculados a este endereçamento?",
            icon: 'question',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Sim, salvar!',
            cancelButtonText: 'Cancelar'
        }).then(async (result) => {
            if (result.isConfirmed) {
                try {
                    const response = await api_post('/vinculo_prod_enderecamento/sync', JSON.stringify(payload));
                    if (response.success) {
                        Swal.fire('Sucesso', 'Vínculos atualizados com sucesso!', 'success');
                    } else {
                        const msg = response.erro || 'Ocorreu um erro ao salvar os vínculos.';
                        Swal.fire('Erro', msg, 'error');
                    }
                } catch (error) {
                    console.error('Erro ao salvar:', error);
                    let errorMsg = 'Erro de comunicação com o servidor.';
                    if (error.responseJSON && error.responseJSON.erro) {
                        errorMsg = error.responseJSON.erro;
                    }
                    Swal.fire('Erro', errorMsg, 'error');
                }
            }
        });
    });

    $('.btnRequisicao').on('click', function() {
        const enderecamento_id = $('#enderecamento_id').val();
        if (!enderecamento_id) {
            Swal.fire('Aviso', 'Por favor, selecione um endereçamento primeiro.', 'warning');
            return;
        }

        if (linkedProducts.length === 0) {
            Swal.fire('Aviso', 'Adicione produtos vinculados antes de fazer uma requisição.', 'warning');
            return;
        }

        renderReqProductList();
        $('#req-produto-search').val('');
        $('#modal-requisicao-produtos').modal('show');
    });

    function renderReqProductList(filter = '') {
        const container = $('#req-produto-list');
        container.empty();
        filter = filter.toLowerCase();

        let count = 0;
        linkedProducts.forEach(p => {
            const desc = (p.descricao || '').toLowerCase();
            const code = String(p.codigo).toLowerCase();
            
            if (filter === '' || desc.includes(filter) || code.includes(filter)) {
                count++;
                container.append(`
                    <label class="list-group-item list-group-item-action d-flex align-items-center" style="cursor:pointer">
                        <input type="checkbox" class="req-prod-checkbox mr-3" value="${p.codigo}">
                        <div>
                            <strong>${p.descricao}</strong><br>
                            <small class="text-muted">Código: ${p.codigo}</small>
                        </div>
                    </label>
                `);
            }
        });
        
        if (count === 0) {
            container.append('<div class="p-3 text-center text-muted">Nenhum produto encontrado.</div>');
        }
    }

    $('#req-produto-search').on('input', function() {
        renderReqProductList($(this).val());
    });

    $('#btn-confirmar-requisicao').on('click', async function() {
        const enderecamento_id = $('#enderecamento_id').val();
        const selected = $('.req-prod-checkbox:checked').map(function() {
            return $(this).val();
        }).get();

        if (selected.length === 0) {
            Swal.fire('Aviso', 'Selecione pelo menos um produto para requisitar.', 'warning');
            return;
        }

        $('#modal-requisicao-produtos').modal('hide');

        Swal.fire({
            title: 'Processando...',
            text: 'Enviando requisições',
            allowOutsideClick: false,
            didOpen: () => {
                Swal.showLoading();
            }
        });

        let successCount = 0;
        let failCount = 0;
        let errorMessages = [];

        for (const product_id of selected) {
            try {
                const response = await api_post('/vinculo_prod_ender_requisicao', JSON.stringify({
                    enderecamento_id: enderecamento_id,
                    produto_id: product_id
                }));

                if (response && response.erro) {
                    failCount++;
                    errorMessages.push(`Produto ${product_id}: ${response.erro}`);
                } else if (typeof response === 'string' && response.startsWith('HTTP error')) {
                    failCount++;
                    errorMessages.push(`Produto ${product_id}: Erro no servidor.`);
                } else {
                    successCount++;
                }
            } catch (error) {
                failCount++;
                errorMessages.push(`Produto ${product_id}: Erro de comunicação.`);
            }
        }

        if (failCount === 0) {
            Swal.fire('Sucesso', `Requisições criadas com sucesso (${successCount})!`, 'success');
        } else {
            let errorHtml = `Criadas: ${successCount}<br>Falhas: ${failCount}<br><br><ul style="text-align:left; font-size:0.875rem; max-height:150px; overflow-y:auto;">`;
            // Remove duplicação das msg iguais
            [...new Set(errorMessages)].forEach(msg => {
                errorHtml += `<li>${msg}</li>`;
            });
            errorHtml += '</ul>';
            
            Swal.fire({
                title: 'Erro Parcial',
                html: errorHtml,
                icon: 'warning'
            });
        }
    });

    renderTable();
});
