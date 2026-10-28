import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";

/**
 * Gravação na API pela tela de conciliação: devolve os dados ou lança um erro com status, mensagem e
 * o resultado da API (403 com o caminho da permissão, 409 com o motivo, 422 com os campos a corrigir).
 */
export async function gravarApi(metodo, endpoint, corpo = null) {
    const resultado = await api_requisicao(metodo, endpoint, typeof corpo === 'string' ? JSON.parse(corpo) : corpo);
    if (!resultado.ok) {
        const erro = new Error(resultado.mensagem || `HTTP error: ${resultado.status}`);
        erro.status = resultado.status;
        erro.response = resultado.dados;
        erro.resultado = resultado;
        throw erro;
    }
    return resultado.dados;
}

/** Mostra o erro de gravarApi no padrão das telas; erros sem resposta da API usam a mensagem padrão. */
export function avisarErroGravacao(erro, titulo, padrao) {
    if (erro && erro.resultado && [403, 404, 409, 422].includes(erro.resultado.status)) {
        return avisarErroApi(erro.resultado, titulo);
    }
    return Swal.fire(titulo, (erro && erro.message) || padrao, 'error');
}

/**
 * Carrega as contas bancárias ativas da empresa no select do modal
 */
export async function carregarContasBancarias(selectElementId = '#ofxContaSelect') {
    try {
        const select = $(selectElementId);
        const response = await api_get('/contas_movimento/', {
            ativa: 'S',
            tipo_conta: 'B',
            limit: -1
        });

        const contas = response.data || [];
        select.empty();
        select.append('<option value="">Detectar automaticamente pelo extrato</option>');

        contas.forEach(conta => {
            const codigo = conta.codigo || conta.CODIGO;
            const nome = conta.nome || conta.NOME || 'Conta Bancária';
            const banco = conta.banco || conta.BANCO || '';
            const agencia = conta.agencia || conta.AGENCIA || '';
            const numConta = conta.conta || conta.CONTA || '';
            const titular = conta.titular || conta.TITULAR || '';

            let detalhes = [];
            if (banco) detalhes.push(`Banco: ${banco}`);
            if (agencia) detalhes.push(`Ag: ${agencia}`);
            if (numConta) detalhes.push(`CC: ${numConta}`);
            if (titular) detalhes.push(titular);

            const label = detalhes.length > 0 ? `${nome} (${detalhes.join(' | ')})` : nome;
            select.append(`<option value="${codigo}">${label}</option>`);
        });

        if ($.fn.select2) {
            if (select.data('select2')) {
                select.select2('destroy');
            }
            select.select2({
                theme: 'bootstrap4',
                dropdownParent: $('#modalImportarOfx'),
                width: '100%',
                placeholder: 'Digite para buscar a conta...',
                allowClear: true
            });
        }
    } catch (e) {
        console.warn('Erro ao carregar as contas bancárias da empresa:', e);
    }
}

/**
 * Inicialização do modal de importação na listagem de conciliações
 */
