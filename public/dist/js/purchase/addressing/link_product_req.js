import { api_get } from "/dist/js/helpers/api/get.js";
import { api_put } from "/dist/js/helpers/api/put.js";

$(function () {
    const table = $('#table-requisicoes').DataTable({
        processing: true,
        serverSide: false, // Pode ser alterado pra serverSide se precisar de paginação via DB
        ajax: function (data, callback) {
            (async () => {
                try {
                    const params = { situacao: $('#filtro_situacao').val() || 'P' };
                    const response = await api_get('/vinculo_prod_ender_requisicao/', params);
                    // response pode ter { data: [...], total: ... }
                    let records = Array.isArray(response) ? response : response.data || [];
                
                const mobileContainer = $('#mobile-cards-requisicoes');
                mobileContainer.empty();

                records.forEach((row, index) => {
                    const prodDesc = row.produto ? row.produto.descricao : 'Produto não encontrado';
                    const endDesc = row.enderecamento ? `${row.enderecamento.codigo} - ${row.enderecamento.nome}` : row.enderecamento_id;
                    const dataReq = row.data_requisicao ? new Date(row.data_requisicao).toLocaleString('pt-BR') : '';

                    mobileContainer.append(`
                        <div class="card-item" data-index="${index}">
                            <div class="card-item-header">
                                <span>Requisição: ${row.id || index + 1}</span>
                            </div>
                            <div class="card-item-body">
                                <div class="card-item-row">
                                    <span class="card-item-label">Produto:</span>
                                    <span class="card-item-value">${row.produto_id} - ${prodDesc}</span>
                                </div>
                                <div class="card-item-row">
                                    <span class="card-item-label">Endereçamento:</span>
                                    <span class="card-item-value">${endDesc}</span>
                                </div>
                                <div class="card-item-row">
                                    <span class="card-item-label">Situação:</span>
                                    <span class="card-item-value">${row.situacao === 'F' ? '<span class="badge badge-success">Finalizada</span>' : '<span class="badge badge-warning">Pendente</span>'}</span>
                                </div>
                                <div class="card-item-row mt-2 text-right">
                                    ${row.situacao === 'F' ? '' : `<button class="btn btn-success btn-sm btn-finalizar" data-id="${row.id}"><i class="fa fa-check"></i> Finalizar</button>`}
                                </div>
                            </div>
                        </div>
                    `);
                });

                callback({ data: records });
            } catch (error) {
                console.error('Erro ao buscar requisições:', error);
                callback({ data: [] });
                Swal.fire('Erro', 'Erro ao carregar requisições.', 'error');
            }
            })();
        },
        columns: [
            { data: 'produto_id' },
            { 
                data: 'produto', 
                render: function(data, type, row) {
                    return data ? data.descricao : 'Produto não encontrado';
                }
            },
            { 
                data: 'enderecamento',
                render: function(data, type, row) {
                    return data ? `${data.codigo} - ${data.nome}` : row.enderecamento_id;
                }
            },
            { 
                data: 'situacao',
                render: function(data) {
                    return data === 'F' ? '<span class="badge badge-success">Finalizada</span>' : '<span class="badge badge-warning">Pendente</span>';
                }
            },
            { 
                data: 'data_requisicao',
                render: function(data) {
                    if (!data) return '';
                    const date = new Date(data);
                    return date.toLocaleString('pt-BR');
                }
            },
            {
                data: null,
                orderable: false,
                searchable: false,
                render: function(data, type, row) {
                    if (row.situacao === 'F') return '';
                    return `<button class="btn btn-success btn-sm btn-finalizar" data-id="${row.id}"><i class="fa fa-check"></i> Finalizar</button>`;
                }
            }
        ],
        language: { url: "https://cdn.datatables.net/plug-ins/1.11.5/i18n/pt-BR.json" },
        order: [[3, 'desc']]
    });

    $(document).on('click', '.btn-finalizar', async function() {
        const id = $(this).data('id');
        const confirm = await Swal.fire({
            title: 'Finalizar Requisição?',
            text: "Esta ação marcará a requisição como finalizada e ela sairá desta lista.",
            icon: 'warning',
            showCancelButton: true,
            confirmButtonColor: '#3085d6',
            cancelButtonColor: '#d33',
            confirmButtonText: 'Sim, finalizar!',
            cancelButtonText: 'Cancelar'
        });

        if (confirm.isConfirmed) {
            try {
                await api_put('/vinculo_prod_ender_requisicao/', `${id}/finalizar`, JSON.stringify({}));
                Swal.fire('Sucesso!', 'Requisição finalizada com sucesso.', 'success');
                table.ajax.reload(null, false);
            } catch (error) {
                console.error('Erro ao finalizar requisição:', error);
                Swal.fire('Erro', 'Ocorreu um erro ao finalizar a requisição.', 'error');
            }
        }
    });

    $('#filtro_situacao').on('change', function() {
        table.ajax.reload(null, false);
    });
});
