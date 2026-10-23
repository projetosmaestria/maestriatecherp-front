import { datatable_html, datatable } from "./utils/datatable.js";
import { filters } from "../../helpers/filters.js";
import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_put } from "../../helpers/api/put.js";

var dataTable;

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

    if (minBar) {
        minBar.style.display = "none";
    }

    enableLocalhostWebchat();

    if (wrapper) {
        wrapper.style.display = "flex";
    }
}

function minimizeWebchat() {
    const wrapper = document.getElementById("webchatFloatingWrapper");
    const minBar = document.getElementById("webchatMinimizedBar");

    if (wrapper) {
        wrapper.style.display = "none";
    }
    if (minBar) {
        minBar.style.display = "flex";
    }
}

function closeWebchat() {
    const wrapper = document.getElementById("webchatFloatingWrapper");
    const minBar = document.getElementById("webchatMinimizedBar");

    if (wrapper) {
        wrapper.style.display = "none";
    }
    if (minBar) {
        minBar.style.display = "none";
    }
}

let isVerificandoOpenFinance = false;
let pendingVerificacaoOpenFinance = false;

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

        // 1. Consulta o status de cada empresa na API da Xkey
        for (const emp of empresas) {
            const cnpj = (emp.cnpj || "").trim();
            if (!cnpj) {
                continue;
            }

            try {
                const formData = new FormData();
                formData.append("documento", cnpj);
                formData.append("produto", "SAX - OpenFinance");

                const response = await fetch("https://app.xkeysti.com.br/api/v1/login", {
                    method: "POST",
                    body: formData
                });

                if (!response.ok) {
                    continue;
                }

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

        let alertsHtml = "";

        // 2. Se houver empresas com Open Finance ativo, verifica as vagas de contas para cada uma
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
                        <span>A empresa <strong>${nomeEmpresa}</strong> ainda pode habilitar ${textoContas} para o open finance, clique no botão de ações, opção Open Finance para habilitar.</span>
                        <button type="button" class="close" data-dismiss="alert" aria-label="Close" style="color: #0c5460;">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                `;
            }
        }

        // 3. Tratamento para empresas que ainda não possuem Open Finance
        if (empresasInativas.length > 0) {
            // Se já possui pelo menos uma empresa com Open Finance ativo, exibe mensagem direcionada às empresas restantes
            if (empresasAtivas.length > 0) {
                const nomes = empresasInativas.map(e => e.nome_fantasia || e.razao_social || ("Empresa " + e.codigo));
                let textoEmpresas;
                let textoMensagem;

                if (nomes.length === 1) {
                    textoEmpresas = `<strong>${nomes[0]}</strong>`;
                    textoMensagem = `Identificamos que a empresa ${textoEmpresas} ainda não possui o Open Finance ativo no sistema. Caso queira ativar o Open Finance para esta empresa, <a href="javascript:void(0);" class="btn-open-webchat-alert alert-link font-weight-bold" style="color: #0f5132; text-decoration: underline;">clique aqui para saber mais</a>.`;
                } else {
                    const ultimoNome = nomes.pop();
                    textoEmpresas = `<strong>${nomes.join(', ')} e ${ultimoNome}</strong>`;
                    textoMensagem = `Identificamos que as empresas ${textoEmpresas} ainda não possuem o Open Finance ativo no sistema. Caso queira ativar o Open Finance para estas empresas, <a href="javascript:void(0);" class="btn-open-webchat-alert alert-link font-weight-bold" style="color: #0f5132; text-decoration: underline;">clique aqui para saber mais</a>.`;
                }

                alertsHtml += `
                    <div class="alert alert-success alert-dismissible fade show shadow-sm mb-3" role="alert" style="border-left: 5px solid #28a745; background-color: #d4edda; color: #155724;">
                        <i class="fas fa-bullhorn mr-2"></i>
                        <span>${textoMensagem}</span>
                        <button type="button" class="close" data-dismiss="alert" aria-label="Close" style="color: #155724;">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                `;
            } else {
                // Nenhuma empresa possui Open Finance: exibe mensagem geral de novidade
                alertsHtml += `
                    <div class="alert alert-success alert-dismissible fade show shadow-sm mb-3" role="alert" style="border-left: 5px solid #28a745; background-color: #d4edda; color: #155724;">
                        <i class="fas fa-bullhorn mr-2"></i>
                        <span>A Xkey está com novidade, agora você pode ter o Open Finance no seu sistema e ter um controle melhor das suas finanças, <a href="javascript:void(0);" class="btn-open-webchat-alert alert-link font-weight-bold" style="color: #0f5132; text-decoration: underline;">clique aqui para saber mais</a>.</span>
                        <button type="button" class="close" data-dismiss="alert" aria-label="Close" style="color: #155724;">
                            <span aria-hidden="true">&times;</span>
                        </button>
                    </div>
                `;
            }
        }

        // Substitui todos os alertas anteriores pelos novos atualizados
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

$(document).ready(function() {
    $("#datatable-list-movement_accounts").html(datatable_html());
    dataTable = datatable();
    filters(dataTable, '/contas_movimento/');

    // Configuração dos controles do WebChat
    $("#btnMinimizeWebchat").on("click", minimizeWebchat);
    $("#btnCloseWebchat").on("click", closeWebchat);
    $("#webchatMinimizedBar").on("click", function(e) {
        if (!$(e.target).closest('#btnCloseMinimizedBar').length) {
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

    let contaConectandoCodigo = null;
    let contaConectandoAccountHash = null;
    let openfinanceIdCapturado = null;

    // Função para abrir o conector Open Finance no modal
    function abrirConectorOpenFinance(url, codigoConta, accountHash, openfinanceId) {
        if (!url) {
            return;
        }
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

    // Clique na opção Open Finance do dropdown de uma conta movimento
    $(document).on("click", ".btn-open-finance", async function(e) {
        e.preventDefault();
        const codigoConta = $(this).data("codigo");
        const tipoConta = $(this).data("tipo");
        const isOpenFinance = $(this).data("open-finance");

        if (!codigoConta) {
            return;
        }

        // Validação: Conta que já possui OPEN_FINANCE = true não pode ser enviada novamente para cadastro
        if (isOpenFinance == "1" || isOpenFinance === true) {
            if (typeof Swal !== "undefined") {
                Swal.fire({
                    icon: "info",
                    title: "Atenção",
                    text: "Esta conta já está Habilitada no Open Finance"
                });
            } else if (typeof toastr !== "undefined") {
                toastr.info("esta conta já está ativa no open finance");
            }
            return;
        }

        // Validação: Só pode ativar e cadastrar no Open Finance contas do tipo B (Bancária)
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

    // Ao fechar o modal sem clicar em Continuar, apenas limpa os dados sem atualizar a conta
    $("#modalOpenFinanceConnector").on("hidden.bs.modal", function () {
        $("#iframeOpenFinance").attr("src", "");
        $("#openFinanceLoadingFrame").show();
        contaConectandoCodigo = null;
        contaConectandoAccountHash = null;
        openfinanceIdCapturado = null;
    });

    // Clique no botão Continuar: confirma a habilitação e só atualiza se retornar openfinanceId
    $("#btnConcluirOpenFinance").on("click", async function (e) {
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

            // Recarrega o DataTable e os alertas de cotas no topo
            if (dataTable) {
                dataTable.ajax.reload(null, false);
            }
            verificarOpenFinance();

        } catch (errConfirm) {
            console.error("Erro ao confirmar Open Finance:", errConfirm);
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

    // Escuta evento postMessage do conector bancário
    window.addEventListener("message", function(event) {
        if (event.data) {
            let dataObj = null;
            try {
                dataObj = typeof event.data === "string" ? JSON.parse(event.data) : event.data;
            } catch(e) {}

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

    // Carrega a listagem de filiais para o filtro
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
            }
        }).catch((err) => {
            console.error("Erro ao carregar empresas para o filtro:", err);
        });
    }

    carregarFiliaisFiltro();

    // Verificação do status de Open Finance para as empresas
    verificarOpenFinance();
});