export function inicializarModuloOfx() {
    // 1. Carregar contas bancárias da empresa ao abrir o modal
    $('#modalImportarOfx').on('shown.bs.modal', function () {
        carregarContasBancarias('#ofxContaSelect');
    });

    // 2. Manipular seleção de arquivo OFX no modal
    $('#ofxFileInput').on('change', function () {
        const file = this.files[0];
        if (file) {
            $('#ofxFileLabel').text(file.name);
            $('#btnProcessarOfx').prop('disabled', false);
        } else {
            $('#ofxFileLabel').text('Selecione o arquivo .ofx...');
            $('#btnProcessarOfx').prop('disabled', true);
        }
    });

    // 3. Processar importação do OFX e redirecionar para a nova tela dedicada
    $('#btnProcessarOfx').on('click', async function () {
        const fileInput = document.getElementById('ofxFileInput');
        if (!fileInput || !fileInput.files || fileInput.files.length === 0) {
            Swal.fire('Atenção', 'Por favor, selecione um arquivo OFX válido.', 'warning');
            return;
        }

        const file = fileInput.files[0];
        const contaId = $('#ofxContaSelect').val();

        $('#ofxUploadProgress').show();
        $('#btnProcessarOfx').prop('disabled', true);

        const reader = new FileReader();
        reader.onload = async function (e) {
            try {
                const content = e.target.result;
                const payload = JSON.stringify({
                    filename: file.name,
                    content: content,
                    conta_id: contaId || null
                });

                const response = await gravarApi('POST', '/conciliacoes/importar_ofx', payload);

                if (response && response.success) {
                    $('#modalImportarOfx').modal('hide');
                    // Salvar resultado para transição instantânea
                    try {
                        sessionStorage.setItem('current_ofx_data', JSON.stringify(response));
                    } catch (storageErr) {}

                    Swal.fire({
                        icon: 'success',
                        title: 'Importação Concluída',
                        text: `Extrato ${file.name} importado com sucesso! Redirecionando para a conciliação...`,
                        timer: 1500,
                        showConfirmButton: false
                    });

                    const extratoId = response.extrato ? response.extrato.id : '';
                    setTimeout(() => {
                        window.location.href = `${base_url}/financial/conciliations/ofx/${extratoId}?origem=ofx`;
                    }, 1200);
                } else {
                    Swal.fire('Erro na Importação', response.message || 'Erro ao importar arquivo OFX.', 'error');
                }
            } catch (err) {
                console.error('Erro ao processar importação OFX:', err);
                if (err.status === 403) { avisarErroApi({ status: 403, mensagem: err.message }); return; } // sem permissão: mensagem da API com o caminho
                const isDuplicado = err.status === 409 || (err.response && err.response.duplicado);
                const extratoIdDuplicado = err.extratoId || (err.response && err.response.extratoId);

                if (isDuplicado) {
                    $('#ofxFileInput').val('');
                    $('#ofxFileLabel').text('Selecione o arquivo .ofx...');
                    $('#btnProcessarOfx').prop('disabled', true);

                    Swal.fire({
                        icon: 'warning',
                        title: 'Arquivo OFX Já Importado!',
                        html: `
                            <p class="mb-2">${err.message || 'Este arquivo OFX já foi importado anteriormente no sistema.'}</p>
                            <p class="text-muted small">Deseja abrir a conciliação deste extrato para continuar de onde parou?</p>
                        `,
                        showCancelButton: true,
                        confirmButtonText: '<i class="fas fa-folder-open mr-1"></i> Abrir este Extrato',
                        cancelButtonText: 'Fechar'
                    }).then(res => {
                        if (res.isConfirmed && extratoIdDuplicado) {
                            $('#modalImportarOfx').modal('hide');
                            window.location.href = `${base_url}/financial/conciliations/ofx/${extratoIdDuplicado}?origem=ofx`;
                        }
                    });
                } else {
                    Swal.fire('Erro', err.message || 'Erro ao importar arquivo OFX.', 'error');
                }
            } finally {
                $('#ofxUploadProgress').hide();
                $('#btnProcessarOfx').prop('disabled', false);
            }
        };

        reader.onerror = function () {
            $('#ofxUploadProgress').hide();
            $('#btnProcessarOfx').prop('disabled', false);
            Swal.fire('Erro', 'Erro na leitura do arquivo local.', 'error');
        };

        reader.readAsText(file, 'ISO-8859-1');
    });

    // 4. Atalho do modal de importação para abrir a lista de extratos já importados
    $('#linkAbrirExtratosImportadosModal').on('click', function () {
        $('#modalImportarOfx').modal('hide');
        setTimeout(() => {
            $('#modalExtratosImportadosOfx').modal('show');
        }, 350);
    });

    // 5. Carregar lista de extratos ao abrir o modal de extratos importados
    $('#modalExtratosImportadosOfx').on('show.bs.modal', function () {
        carregarExtratosOfxImportados($('#buscaExtratoImportadoInput').val());
    });

    // 6. Busca em tempo real na tabela de extratos importados
    $('#buscaExtratoImportadoInput').on('input', function () {
        renderizarTabelaExtratosOfx(cacheExtratosOfx, $(this).val());
    });

    // 7. Botão para atualizar lista de extratos
    $('#btnRecarregarExtratosOfx').on('click', function () {
        carregarExtratosOfxImportados($('#buscaExtratoImportadoInput').val());
    });

    // 8. Clique no botão "Continuar" para abrir a conciliação do extrato selecionado
    $(document).on('click', '.btn-abrir-ofx', function () {
        const id = $(this).data('id');
        if (id) {
            $('#modalExtratosImportadosOfx').modal('hide');
            window.location.href = `${base_url}/financial/conciliations/ofx/${id}?origem=ofx`;
        }
    });

    // 9. Clique duplo na linha da tabela para abrir o extrato
    $(document).on('dblclick', '.extrato-ofx-row', function () {
        const id = $(this).data('id');
        if (id) {
            $('#modalExtratosImportadosOfx').modal('hide');
            window.location.href = `${base_url}/financial/conciliations/ofx/${id}?origem=ofx`;
        }
    });
}

