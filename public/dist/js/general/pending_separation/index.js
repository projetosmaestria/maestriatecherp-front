import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_delete } from "../../helpers/api/delete.js";

let separacoesPendentes = [];
let separacaoAtiva = null;
let itensSeparacaoAtiva = [];

// Gerenciamento de fotos (idêntico à expedição)
let fotosExistentes = [];
let fotosAdicionar = [];
let fotosRemover = [];

$(document).ready(function () {
    carregarSeparacoesPendentes();
    configurarEventosFotos();
});

// 1. Carrega todas as separações pendentes (agrupadas por orçamento e sequência sem nota_id)
function carregarSeparacoesPendentes() {
    const tbody = $("#tbodySeparacoesPendentes");
    tbody.html('<tr><td colspan="7" class="text-center py-4 text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando separações pendentes...</td></tr>');

    api_get("/movimento_pro_orca/pendentes", {})
        .then((response) => {
            separacoesPendentes = (response && response.data) ? response.data : (Array.isArray(response) ? response : []);
            renderizarTabelaPendentes();
        })
        .catch((error) => {
            console.error("Erro ao carregar separações pendentes:", error);
            tbody.html('<tr><td colspan="7" class="text-center py-4 text-danger"><i class="fas fa-exclamation-triangle mr-1"></i> Erro ao carregar as separações pendentes.</td></tr>');
        });
}

function renderizarTabelaPendentes() {
    const tbody = $("#tbodySeparacoesPendentes");
    tbody.empty();

    if (separacoesPendentes.length === 0) {
        tbody.html('<tr><td colspan="7" class="text-center py-4 text-muted"><i class="fas fa-check-circle mr-1 text-success"></i> Nenhuma separação pendente de faturamento no momento.</td></tr>');
        return;
    }

    separacoesPendentes.forEach((sep, index) => {
        const orcamentoId = sep.orcamento_id;
        const sequencia = sep.sequencia;
        const dataReg = sep.data_registro ? moment(sep.data_registro).format("DD/MM/YYYY HH:mm") : "-";
        const cliente = sep.cliente_nome ? `${sep.cliente_codigo || ''} - ${sep.cliente_nome}` : "Cliente não informado";
        const vendedor = sep.vendedor_nome || "-";
        const totalItens = sep.total_itens || 0;

        const tr = `
            <tr class="cursor-pointer linha-separacao-pendente" data-index="${index}">
                <td class="text-center font-weight-bold text-primary">#${orcamentoId}</td>
                <td class="text-center">
                    <span class="badge badge-info px-2 py-1 font-weight-bold">Seq. ${sequencia}</span>
                </td>
                <td class="text-center text-muted small">${dataReg}</td>
                <td class="font-weight-bold text-dark">${cliente}</td>
                <td class="text-secondary">${vendedor}</td>
                <td class="text-center">
                    <span class="badge badge-secondary px-2 py-1">${totalItens} item(ns)</span>
                </td>
                <td class="text-center">
                    <button type="button" class="btn btn-outline-primary btn-sm btn-abrir-detalhes" data-index="${index}" title="Conferir e iniciar separação">
                        <i class="fas fa-search-plus mr-1"></i> Ver Itens
                    </button>
                </td>
            </tr>
        `;
        tbody.append(tr);
    });
}

// Botão de atualizar lista
$(document).on("click", "#btnRecarregarLista", function () {
    carregarSeparacoesPendentes();
});

// Clique na linha para abrir o modal listando produtos com código e descrição
$(document).on("click", ".linha-separacao-pendente, .btn-abrir-detalhes", function (e) {
    const index = $(this).data("index");
    const sep = separacoesPendentes[index];
    if (!sep) return;

    separacaoAtiva = sep;
    abrirModalProdutosSeparacao(sep);
});

