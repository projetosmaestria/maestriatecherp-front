import { inicializarGrid, TIPOS_CONTA } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { avisarErroApi } from "../../helpers/api/requisicao.js";

const CHAVE_STORAGE = "filtros_contas_movimento";

let dataTable = null;
let temporizadorBusca = null;

function enableLocalhostWebchat() {
    if (window.location.hostname !== "xkeysti.com.br" && !window.location.hostname.endsWith(".xkeysti.com.br")) {
        const iframe = document.getElementById("h-widget-iframe");
        if (iframe && iframe.src && !iframe.src.includes("testMode=")) {
            const separator = iframe.src.includes("?") ? "&" : "?";
            iframe.src = iframe.src + separator + "testMode=1";
        }
    }
}

function openWebchat() {
    const wrapper = document.getElementById("webchatFloatingWrapper");
    const minBar = document.getElementById("webchatMinimizedBar");

    if (minBar) minBar.style.display = "none";
    enableLocalhostWebchat();
    if (wrapper) wrapper.style.display = "flex";
}

function minimizeWebchat() {
    const wrapper = document.getElementById("webchatFloatingWrapper");
    const minBar = document.getElementById("webchatMinimizedBar");

    if (wrapper) wrapper.style.display = "none";
    if (minBar) minBar.style.display = "flex";
}

function closeWebchat() {
    const wrapper = document.getElementById("webchatFloatingWrapper");
    const minBar = document.getElementById("webchatMinimizedBar");

    if (wrapper) wrapper.style.display = "none";
    if (minBar) minBar.style.display = "none";
}

let isVerificandoOpenFinance = false;
let pendingVerificacaoOpenFinance = false;
// Empresas com o Open Finance liberado: a grid só mostra o botão Open Finance nas contas delas
const filiaisOpenFinance = new Set();

