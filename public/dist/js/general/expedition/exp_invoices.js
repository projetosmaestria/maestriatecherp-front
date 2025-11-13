import { api_get_id } from "../../helpers/api/get_id.js";
import { api_get } from "../../helpers/api/get.js";

$(function () {
    const expedicaoId = $('#id').val();
    api_get_id("/expedicao/", expedicaoId).then((response) => {
        console.log('Dados da expedição:', response);
        carregarNotasFiscais(response.notas || []);
    }).catch(error => {
        console.error('Erro ao carregar expedição:', error);
    });

    function carregarNotasFiscais(notas) {
        const container = $('#notas-container');
        container.empty();
        if (notas.length === 0) {
            container.html('<div class="alert alert-info text-center">Nenhuma nota fiscal encontrada</div>');
            return;
        }
        notas.forEach(nota => {
            const card = criarCardNota(nota);
            container.append(card);
        });

        // Adicionar evento de clique aos cards após serem criados
        adicionarEventoCliqueCards();
    }

    function criarCardNota(nota) {
        // Formatar data
        const dataEmissao = nota.data_emissao ?
            new Date(nota.data_emissao).toLocaleDateString('pt-BR') :
            'N/A';

        // Formatar valor
        const totalNF = nota.total_nf ?
            parseFloat(nota.total_nf).toLocaleString('pt-BR', {
                style: 'currency',
                currency: 'BRL'
            }) :
            'R$ 0,00';

        // Formatar código e nome do cliente
        const clienteInfo = nota.cliente ?
            `${nota.cliente.codigo} - ${nota.cliente.nome}` :
            'N/A';

        return `
            <div class="card card-outline card-primary mb-3 card-nota" data-nota-codigo="${nota.codigo}" data-nota-id="${nota.id}" style="cursor: pointer;">
                <div class="card-header">
                    <h3 class="card-title">Nota Fiscal: ${nota.numero_nf || 'N/A'}</h3>
                    <div class="card-tools">
                        <button type="button" class="btn btn-tool" data-card-widget="collapse">
                            <i class="fas fa-minus"></i>
                        </button>
                    </div>
                </div>
                <div class="card-body">
                    <div class="row">
                        <div class="col-md-3">
                            <p><strong>Cliente/Fornecedor:</strong><br>${clienteInfo}</p>
                        </div>
                        <div class="col-md-2">
                            <p><strong>Data Emissão:</strong><br>${dataEmissao}</p>
                        </div>
                        <div class="col-md-2">
                            <p><strong>Total NF:</strong><br>${totalNF}</p>
                        </div>
                        <div class="col-md-5">
                            <p><strong>Observações:</strong><br>${nota.observacoes || 'Nenhuma observação'}</p>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    function adicionarEventoCliqueCards() {
        $('.card-nota').on('click', async function(e) {
            // Evitar redirecionamento se clicar nos botões de collapse
            if ($(e.target).closest('.card-tools').length === 0 && 
                $(e.target).closest('.btn-tool').length === 0) {
                
                const expedicaoId = $('#id').val();
                const notaCodigo = $(this).data('nota-codigo');
                
                console.log('Nota clicada - Código:', notaCodigo);
                
                if (expedicaoId && notaCodigo) {
                    try {
                        // Buscar dados completos da nota fiscal
                        const dadosNota = await buscarDadosNotaFiscal(notaCodigo);
                        console.log('Dados da nota fiscal:', dadosNota);
                        
                        // Redirecionar para a página de detalhes com os dados
                        window.location.href = `/general/expedition/details/${expedicaoId}/${notaCodigo}/`;
                    } catch (error) {
                        console.error('Erro ao buscar dados da nota:', error);
                        // Fallback: redirecionar mesmo sem os dados
                        window.location.href = `/general/expedition/details/${expedicaoId}/${notaCodigo}/`;
                    }
                }
            }
        });
    }

    async function buscarDadosNotaFiscal(codigoNota) {
        try {
            const response = await api_get('/faturamento/', codigoNota);
            
            if (response && response.success) {
                return response.data;
            } else {
                throw new Error('Dados da nota não encontrados');
            }
        } catch (error) {
            console.error('Erro na busca da nota fiscal:', error);
            throw error;
        }
    }
});