// Modal de listagem inicial de produtos
function abrirModalProdutosSeparacao(sep) {
    $("#modalOrcamentoNumero").text(`Pedido / Orçamento #${sep.orcamento_id}`);
    $("#modalSequenciaNumero").text(`Sequência ${sep.sequencia}`);

    const tbody = $("#tbodyModalProdutos");
    tbody.html('<tr><td colspan="4" class="text-center py-3 text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Buscando produtos da separação...</td></tr>');

    $("#modalProdutosSeparacao").modal("show");

    api_get(`/movimento_pro_orca/itens/${sep.orcamento_id}/${sep.sequencia}`, {})
        .then((itens) => {
            itensSeparacaoAtiva = Array.isArray(itens) ? itens : [];
            tbody.empty();

            if (itensSeparacaoAtiva.length === 0) {
                tbody.html('<tr><td colspan="4" class="text-center py-3 text-muted">Nenhum produto encontrado nesta sequência.</td></tr>');
                return;
            }

            itensSeparacaoAtiva.forEach((item) => {
                const prodCodigo = item.produto_codigo || item.pro_orca_id || "-";
                const prodDescricao = item.produto_descricao || "Produto sem descrição";
                const qtdOrcada = parseFloat(item.quantidade_orcada || 0);
                const qtdSep = parseFloat(item.qtde_separada || 0);

                const row = `
                    <tr>
                        <td class="text-center font-weight-bold text-dark">${prodCodigo}</td>
                        <td>${prodDescricao}</td>
                        <td class="text-center font-weight-bold">${qtdOrcada}</td>
                        <td class="text-center font-weight-bold text-primary">${qtdSep}</td>
                    </tr>
                `;
                tbody.append(row);
            });
        })
        .catch((error) => {
            console.error("Erro ao obter itens do modal:", error);
            tbody.html('<tr><td colspan="4" class="text-center py-3 text-danger">Erro ao carregar produtos.</td></tr>');
        });
}

// Ao clicar em "Iniciar Separação", fecha o modal e abre a tela de conferência e fotos
$(document).on("click", "#btnIniciarSeparacaoModal", function () {
    if (!separacaoAtiva || itensSeparacaoAtiva.length === 0) {
        Swal.fire({
            title: "Atenção",
            text: "Não há itens para iniciar a separação nesta sequência.",
            icon: "warning"
        });
        return;
    }

    $("#modalProdutosSeparacao").modal("hide");
    exibirTelaConferenciaEFotos(separacaoAtiva, itensSeparacaoAtiva);
});

// Alterna da lista para a tela de conferência
function exibirTelaConferenciaEFotos(sep, itens) {
    $("#cardListaPendentes").addClass("d-none");
    $("#cardConferenciaSeparacao").removeClass("d-none");

    $("#badgeDetalheOrcamento").text(`Orçamento #${sep.orcamento_id}`);
    $("#badgeDetalheSequencia").text(`Sequência ${sep.sequencia}`);
    $("#detalheClienteInfo").text(sep.cliente_nome ? `${sep.cliente_codigo || ''} - ${sep.cliente_nome}` : "Cliente não informado");
    $("#detalhePedidoInfo").text(`Vendedor: ${sep.vendedor_nome || '-'} | ID Interna: ${sep.id_interna || '-'}`);
    $("#detalheSeqNumero").text(sep.sequencia);
    $("#detalheDataRegistro").text(sep.data_registro ? moment(sep.data_registro).format("DD/MM/YYYY HH:mm") : "-");

    renderizarTabelaConferencia(itens);
    carregarFotosSeparacao(sep.orcamento_id, sep.sequencia);
}

// Botão voltar para a lista
$(document).on("click", "#btnVoltarLista", function () {
    $("#cardConferenciaSeparacao").addClass("d-none");
    $("#cardListaPendentes").removeClass("d-none");
    carregarSeparacoesPendentes();
});