async function verificarOpenFinance() {
    if (isVerificandoOpenFinance) {
        pendingVerificacaoOpenFinance = true;
        return;
    }
    isVerificandoOpenFinance = true;

    try {
        const container = $("#openFinanceAlertContainer");
        const resEmpresas = await api_get("/empresa/", { limit: 100, situacao: "A" });
        const empresas = (resEmpresas && resEmpresas.data) ? resEmpresas.data : [];

        if (!empresas.length) {
            container.empty();
            return;
        }

        const empresasAtivas = [];
        const empresasInativas = [];

        for (const emp of empresas) {
            const cnpj = (emp.cnpj || "").trim();
            if (!cnpj) continue;

            try {
                const formData = new FormData();
                formData.append("documento", cnpj);
                formData.append("produto", "SAX - OpenFinance");

                const response = await fetch("https://app.xkeysti.com.br/api/v1/login", {
                    method: "POST",
                    body: formData
                });

                if (!response.ok) continue;

                const resJson = await response.json();

                if (resJson.codigo === 0 && !resJson.erro && resJson.status === true) {
                    empresasAtivas.push({ empresa: emp, resultado: resJson });
                } else if (resJson.codigo === 1) {
                    empresasInativas.push(emp);
                }
            } catch (errEmpresa) {
                console.error("Erro ao verificar Open Finance para empresa:", emp, errEmpresa);
            }
        }

        // Atualiza as empresas liberadas e redesenha a grid se algo mudou (a verificação termina depois da 1ª carga)
        const liberadas = empresasAtivas.map((item) => String(item.empresa.codigo));
        const mudou = liberadas.length !== filiaisOpenFinance.size || liberadas.some((codigo) => !filiaisOpenFinance.has(codigo));
        if (mudou) {
            filiaisOpenFinance.clear();
            liberadas.forEach((codigo) => filiaisOpenFinance.add(codigo));
            if (dataTable) dataTable.ajax.reload(null, false);
        }

        let alertsHtml = "";

        for (const item of empresasAtivas) {
            const emp = item.empresa;
            const resJson = item.resultado;
            const moduloOF = (resJson.modulos || []).find(m => m.nome === "OpenFinance") || resJson.modulos?.[0];
            const usuarios = moduloOF ? parseInt(moduloOF.usuarios, 10) : 0;

            const filialCodigo = emp.codigo;
            const resContas = await api_get("/contas_movimento/", { filial: filialCodigo, limit: -1 });
            const contas = (resContas && resContas.data) ? resContas.data : [];

            const contasHabilitadas = contas.filter(c => {
                return c.open_finance === true || c.open_finance === 1 || c.open_finance === "1" || c.open_finance === "S";
            }).length;

            if (contasHabilitadas < usuarios) {
                const vagasRestantes = usuarios - contasHabilitadas;
                const nomeEmpresa = emp.nome_fantasia || emp.razao_social || ("Empresa " + emp.codigo);
                const textoContas = vagasRestantes === 1 ? "1 conta" : `${vagasRestantes} contas`;
                alertsHtml += `
                    <div class="alert alert-info alert-dismissible fade show shadow-sm mb-3" role="alert" style="border-left: 5px solid #17a2b8; background-color: #d1ecf1; color: #0c5460;">
                        <i class="fas fa-info-circle mr-2"></i>
                        <span>A empresa <strong>${nomeEmpresa}</strong> ainda pode habilitar ${textoContas} para o Open Finance. Clique no botão <i class="fas fa-university"></i> ao lado de Editar, na conta bancária, para habilitar.</span>
                        <button type="button" class="close" data-dismiss="alert" aria-label="Close" style="color: #0c5460;">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                `;
            }
        }

        if (empresasInativas.length > 0) {
            if (empresasAtivas.length > 0) {
                const nomes = empresasInativas.map(e => e.nome_fantasia || e.razao_social || ("Empresa " + e.codigo));
                let textoEmpresas;
                if (nomes.length === 1) {
                    textoEmpresas = `<strong>${nomes[0]}</strong>`;
                } else {
                    const ultimoNome = nomes.pop();
                    textoEmpresas = `<strong>${nomes.join(", ")} e ${ultimoNome}</strong>`;
                }

                alertsHtml += `
                    <div class="alert alert-success alert-dismissible fade show shadow-sm mb-3" role="alert" style="border-left: 5px solid #28a745; background-color: #d4edda; color: #155724;">
                        <i class="fas fa-bullhorn mr-2"></i>
                        <span>Identificamos que a empresa ${textoEmpresas} ainda não possui o Open Finance ativo no sistema. <a href="javascript:void(0);" class="btn-open-webchat-alert alert-link font-weight-bold" style="color: #0f5132; text-decoration: underline;">Clique aqui para saber mais</a>.</span>
                        <button type="button" class="close" data-dismiss="alert" aria-label="Close" style="color: #155724;">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                `;
            } else {
                alertsHtml += `
                    <div class="alert alert-success alert-dismissible fade show shadow-sm mb-3" role="alert" style="border-left: 5px solid #28a745; background-color: #d4edda; color: #155724;">
                        <i class="fas fa-bullhorn mr-2"></i>
                        <span>A Xkey está com novidade: agora você pode ter o Open Finance no seu sistema e ter um controle financeiro automatizado. <a href="javascript:void(0);" class="btn-open-webchat-alert alert-link font-weight-bold" style="color: #0f5132; text-decoration: underline;">Clique aqui para saber mais</a>.</span>
                        <button type="button" class="close" data-dismiss="alert" aria-label="Close" style="color: #155724;">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                `;
            }
        }

        container.html(alertsHtml);
    } catch (err) {
        console.error("Erro ao verificar Open Finance das empresas:", err);
    } finally {
        isVerificandoOpenFinance = false;
        if (pendingVerificacaoOpenFinance) {
            pendingVerificacaoOpenFinance = false;
            verificarOpenFinance();
        }
    }
}

function lerFiltros() {
    return {
        texto: ($("#filtro_texto").val() || "").trim(),
        filial: $("#filtro_filial").val() || "",
        tipo_conta: $("#filtro_tipo_conta").val() || "",
        ativo: $("#filtro_ativo").val() || ""
    };
}

