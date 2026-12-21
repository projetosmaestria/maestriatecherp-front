import { criarListagem, escapar, TIPOS_CONTA } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_post } from "../../helpers/api/post.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { carregarColunasGrid, colunasEscolhidas, abrirSeletorColunas } from "../../helpers/colunas_grid.js";
import { criarFiltroAvancado } from "../../helpers/filtro_avancado.js";
import { abrirExportacao } from "../../helpers/exportacao.js";

const CHAVE_FILTROS = "filtros_contas_movimento";
const CHAVE_AVANCADO = "contas_movimento_filtro_avancado";
const PADRAO = { texto: "", filial: "", tipo_conta: "", ativa: "S" };

let dataTable = null;
let filtroAvancado = null;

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
                formData.append("produto", "Maestria ERP - OpenFinance");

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
                        <span>A MaestriaTech está com novidade: agora você pode ter o Open Finance no seu sistema e ter um controle financeiro automatizado. <a href="javascript:void(0);" class="btn-open-webchat-alert alert-link font-weight-bold" style="color: #0f5132; text-decoration: underline;">Clique aqui para saber mais</a>.</span>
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

// Filtros rápidos da barra (sem o avançado)
function lerFiltrosRapidos() {
    return {
        texto: ($("#filtro_texto").val() || "").trim(),
        filial: $("#filtro_filial").val() || "",
        tipo_conta: $("#filtro_tipo_conta").val() || "",
        ativa: $("#filtro_ativa").val() || "",
    };
}

function lerFiltros() {
    const filtros = lerFiltrosRapidos();
    const avancado = filtroAvancado && filtroAvancado.definicao();
    if (avancado) filtros.avancado = JSON.stringify(avancado);
    return filtros;
}

function aplicarFiltros(f) {
    $("#filtro_texto").val(f.texto || "");
    $("#filtro_filial").val(f.filial || "");
    $("#filtro_tipo_conta").val(f.tipo_conta || "");
    $("#filtro_ativa").val(f.ativa ?? "S");
}

function lerFiltrosSalvos() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null"); } catch (e) { return null; }
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltrosRapidos()));
        sessionStorage.setItem(CHAVE_AVANCADO, JSON.stringify(filtroAvancado ? filtroAvancado.estado() : null));
    } catch (e) { /* armazenamento indisponível */ }
}

function lerAvancadoSalvo() {
    try { return JSON.parse(sessionStorage.getItem(CHAVE_AVANCADO) || "null"); } catch (e) { return null; }
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];
    if (f.ativa === "S") partes.push("ativas");
    if (f.ativa === "N") partes.push("inativas");
    if (f.filial) partes.push($("#filtro_filial option:selected").text());
    if (f.tipo_conta) partes.push(TIPOS_CONTA[f.tipo_conta] || f.tipo_conta);
    if (f.texto) partes.push(`"${f.texto}"`);
    if (f.avancado) partes.push("filtro avançado");

    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "conta movimento" : "contas movimento";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

// Empresas liberadas ao usuário (a API só devolve essas)
async function carregarFiliaisFiltro() {
    try {
        const response = await api_get("/empresa/", { limit: 100, situacao: "A" });
        const select = document.getElementById("filtro_filial");
        if (!select || !response || !Array.isArray(response.data)) return;
        select.innerHTML = '<option value="">Todas</option>';
        response.data.forEach((empresa) => {
            const option = document.createElement("option");
            option.value = empresa.codigo;
            option.textContent = empresa.codigo + " - " + (empresa.nome_reduz || empresa.nome_fantasia || empresa.razao_social);
            select.appendChild(option);
        });
        const salvos = lerFiltrosSalvos();
        if (salvos && salvos.filial) $("#filtro_filial").val(salvos.filial);
    } catch (err) {
        console.error("Erro ao carregar empresas para o filtro:", err);
    }
}

