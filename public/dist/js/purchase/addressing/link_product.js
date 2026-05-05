import { api_get } from "/dist/js/helpers/api/get.js";
import { api_post } from "/dist/js/helpers/api/post.js";

$(function () {
    let linkedProducts = [];

    // Renderiza a tabela e os cards de produtos vinculados
    function renderTable() {
        const tbody = $('#table-vinculos tbody');
        const mobileContainer = $('#mobile-cards-vinculos');
        tbody.empty();
        mobileContainer.empty();
        
        if (linkedProducts.length === 0) {
            tbody.append('<tr><td colspan="3" class="text-center">Nenhum produto vinculado.</td></tr>');
            mobileContainer.append('<div class="text-center p-3">Nenhum produto vinculado.</div>');
            return;
        }

        linkedProducts.forEach((prod, index) => {
            // Desktop Row
            tbody.append(`
                <tr data-id="${prod.codigo}">
                    <td>${prod.codigo}</td>
                    <td>${prod.descricao}</td>
                    <td class="text-center">
                        <button type="button" class="btn btn-danger btn-sm btn-remove" data-index="${index}">
                            <i class="fa fa-trash"></i> Remover
                        </button>
                    </td>
                </tr>
            `);

            // Mobile Card
            mobileContainer.append(`
                <div class="card-item">
                    <div class="card-item-header">
                        <span>Produto: ${prod.codigo}</span>
                    </div>
                    <div class="card-item-body">
                        <div class="card-item-row">
                            <span class="card-item-label">Descrição:</span>
                            <span class="card-item-value">${prod.descricao}</span>
                        </div>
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
                language: { url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json" }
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
            loadLinkedProducts(rowData.codigo);
        }
    });

    // Selecionar Endereçamento da Tabela
    $('#datatable-enderecamento tbody').on('click', 'tr', function() {
        const data = $('#datatable-enderecamento').DataTable().row(this).data();
        if (data) {
            $('#enderecamento_id').val(data.codigo);
            $('#enderecamento').text(`${data.codigo} - ${data.nome}`);
            $('#modal-enderecamento').modal('hide');
            loadLinkedProducts(data.codigo);
        }
    });

    // Carrega produtos já vinculados ao endereçamento selecionado
    async function loadLinkedProducts(enderecamento_id) {
        try {
            const response = await api_get('/vinculo_prod_enderecamento/', { enderecamento_id });
            linkedProducts = response.map(v => ({
                codigo: v.produto.codigo,
                descricao: v.produto.descricao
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
                language: { url: "//cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json" }
            });
        }
    });

    // Selecionar Produto pelo Card (Mobile)
    $(document).on('click', '.select-produto-card', function() {
        const id = $(this).data('id');
        const datatable = $('#datatable-produto').DataTable();
        const data = datatable.rows().data().toArray().find(r => r.codigo == id);
        
        if (data) {
            if (!linkedProducts.find(p => p.codigo === data.codigo)) {
                linkedProducts.push({
                    codigo: data.codigo,
                    descricao: data.descricao
                });
                renderTable();
                Swal.fire('Sucesso', 'Produto adicionado à tabela.', 'success');
            } else {
                Swal.fire('Aviso', 'Este produto já foi adicionado.', 'warning');
            }
            $('#modal-produto').modal('hide');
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
                            linkedProducts.push({
                                codigo: data.codigo,
                                descricao: data.descricao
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

    // Selecionar Produto da Tabela (Modal)
    $('#datatable-produto tbody').on('click', 'tr', function() {
        const data = $('#datatable-produto').DataTable().row(this).data();
        if (data) {
            // Verifica se já está na lista
            if (!linkedProducts.find(p => p.codigo === data.codigo)) {
                linkedProducts.push({
                    codigo: data.codigo,
                    descricao: data.descricao
                });
                renderTable();
                Swal.fire('Sucesso', 'Produto adicionado à tabela.', 'success');
            } else {
                Swal.fire('Aviso', 'Este produto já foi adicionado.', 'warning');
            }
            $('#modal-produto').modal('hide');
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
            produtos: linkedProducts.map(p => p.codigo)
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
                        Swal.fire('Erro', 'Ocorreu um erro ao salvar os vínculos.', 'error');
                    }
                } catch (error) {
                    console.error('Erro ao salvar:', error);
                    Swal.fire('Erro', 'Erro de comunicação com o servidor.', 'error');
                }
            }
        });
    });

    renderTable();
});