// Cache local de extratos importados
let cacheExtratosOfx = [];

/**
 * Busca e carrega a lista de extratos OFX já importados via API (exclui Open Finance)
 */
export async function carregarExtratosOfxImportados(filtro = '') {
    const tbody = $('#corpoExtratosImportadosOfx');
    tbody.html('<tr><td colspan="8" class="text-center text-muted py-4"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando extratos importados...</td></tr>');

    try {
        const resp = await api_get('/conciliacoes/ofx/lista');
        const listaBruta = resp.extratos || (Array.isArray(resp) ? resp : []);
        // Filtra para exibir exclusivamente arquivos OFX, ignorando sincronizações do Open Finance
        const listaOfx = listaBruta.filter(item => !((item.ARQUIVO || '').toLowerCase().includes('open finance')));
        cacheExtratosOfx = listaOfx;
        renderizarTabelaExtratosOfx(listaOfx, filtro);
    } catch (e) {
        console.error('Erro ao carregar extratos importados:', e);
        tbody.html('<tr><td colspan="8" class="text-center text-danger py-4"><i class="fas fa-exclamation-triangle mr-1"></i> Não foi possível carregar a lista de extratos importados.</td></tr>');
    }
}

/**
 * Renderiza a tabela de extratos OFX importados
 */