/** Contas em uso (409 da API): nenhuma das selecionadas foi removida. */
function avisarBloqueados(bloqueados, mensagem, selecionados) {
    const lista = (itens) => `<ul class="text-left small mb-2">${itens.map((i) => `<li>${escapar(i)}</li>`).join("")}</ul>`;
    const html = (bloqueados.length
            ? `<p class="text-left mb-1"><b>${selecionados > 1 ? "Nenhuma das selecionadas foi removida. Estão em uso:" : "Está em uso:"}</b></p>${lista(bloqueados)}`
            : `<p>${escapar(mensagem)}</p>`)
        + `<p class="text-left small mb-0">Conta movimento com lançamentos ou vínculos não pode ser removida: desmarque-a e remova as demais, ou abra o cadastro e desmarque "Cadastro ativo".</p>`;
    return Swal.fire({
        icon: "warning",
        title: "Conta movimento em uso",
        html,
        confirmButtonColor: "#06afa8",
        confirmButtonText: "Entendi",
    });
}

$(async function () {
    const salvos = lerFiltrosSalvos();
    if (salvos) aplicarFiltros(salvos);
    await carregarFiliaisFiltro();

    let ordenacao = {};
    const recarregar = () => {
        guardarFiltros();
        if (dataTable) dataTable.ajax.reload();
    };

    // Filtro avançado: condições com qualquer campo da conta (inclusive fora da grid), salvas por usuário ou para todos
    filtroAvancado = criarFiltroAvancado({
        tela: "contas_movimento",
        catalogo: "/contas_movimento/filtros",
        nomeSingular: "conta movimento",
        nomePlural: "contas movimento",
        painel: "#painel_filtro_avancado",
        botao: "#btnFiltroAvancado",
        menuSalvos: "#menu_filtros_salvos",
        etiquetas: "#etiquetas_filtro_avancado",
        contar: (definicao) => api_get("/contas_movimento/", { ...lerFiltrosRapidos(), avancado: JSON.stringify(definicao), somente_total: 1 })
            .then((r) => (r && r.total !== undefined ? Number(r.total) : null)),
        aoAplicar: recarregar,
    });
    const [, colunasGrid] = await Promise.all([filtroAvancado.restaurar(lerAvancadoSalvo()), carregarColunasGrid("contas_movimento")]);

    const atualizarBotaoRemover = () => {
        const qtd = dataTable.column(0).checkboxes.selected().count();
        $("#btnAbrirRemover").prop("disabled", qtd === 0).html(
            `<i class="fas fa-trash-alt mr-1"></i> Remover${qtd ? ` (${qtd})` : " selecionadas"}`
        );
    };

    // Grid com as colunas escolhidas pelo usuário; recriada quando ele muda as colunas
    const montarGrid = () => {
        if (dataTable) dataTable.destroy();
        ({ tabela: dataTable, ordenacao } = criarListagem({
            getFiltros: lerFiltros,
            aoCarregar: descreverFiltros,
            colunas: colunasEscolhidas(colunasGrid),
            filiaisOpenFinance: () => filiaisOpenFinance,
        }));
        dataTable.on("select deselect draw", atualizarBotaoRemover);
    };
    montarGrid();
    $("#btnColunasGrid").on("click", () => abrirSeletorColunas({ tela: "contas_movimento", estado: colunasGrid, aoAplicar: montarGrid }));

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });
    $("#filtro_filial, #filtro_tipo_conta, #filtro_ativa").on("change", recarregar);

    $("#btnLimparFiltros").on("click", () => {
        filtroAvancado.limpar();
        aplicarFiltros(PADRAO);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Clique na linha abre a conta; caixa de seleção e botões mantêm o próprio comportamento
    $("#datatable-list-movement_accounts").on("click", "#datatable-contas_movimento tbody tr", function (e) {
        if ($(e.target).closest("td.dt-checkboxes-cell, a, button, input, .dtr-control").length) return;
        const dados = dataTable.row(this).data();
        if (dados) location.href = (window.base_url || "") + "/financial/movement_accounts/view/" + dados[0];
    });

    $("#datatable-list-movement_accounts").on("change", "#datatable-contas_movimento input[type=checkbox]", () => setTimeout(atualizarBotaoRemover));

    $("#btnRemover").on("click", async () => {
        const ids = dataTable.column(0).checkboxes.selected().toArray().join(",");
        if (!ids) return;

        // Se alguma selecionada estiver em uso, a API não remove nenhuma e responde 409 com onde é usada
        const resultado = await api_requisicao("DELETE", "/contas_movimento/" + ids);
        if (!resultado.ok) {
            if (resultado.status === 409) {
                return avisarBloqueados((resultado.dados && resultado.dados.bloqueados) || [], resultado.mensagem, ids.split(",").length);
            }
            return avisarErroApi(resultado, "Não foi possível remover");
        }

        toastr["success"](resultado.mensagem || "Conta(s) movimento removida(s).", "Sucesso");
        dataTable.column(0).checkboxes.deselectAll();
        dataTable.ajax.reload(null, false);
    });

    // Exporta todas as contas com os filtros e a ordem atuais da grid
    $(".btn-exportar").on("click", function (e) {
        e.preventDefault();
        const formato = $(this).data("formato");
        const [coluna, direcao] = dataTable.order()[0] || [2, "asc"];
        const filtros = lerFiltros();
        // Planilha e CSV saem com as colunas e a ordem da grid do usuário; o PDF mantém o layout do relatório
        const extras = { colunas: colunasGrid.atuais.join(",") };
        if (filtros.avancado) extras.avancado_texto = filtroAvancado.descricao();
        const params = new URLSearchParams({ ...filtros, ...extras, ordem: ordenacao[coluna] || "nome", direcao });
        const url = `${window.base_url || ""}/financial/movement_accounts/exportar/${formato}?${params}`;

        abrirExportacao({ url, formato, tabela: dataTable, titulo: $(".tela-cabecalho h1").first().text().trim() });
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
    let urlConectorOpenFinance = "";

    function abrirConectorOpenFinance(url, codigoConta, accountHash, openfinanceId) {
        if (!url) return;
        contaConectandoCodigo = codigoConta;
        contaConectandoAccountHash = accountHash || null;
        openfinanceIdCapturado = openfinanceId || null;
        urlConectorOpenFinance = url;

        // O conector da TecnoSpeed (Pluggy Connect) bloqueia carregamento em iframe fora do domínio dela: abre em nova aba
        const janela = window.open(url, "_blank", "noopener,noreferrer");
        const bloqueouPopup = !janela || janela.closed || typeof janela.closed === "undefined";

        $("#btnAbrirConectorOpenFinance").attr("href", url);
        $("#openFinanceAvisoPopup").toggleClass("d-none", !bloqueouPopup);
        $("#openFinanceStatusAbertura").toggleClass("d-none", bloqueouPopup);
        $("#modalOpenFinanceConnector").modal("show");
    }

    $("#btnCopiarLinkOpenFinance").on("click", async function() {
        if (!urlConectorOpenFinance) return;
        try {
            if (navigator.clipboard && navigator.clipboard.writeText) {
                await navigator.clipboard.writeText(urlConectorOpenFinance);
            } else {
                const tmp = document.createElement("textarea");
                tmp.value = urlConectorOpenFinance;
                document.body.appendChild(tmp);
                tmp.select();
                document.execCommand("copy");
                document.body.removeChild(tmp);
            }
            if (typeof toastr !== "undefined") toastr.success("Link do conector copiado.");
        } catch (err) {
            console.error("Erro ao copiar link do Open Finance:", err);
            if (typeof toastr !== "undefined") toastr.warning("Não foi possível copiar automaticamente. Use o botão Abrir conector.");
        }
    });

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

            // A conta bancária já tinha a conexão ativa na TecnoSpeed: a API concluiu o vínculo com ela (sem cadastro novo)
            if (response && response.vinculoConcluido) {
                if (typeof Swal !== "undefined") {
                    Swal.fire({ icon: "success", title: "Open Finance Habilitado", text: response.message || "Vínculo concluído com a conexão existente." });
                } else if (typeof toastr !== "undefined") {
                    toastr.success(response.message || "Vínculo concluído com a conexão existente.");
                }
                dataTable.ajax.reload(null, false);
                verificarOpenFinance();
            } else if (response && response.openfinanceLink) {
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
            console.error("Erro ao processar Open Finance:", error, error.response?.details || null);
            // A API confere a permissão Alterar (122.03) e devolve o caminho para liberar (sem details.etapa do provedor)
            if (error.status === 403 && !error.response?.details?.etapa) {
                avisarErroApi({ status: 403, mensagem: error.message }, "Open Finance");
                return;
            }
            const msg = error.response?.message || error.message || "Não foi possível conectar com o serviço do Open Finance.";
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

    // Refazer a conexão do Open Finance (só o acesso restrito: o botão só existe para ele e a API confere de novo).
    // Para a conexão que falhou, expirou ou foi revogada no banco: revoga no mesmo cadastro da TecnoSpeed, desliga o
    // Open Finance da conta e abre o conector com o link novo; o "Concluir" confirma o vínculo como na habilitação.
    $(document).on("click", ".btn-open-finance-refazer", async function(e) {
        e.preventDefault();
        const codigoConta = $(this).data("codigo");
        const nome = $(this).data("nome") || `conta ${codigoConta}`;
        if (!codigoConta) return;

        const confirmar = await Swal.fire({
            icon: "warning",
            title: "Refazer a conexão do Open Finance",
            html: `<p>A conexão de <b>${escapar(nome)}</b> será revogada na TecnoSpeed e um novo link de autorização será gerado (válido por 72 horas, uso único).</p>`
                + "<p class=\"mb-0\">Até o titular autorizar de novo no banco, a conta fica sem Open Finance e o extrato não é sincronizado. Use só quando a conexão falhou, expirou ou foi revogada.</p>",
            showCancelButton: true,
            confirmButtonText: "Refazer conexão",
            cancelButtonText: "Cancelar",
        });
        if (!confirmar.isConfirmed) return;

        Swal.fire({ title: "Refazendo a conexão na TecnoSpeed...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        try {
            const r = await api_post("/contas_movimento/" + codigoConta + "/open_finance/refazer", JSON.stringify({}));
            Swal.close();
            dataTable.ajax.reload(null, false);
            verificarOpenFinance();
            abrirConectorOpenFinance(r.openfinanceLink, codigoConta, r.accountHash, null);
            if (typeof toastr !== "undefined") toastr.info(r.message || "Novo link gerado: envie ao titular da conta para autorizar no banco.");
        } catch (erro) {
            Swal.close();
            avisarErroApi({ status: erro.status, mensagem: erro.response?.message || erro.message }, "Open Finance");
        }
    });

    $("#modalOpenFinanceConnector").on("hidden.bs.modal", function() {
        $("#btnAbrirConectorOpenFinance").attr("href", "#");
        $("#openFinanceAvisoPopup").addClass("d-none");
        $("#openFinanceStatusAbertura").removeClass("d-none");
        contaConectandoCodigo = null;
        contaConectandoAccountHash = null;
        openfinanceIdCapturado = null;
        urlConectorOpenFinance = "";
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
                    title: "Verificando Vínculo e Protocolo",
                    text: "Confirmando habilitação no Open Finance e gerando protocolo de busca de extratos...",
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

            const protocoloOk = responseConfirm.protocoloGerado !== false;
            const textoProtocolo = protocoloOk
                ? (responseConfirm.protocoloJaAtivo
                    ? "Protocolo de busca de extrato já ativo."
                    : "Protocolo de busca de extrato gerado com sucesso.")
                : `Não foi possível gerar o protocolo agora (${escapar(responseConfirm.protocoloMensagem || "tente sincronizar novamente em instantes")}).`;

            if (typeof Swal !== "undefined") {
                Swal.fire({
                    icon: protocoloOk ? "success" : "warning",
                    title: protocoloOk ? "Open Finance Habilitado" : "Vínculo Concluído com Atenção",
                    html: `<div class="text-left">
                        <p class="mb-2"><i class="fas fa-check-circle text-success mr-1"></i> <b>Vínculo da conta:</b> Concluído com sucesso.</p>
                        <p class="mb-0"><i class="fas ${protocoloOk ? "fa-check-circle text-success" : "fa-exclamation-triangle text-warning"} mr-1"></i> <b>Protocolo de extrato:</b> ${textoProtocolo}</p>
                    </div>`,
                    timer: protocoloOk ? 3500 : undefined,
                    showConfirmButton: !protocoloOk,
                    confirmButtonText: "Entendi"
                });
            } else if (typeof toastr !== "undefined") {
                const fnToast = protocoloOk ? toastr.success : toastr.warning;
                fnToast.call(toastr, responseConfirm.message || "Conta ativada com sucesso para o Open Finance!");
            }

            dataTable.ajax.reload(null, false);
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

    verificarOpenFinance();

    // Cadastros repetidos no Open Finance (só o acesso restrito: o botão só existe para ele e a API confere de novo).
    // Primeiro confere (não altera nada) e mostra cada conta; o "Desligar" desliga na TecnoSpeed o extrato dos repetidos.
    function tabelaRepetidos(r, depois) {
        if (!r.contas.length) return "<p>Nenhum cadastro repetido encontrado nas contas com Open Finance.</p>";
        const linhas = r.contas.map((c) => {
            const itens = c.repetidos.map((x) => {
                const situacao = depois
                    ? (x.desligado ? '<span class="text-success">desligado</span>' : `<span class="text-muted">${escapar(x.motivo || "mantido")}</span>`)
                    : (x.desligar ? '<span class="text-danger">será desligado</span>' : `<span class="text-muted">${escapar(x.motivo || "mantido")}</span>`);
                return `<li><code>${escapar(x.mascara)}</code> · ${situacao}</li>`;
            }).join("");
            return `<div class="mb-2"><b>${escapar(c.nome)}</b> <span class="text-muted">(${escapar(c.descricao)} · em uso: <code>${escapar(c.em_uso)}</code>)</span><ul class="mb-0">${itens}</ul></div>`;
        }).join("");
        return `<div class="text-left small" style="max-height:55vh;overflow:auto">${linhas}</div>`;
    }
    function avisosRepetidos(r) {
        const avisos = [];
        if (r.falhas && r.falhas.length) avisos.push(`Não foi possível consultar: ${r.falhas.map((f) => escapar(f.erro)).join("; ")}`);
        if (r.incompleto) avisos.push("Muitos cadastros: parte não foi conferida nesta vez. Rode de novo depois.");
        return avisos.length ? `<p class="text-warning small text-left mt-2 mb-0">${avisos.join("<br>")}</p>` : "";
    }

    $("#btnOpenFinanceRepetidos").on("click", async function () {
        Swal.fire({ title: "Conferindo na TecnoSpeed...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        let r;
        try {
            r = await api_get("/contas_movimento/open_finance_repetidos");
        } catch (erro) {
            Swal.close();
            avisarErroApi({ status: erro.status, mensagem: erro.response?.message || erro.message }, "Open Finance");
            return;
        }
        if (r.simulado) {
            Swal.fire({ icon: "info", title: "Open Finance simulado", text: "Esta instalação usa o Open Finance simulado: não há cadastros na TecnoSpeed." });
            return;
        }
        const confirmar = await Swal.fire({
            icon: r.total_desligar ? "warning" : "info",
            title: "Cadastros repetidos no Open Finance",
            html: tabelaRepetidos(r, false) + avisosRepetidos(r)
                + (r.total_desligar ? `<p class="mt-2 mb-0">Desligar o extrato de <b>${r.total_desligar}</b> cadastro(s) repetido(s) na TecnoSpeed? O cadastro em uso de cada conta não é alterado.</p>` : ""),
            width: 760,
            showCancelButton: Boolean(r.total_desligar),
            confirmButtonText: r.total_desligar ? "Desligar repetidos" : "Fechar",
            cancelButtonText: "Cancelar",
        });
        if (!r.total_desligar || !confirmar.isConfirmed) return;

        Swal.fire({ title: "Desligando na TecnoSpeed...", allowOutsideClick: false, didOpen: () => Swal.showLoading() });
        try {
            const feito = await api_post("/contas_movimento/open_finance_repetidos/limpar", JSON.stringify({}));
            Swal.fire({
                icon: feito.desligados ? "success" : "info",
                title: `${feito.desligados} cadastro(s) desligado(s)`,
                html: tabelaRepetidos(feito, true) + avisosRepetidos(feito),
                width: 760,
            });
        } catch (erro) {
            Swal.close();
            avisarErroApi({ status: erro.status, mensagem: erro.response?.message || erro.message }, "Open Finance");
        }
    });
});