// Renderiza produtos na tela com o campo de quantidade efetiva (menor ou igual que qtde_separada)
function renderizarTabelaConferencia(itens) {
    const tbody = $("#tbodyItensConferencia");
    tbody.empty();

    itens.forEach((item, index) => {
        const prodCodigo = item.produto_codigo || item.pro_orca_id || "-";
        const prodDescricao = item.produto_descricao || "Produto sem descrição";
        const unidade = item.unidade || "UN";
        const qtdSep = parseFloat(item.qtde_separada || 0);

        // Se já tiver qtde_separada_efetiva salva e > 0, inicializa com ela, senão com qtdSep
        const qtdEfetivaSalva = parseFloat(item.qtde_separada_efetiva || 0);
        const valorInicial = (qtdEfetivaSalva > 0) ? qtdEfetivaSalva : qtdSep;

        const row = `
            <tr data-movimento-id="${item.movimento_id}" data-max="${qtdSep}">
                <td class="text-center font-weight-bold text-dark align-middle">${prodCodigo}</td>
                <td class="align-middle">
                    <strong>${prodDescricao}</strong>
                </td>
                <td class="text-center align-middle">${unidade}</td>
                <td class="text-center align-middle font-weight-bold text-primary" style="font-size: 1.1rem;">
                    ${qtdSep}
                </td>
                <td class="text-center align-middle">
                    <div class="input-group" style="max-width: 220px; margin: 0 auto;">
                        <input type="number" 
                               step="0.0001" 
                               min="0" 
                               max="${qtdSep}" 
                               class="form-control text-center font-weight-bold input-qtde-efetiva" 
                               value="${valorInicial}" 
                               data-max="${qtdSep}" 
                               data-movimento-id="${item.movimento_id}">
                        <div class="input-group-append">
                            <span class="input-group-text small">Máx: ${qtdSep}</span>
                        </div>
                    </div>
                    <small class="text-muted d-block mt-1">Nunca pode ser maior que ${qtdSep}</small>
                </td>
            </tr>
        `;
        tbody.append(row);
    });
}

// Validação em tempo real do campo de quantidade separada efetiva
$(document).on("input change", ".input-qtde-efetiva", function () {
    const max = parseFloat($(this).data("max")) || 0;
    let digitado = parseFloat($(this).val());

    if (isNaN(digitado) || digitado < 0) {
        $(this).val(0);
        digitado = 0;
    }

    if (digitado > max) {
        $(this).val(max);
        Swal.fire({
            title: "Quantidade Inválida",
            text: `A quantidade separada efetiva não pode ser maior que ${max}.`,
            icon: "warning",
            timer: 2000,
            showConfirmButton: false
        });
    }
});

// Salvar quantidades efetivas no banco de dados (movimento_pro_orca)
$(document).on("click", "#btnSalvarQtdeEfetiva", function () {
    if (!separacaoAtiva) return;

    let itensPayload = [];
    let erroValidacao = false;

    $(".input-qtde-efetiva").each(function () {
        const movId = $(this).data("movimento-id");
        const max = parseFloat($(this).data("max")) || 0;
        const val = parseFloat($(this).val()) || 0;

        if (val > max) {
            erroValidacao = true;
        }

        itensPayload.push({
            movimento_id: movId,
            qtde_separada_efetiva: val
        });
    });

    if (erroValidacao) {
        Swal.fire({
            title: "Atenção",
            text: "Há produtos com quantidade informada maior do que a quantidade separada original!",
            icon: "error"
        });
        return;
    }

    const payload = {
        orcamento_id: separacaoAtiva.orcamento_id,
        sequencia: separacaoAtiva.sequencia,
        itens: itensPayload
    };

    const btn = $("#btnSalvarQtdeEfetiva");
    btn.prop("disabled", true).html('<i class="fas fa-spinner fa-spin mr-1"></i> Salvando...');

    api_post("/movimento_pro_orca/separacao-efetiva", JSON.stringify(payload))
        .then((resp) => {
            Swal.fire({
                title: "Sucesso!",
                text: "Quantidades efetivas gravadas com sucesso no movimento de separação.",
                icon: "success",
                timer: 2500,
                showConfirmButton: false
            });

            // Atualiza os dados locais dos itens
            itensPayload.forEach(pItem => {
                const itemLocal = itensSeparacaoAtiva.find(i => i.movimento_id === pItem.movimento_id);
                if (itemLocal) itemLocal.qtde_separada_efetiva = pItem.qtde_separada_efetiva;
            });
        })
        .catch((err) => {
            console.error("Erro ao salvar quantidades efetivas:", err);
            Swal.fire({
                title: "Erro ao Salvar",
                text: err.message || "Ocorreu um erro ao salvar as quantidades efetivas.",
                icon: "error"
            });
        })
        .finally(() => {
            btn.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar Quantidades Efetivas');
        });
});

// ==========================================
// SEÇÃO DE FOTOS DA SEPARAÇÃO (IDÊNTICO À EXPEDIÇÃO)
// ==========================================