export function renderizarTabelaExtratosOfx(lista, filtro = '') {
    const tbody = $('#corpoExtratosImportadosOfx');
    tbody.empty();

    const termo = (filtro || '').toLowerCase().trim();

    const filtrados = lista.filter(item => {
        const arq = (item.ARQUIVO || '').toLowerCase();
        if (arq.includes('open finance')) return false;

        if (!termo) return true;
        const conta = (item.CONTA_NOME || '').toLowerCase();
        const banco = (item.BANCO || '').toLowerCase();
        const cod = (item.CODIGO || '').toString();
        const numConta = (item.CONTA || '').toLowerCase();
        return arq.includes(termo) || conta.includes(termo) || banco.includes(termo) || cod.includes(termo) || numConta.includes(termo);
    });

    $('#infoQtdExtratosImportados').text(`${filtrados.length} de ${lista.length} extrato(s) exibido(s)`);

    if (filtrados.length === 0) {
        tbody.html('<tr><td colspan="8" class="text-center text-muted py-4"><i class="fas fa-folder-open mr-1"></i> Nenhum extrato OFX encontrado com os filtros informados.</td></tr>');
        return;
    }

    filtrados.forEach(item => {
        const cod = item.CODIGO;
        const arq = item.ARQUIVO || 'extrato.ofx';
        const contaNome = item.CONTA_NOME || 'Conta Bancária';
        const bancoInfo = item.BANCO ? `Banco: ${item.BANCO}` : '';
        const agInfo = item.AGENCIA ? `Ag: ${item.AGENCIA}` : '';
        const ccInfo = item.CONTA ? `CC: ${item.CONTA}` : '';
        const detalhesConta = [bancoInfo, agInfo, ccInfo].filter(Boolean).join(' | ');

        const periodo = (item.DATA_INICIO_FMT && item.DATA_FINAL_FMT) ? 
            `${item.DATA_INICIO_FMT} a ${item.DATA_FINAL_FMT}` : 
            (item.DATA_INICIO_FMT || item.DATA_FINAL_FMT || '-');

        const dataImportacao = item.DATA_IMPORTACAO_FMT || '-';
        const totalLinhas = parseInt(item.TOTAL_LINHAS || 0, 10);
        const conciliadas = parseInt(item.LINHAS_CONCILIADAS || 0, 10);
        const pendentes = Math.max(0, totalLinhas - conciliadas);
        const pct = totalLinhas > 0 ? Math.round((conciliadas / totalLinhas) * 100) : 0;

        let badgeStatus = '';
        if (totalLinhas === 0) {
            badgeStatus = '<span class="badge badge-light border">Vazio</span>';
        } else if (pendentes === 0) {
            badgeStatus = '<span class="badge badge-success px-2 py-1"><i class="fas fa-check mr-1"></i>100% Conciliado</span>';
        } else if (conciliadas > 0) {
            badgeStatus = `<span class="badge badge-warning text-dark px-2 py-1"><i class="fas fa-clock mr-1"></i>Em Andamento (${pct}%)</span>`;
        } else {
            badgeStatus = '<span class="badge badge-info px-2 py-1"><i class="fas fa-hourglass-start mr-1"></i>Pendente (0%)</span>';
        }

        const tr = `
            <tr class="extrato-ofx-row" data-id="${cod}" style="cursor: pointer;" title="Clique duplo para continuar a conciliação do extrato OFX">
                <td class="text-center font-weight-bold text-muted" style="vertical-align: middle;">#${cod}</td>
                <td style="vertical-align: middle;">
                    <div class="font-weight-bold text-dark"><i class="fas fa-file-alt text-primary mr-1"></i> ${arq}</div>
                </td>
                <td style="vertical-align: middle;">
                    <div><strong>${contaNome}</strong></div>
                    ${detalhesConta ? `<small class="text-muted font-mono">${detalhesConta}</small>` : ''}
                </td>
                <td class="small font-mono" style="vertical-align: middle;">${periodo}</td>
                <td class="small font-mono" style="vertical-align: middle;">
                    <div class="font-weight-bold text-dark">${dataImportacao}</div>
                    <small class="text-muted d-block" style="font-size: 11px;"><i class="fas fa-upload mr-1 text-primary"></i>Importado</small>
                </td>
                <td style="vertical-align: middle;">
                    <div class="small">
                        <span class="font-weight-bold">${totalLinhas}</span> lançamentos
                        <div class="text-muted" style="font-size: 11px;">
                            <span class="text-success font-weight-bold">${conciliadas}</span> concil. • 
                            <span class="text-danger font-weight-bold">${pendentes}</span> pend.
                        </div>
                    </div>
                </td>
                <td class="text-center" style="vertical-align: middle;">${badgeStatus}</td>
                <td class="text-center" style="vertical-align: middle;">
                    <button type="button" class="btn btn-xs btn-primary btn-abrir-ofx font-weight-bold px-2 py-1" data-id="${cod}" title="Abrir conciliação deste extrato OFX">
                        <i class="fas fa-arrow-right mr-1"></i> Conciliar
                    </button>
                </td>
            </tr>
        `;
        tbody.append(tr);
    });
}