function salvarFiltros(filtros) {
    try {
        sessionStorage.setItem(CHAVE_STORAGE, JSON.stringify(filtros));
    } catch (e) {}
}

function restaurarFiltros() {
    try {
        const salvos = sessionStorage.getItem(CHAVE_STORAGE);
        if (!salvos) return;
        const f = JSON.parse(salvos);
        if (f.texto !== undefined) $("#filtro_texto").val(f.texto);
        if (f.filial !== undefined) $("#filtro_filial").val(f.filial);
        if (f.tipo_conta !== undefined) $("#filtro_tipo_conta").val(f.tipo_conta);
        if (f.ativo !== undefined) $("#filtro_ativo").val(f.ativo);
    } catch (e) {}
}

function atualizarResumo(total, filtros) {
    const badges = [];

    if (filtros.texto) {
        badges.push(`<span>Busca: <strong>"${filtros.texto}"</strong></span>`);
    }

    if (filtros.filial) {
        const filialNome = $("#filtro_filial option:selected").text();
        badges.push(`<span>Filial: <strong>${filialNome}</strong></span>`);
    }

    if (filtros.tipo_conta) {
        const tipoNome = TIPOS_CONTA[filtros.tipo_conta] || filtros.tipo_conta;
        badges.push(`<span>Tipo: <strong>${tipoNome}</strong></span>`);
    }

    if (filtros.ativo === "S") {
        badges.push(`<span>Situação: <strong>Ativas</strong></span>`);
    } else if (filtros.ativo === "N") {
        badges.push(`<span>Situação: <strong>Inativas</strong></span>`);
    }

    const totalTxt = total === 1 ? "1 conta movimento encontrada" : `${total.toLocaleString("pt-BR")} contas movimento encontradas`;
    const resumoHtml = `
        <div class="d-flex align-items-center justify-content-between flex-wrap">
            <span class="text-muted font-weight-bold">${totalTxt}</span>
            <div class="tela-resumo-filtros">${badges.join(" ")}</div>
        </div>
    `;

    $("#resumo_filtros").html(resumoHtml);
}

function recarregarGrid() {
    if (!dataTable) return;
    salvarFiltros(lerFiltros());
    dataTable.ajax.reload();
}

function carregarFiliaisFiltro() {
    api_get("/empresa/", { limit: 100, situacao: "A" }).then((response) => {
        const filialSelect = document.getElementById("filtro_filial");
        if (filialSelect && response && response.data) {
            filialSelect.innerHTML = '<option value="">Todas</option>';
            response.data.forEach((empresa) => {
                const option = document.createElement("option");
                option.value = empresa.codigo;
                option.textContent = empresa.codigo + " - " + (empresa.nome_reduz || empresa.nome_fantasia || empresa.razao_social);
                filialSelect.appendChild(option);
            });

            // Restaura a filial salva após popular o select
            const salvos = sessionStorage.getItem(CHAVE_STORAGE);
            if (salvos) {
                try {
                    const f = JSON.parse(salvos);
                    if (f.filial) $("#filtro_filial").val(f.filial);
                } catch (e) {}
            }
        }
    }).catch((err) => {
        console.error("Erro ao carregar empresas para o filtro:", err);
    });
}

