import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";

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

                const response = await api_post('/conciliacoes/importar_ofx', payload);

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
                        window.location.href = `${base_url}/financial/conciliations/ofx/${extratoId}`;
                    }, 1200);
                } else {
                    Swal.fire('Erro na Importação', response.message || 'Erro ao importar arquivo OFX.', 'error');
                }
            } catch (err) {
                console.error('Erro ao processar importação OFX:', err);
                const isDuplicado = err.status === 409 || (err.response && err.response.duplicado);
                if (isDuplicado) {
                    // Reseta o input do arquivo para que o usuário escolha outro arquivo
                    $('#ofxFileInput').val('');
                    $('#ofxFileLabel').text('Selecione o arquivo .ofx...');
                    $('#btnProcessarOfx').prop('disabled', true);

                    Swal.fire({
                        icon: 'warning',
                        title: 'Arquivo OFX Já Importado!',
                        html: `
                            <p class="mb-2">${err.message || 'Este arquivo OFX já foi importado anteriormente no sistema.'}</p>
                            <p class="text-danger font-weight-bold mb-0">Por favor, utilize outro arquivo OFX para continuar.</p>
                        `,
                        confirmButtonText: 'Entendido'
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
}