function carregarFotosSeparacao(orcamentoId, sequencia) {
    fotosExistentes = [];
    fotosAdicionar = [];
    fotosRemover = [];

    const container = $("#containerFotosPreview");
    container.html('<div class="col-12 text-center py-3 text-muted"><i class="fas fa-spinner fa-spin mr-1"></i> Carregando fotos da separação...</div>');

    api_get(`/fotos_separacao?orcamento_id=${orcamentoId}&sequencia=${sequencia}`)
        .then((resp) => {
            fotosExistentes = (resp && resp.data && Array.isArray(resp.data)) ? resp.data : [];
            renderizarContainerFotos();
        })
        .catch((err) => {
            console.error("Erro ao buscar fotos de separação:", err);
            container.html('<div class="col-12 text-center py-3 text-muted">Nenhuma foto salva para esta separação.</div>');
        });
}

function renderizarContainerFotos() {
    const container = $("#containerFotosPreview");
    container.empty();

    const todasFotos = [
        ...fotosExistentes.map(f => ({ ...f, tipo: "existente" })),
        ...fotosAdicionar.map((f, idx) => ({ ...f, tipo: "nova", indexNovo: idx }))
    ];

    if (todasFotos.length === 0) {
        container.html('<div class="col-12 text-center py-3 text-muted">Nenhuma foto cadastrada. Adicione fotos usando o botão acima.</div>');
        return;
    }

    todasFotos.forEach((foto) => {
        const col = document.createElement("div");
        col.className = "col-md-3 col-sm-4 col-6 mb-3";

        const badgeStatus = foto.tipo === "existente"
            ? '<small class="text-success d-block"><i class="fas fa-check-circle mr-1"></i>Salva no servidor</small>'
            : '<small class="text-warning font-weight-bold d-block"><i class="fas fa-clock mr-1"></i>Aguardando salvar</small>';

        col.innerHTML = `
            <div class="card h-100 shadow-sm border">
                <div class="foto-card-thumb">
                    <img src="${foto.imagem_base64 || ''}" class="btn-visualizar-foto" alt="${foto.nome_arquivo || ''}">
                    <button type="button" class="btn btn-danger btn-sm btn-del-foto" data-tipo="${foto.tipo}" data-codigo="${foto.codigo || ''}" data-index="${foto.indexNovo || ''}" title="Remover Foto">
                        <i class="fas fa-trash-alt"></i>
                    </button>
                </div>
                <div class="card-body p-2">
                    <small class="text-truncate d-block font-weight-bold text-dark" title="${foto.nome_arquivo || ''}">
                        ${foto.nome_arquivo || 'foto'}
                    </small>
                    ${badgeStatus}
                </div>
            </div>
        `;
        container.append(col);
    });
}

// Configuração dos eventos de upload, drag/drop e visualização
function configurarEventosFotos() {
    const dropArea = document.getElementById("dropAreaFotos");
    const inputFotos = document.getElementById("inputFotosSeparacao");
    const btnAdicionar = document.getElementById("btnAdicionarFotos");

    if (btnAdicionar && inputFotos) {
        btnAdicionar.addEventListener("click", () => inputFotos.click());
    }

    if (dropArea && inputFotos) {
        dropArea.addEventListener("click", () => inputFotos.click());

        ["dragenter", "dragover", "dragleave", "drop"].forEach(eventName => {
            dropArea.addEventListener(eventName, (e) => {
                e.preventDefault();
                e.stopPropagation();
            }, false);
        });

        ["dragenter", "dragover"].forEach(eventName => {
            dropArea.addEventListener(eventName, () => {
                dropArea.classList.add("border-primary");
                dropArea.style.backgroundColor = "#eef5fc";
            }, false);
        });

        ["dragleave", "drop"].forEach(eventName => {
            dropArea.addEventListener(eventName, () => {
                dropArea.classList.remove("border-primary");
                dropArea.style.backgroundColor = "#fafbfc";
            }, false);
        });

        dropArea.addEventListener("drop", (e) => {
            const files = e.dataTransfer.files;
            processarArquivosFotos(files);
        });

        inputFotos.addEventListener("change", (e) => {
            processarArquivosFotos(e.target.files);
        });
    }
}