$(document).ready(function() {
    restaurarFiltros();

    dataTable = inicializarGrid("#datatable-list-movement_accounts", lerFiltros, atualizarResumo, () => filiaisOpenFinance);

    carregarFiliaisFiltro();

    // Eventos dos filtros
    $("#filtro_texto").on("input", function() {
        clearTimeout(temporizadorBusca);
        temporizadorBusca = setTimeout(recarregarGrid, 400);
    });

    $("#filtro_filial, #filtro_tipo_conta, #filtro_ativo").on("change", function() {
        recarregarGrid();
    });

    $("#btnLimparFiltros").on("click", function() {
        $("#filtro_texto").val("");
        $("#filtro_filial").val("");
        $("#filtro_tipo_conta").val("");
        $("#filtro_ativo").val("S");
        try {
            sessionStorage.removeItem(CHAVE_STORAGE);
        } catch (e) {}
        recarregarGrid();
    });

    // Webchat
    $("#btnMinimizeWebchat").on("click", minimizeWebchat);
    $("#btnCloseWebchat").on("click", closeWebchat);
    $("#webchatMinimizedBar").on("click", function(e) {
        if (!$(e.target).closest("#btnCloseMinimizedBar").length) {
            openWebchat();
        }
    });
    $("#btnCloseMinimizedBar").on("click", function(e) {
        e.stopPropagation();
        closeWebchat();
    });

    $(document).on("click", ".btn-open-webchat-alert", function(e) {
        e.preventDefault();
        openWebchat();
    });

    // Open Finance
    let contaConectandoCodigo = null;
    let contaConectandoAccountHash = null;
    let openfinanceIdCapturado = null;

    function abrirConectorOpenFinance(url, codigoConta, accountHash, openfinanceId) {
        if (!url) return;
        contaConectandoCodigo = codigoConta;
        contaConectandoAccountHash = accountHash || null;
        openfinanceIdCapturado = openfinanceId || null;

        const modal = $("#modalOpenFinanceConnector");
        const iframe = $("#iframeOpenFinance");
        const loader = $("#openFinanceLoadingFrame");

        loader.show();
        iframe.off("load").on("load", function() {
            loader.fadeOut(200);
        });

        iframe.attr("src", url);
        modal.modal("show");
    }

    $(document).on("click", ".btn-open-finance", async function(e) {
        e.preventDefault();
        const codigoConta = $(this).data("codigo");
        const tipoConta = $(this).data("tipo");
        const isOpenFinance = $(this).data("open-finance");

        if (!codigoConta) return;

        if (isOpenFinance == "1" || isOpenFinance === true) {
            if (typeof Swal !== "undefined") {
                Swal.fire({
                    icon: "info",
                    title: "Atenção",
                    text: "Esta conta já está habilitada no Open Finance."
                });
            } else if (typeof toastr !== "undefined") {
                toastr.info("Esta conta já está ativa no Open Finance.");
            }
            return;
        }

        if (tipoConta && tipoConta !== "B") {
            if (typeof Swal !== "undefined") {
                Swal.fire({
                    icon: "warning",
                    title: "Atenção",
                    text: "Apenas contas de movimento do tipo Bancária (B) podem ser habilitadas no Open Finance."
                });
            } else if (typeof toastr !== "undefined") {
                toastr.warning("Apenas contas de movimento do tipo Bancária (B) podem ser habilitadas no Open Finance.");
            }
            return;
        }

        try {
            if (typeof Swal !== "undefined") {
                Swal.fire({
                    title: "Conectando ao Open Finance",
                    text: "Aguarde enquanto registramos os dados e geramos o conector...",
                    allowOutsideClick: false,
                    didOpen: () => {
                        Swal.showLoading();
                    }
                });
            }

            const response = await api_post("/contas_movimento/" + codigoConta + "/open_finance", JSON.stringify({}));

            if (typeof Swal !== "undefined") {
                Swal.close();
            }

            if (response && response.openfinanceLink) {
                abrirConectorOpenFinance(
                    response.openfinanceLink,
                    codigoConta,
                    response.accountHash || (response.account && response.account.accountHash),
                    response.openfinanceId || (response.account && response.account.openfinanceId)
                );
            } else {
                if (typeof Swal !== "undefined") {
                    Swal.fire({
                        icon: "info",
                        title: "Open Finance",
                        text: response.message || "A conta foi cadastrada no Open Finance."
                    });
                } else if (typeof toastr !== "undefined") {
                    toastr.info(response.message || "A conta foi cadastrada no Open Finance.");
                }
            }
        } catch (error) {
            console.error("Erro ao processar Open Finance:", error);
            // A API confere a permissão Alterar (122.03) e devolve o caminho para liberar
            if (error.status === 403) {
                avisarErroApi({ status: 403, mensagem: error.message }, "Open Finance");
                return;
            }
            let msg = error.response?.message || error.message || "Não foi possível conectar com o serviço do Open Finance.";
            if (typeof msg === "string" && (msg.trim().startsWith("<") || msg.includes("<html"))) {
                msg = "Não foi possível conectar com o serviço da TecnoSpeed (HTTP 403 Forbidden). Verifique a liberação de IP na whitelist da TecnoSpeed.";
            }
            if (typeof Swal !== "undefined") {
                Swal.fire({
                    icon: "error",
                    title: "Erro Open Finance",
                    text: msg
                });
            } else if (typeof toastr !== "undefined") {
                toastr.error(msg);
            }
        }
    });

    $("#modalOpenFinanceConnector").on("hidden.bs.modal", function() {
        $("#iframeOpenFinance").attr("src", "");
        $("#openFinanceLoadingFrame").show();
        contaConectandoCodigo = null;
        contaConectandoAccountHash = null;
        openfinanceIdCapturado = null;
    });

    $("#btnConcluirOpenFinance").on("click", async function(e) {
        e.preventDefault();
        if (!contaConectandoCodigo) {
            $("#modalOpenFinanceConnector").modal("hide");
            return;
        }

        const codigoParaAtualizar = contaConectandoCodigo;
        const accountHashParaConfirmar = contaConectandoAccountHash;
        const openfinanceIdParaConfirmar = openfinanceIdCapturado;

        try {
            if (typeof Swal !== "undefined") {
                Swal.fire({
                    title: "Verificando Habilitação",
                    text: "Consultando status do Open Finance junto ao provedor bancário...",
                    allowOutsideClick: false,
                    didOpen: () => {
                        Swal.showLoading();
                    }
                });
            }

            const responseConfirm = await api_post("/contas_movimento/" + codigoParaAtualizar + "/confirmar_open_finance", JSON.stringify({
                accountHash: accountHashParaConfirmar,
                openfinanceId: openfinanceIdParaConfirmar
            }));

            contaConectandoCodigo = null;
            contaConectandoAccountHash = null;
            openfinanceIdCapturado = null;
            $("#modalOpenFinanceConnector").modal("hide");

            if (typeof Swal !== "undefined") {
                Swal.fire({
                    icon: "success",
                    title: "Open Finance Habilitado",
                    text: responseConfirm.message || "A conta foi ativada com sucesso para o Open Finance!",
                    timer: 2500,
                    showConfirmButton: false
                });
            } else if (typeof toastr !== "undefined") {
                toastr.success(responseConfirm.message || "Conta ativada com sucesso para o Open Finance!");
            }

            recarregarGrid();
            verificarOpenFinance();
        } catch (errConfirm) {
            console.error("Erro ao confirmar Open Finance:", errConfirm);
            if (errConfirm.status === 403) {
                $("#modalOpenFinanceConnector").modal("hide");
                avisarErroApi({ status: 403, mensagem: errConfirm.message }, "Open Finance");
                return;
            }
            let msg = errConfirm.response?.message || errConfirm.message || "A habilitação do Open Finance não foi concluída. Conclua a autorização bancária antes de continuar.";
            if (typeof Swal !== "undefined") {
                Swal.fire({
                    icon: "warning",
                    title: "Habilitação Pendente",
                    text: msg
                });
            } else if (typeof toastr !== "undefined") {
                toastr.warning(msg);
            }
        }
    });

    window.addEventListener("message", function(event) {
        if (event.data) {
            let dataObj = null;
            try {
                dataObj = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
            } catch (e) {}

            if (dataObj && (dataObj.openfinanceId || dataObj.openFinanceId)) {
                openfinanceIdCapturado = dataObj.openfinanceId || dataObj.openFinanceId;
            }

            const dataStr = typeof event.data === "string" ? event.data : JSON.stringify(event.data);
            if (dataStr.includes("completed") || dataStr.includes("success")) {
                $("#btnConcluirOpenFinance").trigger("click");
            } else if (dataStr.includes("close") || dataStr.includes("cancel")) {
                $("#modalOpenFinanceConnector").modal("hide");
            }
        }
    });

    verificarOpenFinance();
});