function processarArquivosFotos(files) {
    if (!files || files.length === 0) return;

    Array.from(files).forEach((file) => {
        if (!file.type.match("image.*")) {
            Swal.fire({
                title: "Arquivo Inválido",
                text: "Por favor, selecione apenas arquivos de imagem.",
                icon: "warning"
            });
            return;
        }

        const reader = new FileReader();
        reader.onload = function (e) {
            const base64 = e.target.result;
            const timestamp = Date.now();
            const random = Math.random().toString(36).substring(2, 7);
            const ext = (file.name.split(".").pop() || "jpg").toLowerCase();
            const orcId = separacaoAtiva ? separacaoAtiva.orcamento_id : "0";
            const seq = separacaoAtiva ? separacaoAtiva.sequencia : "1";
            const nomeUnico = `separacao_${orcId}_seq${seq}_${timestamp}_${random}.${ext}`;

            // Pega o id do primeiro registro de movimento_pro_orca desta separação
            const primeiroMovId = (itensSeparacaoAtiva.length > 0) ? itensSeparacaoAtiva[0].movimento_id : 0;

            fotosAdicionar.push({
                orcamento_id: orcId,
                sequencia: seq,
                movimento_pro_orca_id: primeiroMovId,
                nome_arquivo: nomeUnico,
                imagem_base64: base64
            });

            renderizarContainerFotos();
        };
        reader.readAsDataURL(file);
    });
}

// Remover foto
$(document).on("click", ".btn-del-foto", function () {
    const tipo = $(this).data("tipo");

    if (tipo === "existente") {
        const codigo = $(this).data("codigo");
        Swal.fire({
            title: "Remover Foto?",
            text: "A foto será excluída ao confirmar as alterações.",
            icon: "warning",
            showCancelButton: true,
            confirmButtonText: "Sim, remover",
            cancelButtonText: "Cancelar"
        }).then((result) => {
            if (result.isConfirmed) {
                fotosRemover.push(codigo);
                fotosExistentes = fotosExistentes.filter(f => f.codigo != codigo);
                renderizarContainerFotos();
            }
        });
    } else {
        const index = $(this).data("index");
        fotosAdicionar.splice(index, 1);
        renderizarContainerFotos();
    }
});

// Salvar alterações de fotos
$(document).on("click", "#btnSalvarFotosSeparacao", async function () {
    if (!separacaoAtiva) return;

    if (fotosAdicionar.length === 0 && fotosRemover.length === 0) {
        Swal.fire({
            title: "Nenhuma Alteração",
            text: "Nenhuma foto nova foi adicionada ou excluída.",
            icon: "info"
        });
        return;
    }

    Swal.fire({
        title: "Salvando fotos...",
        html: "Por favor, aguarde o envio das imagens.",
        allowOutsideClick: false,
        didOpen: () => { Swal.showLoading(); }
    });

    try {
        // 1. Enviar fotos novas
        if (fotosAdicionar.length > 0) {
            await api_post("/fotos_separacao", JSON.stringify(fotosAdicionar));
        }

        // 2. Excluir fotos marcadas
        for (const codigo of fotosRemover) {
            await api_delete(`/fotos_separacao/${codigo}`);
        }

        Swal.fire({
            title: "Sucesso!",
            text: "Fotos da separação salvas com sucesso!",
            icon: "success"
        });

        // Recarrega as fotos do servidor
        carregarFotosSeparacao(separacaoAtiva.orcamento_id, separacaoAtiva.sequencia);
    } catch (err) {
        console.error("Erro ao salvar fotos:", err);
        Swal.fire({
            title: "Erro ao Salvar Fotos",
            text: err.message || "Ocorreu um erro ao gravar as fotos no servidor.",
            icon: "error"
        });
    }
});

// Visualizador de foto em tamanho grande
$(document).on("click", ".btn-visualizar-foto", function () {
    const src = $(this).attr("src");
    if (!src) return;

    $("#imgFullSeparacao").attr("src", src);
    $("#imgViewerSeparacao").fadeIn(200).css("display", "flex");
});

$(document).on("click", "#closeViewerSeparacao, #imgViewerSeparacao", function (e) {
    if (e.target.id === "imgViewerSeparacao" || e.target.id === "closeViewerSeparacao") {
        $("#imgViewerSeparacao").fadeOut(200);
    }
});
