import { criarListagem, formatarMoeda } from "./utils/listagem.js";
import { api_get } from "../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { inicializarModuloOfx, gravarApi } from "./ofx.js";

const CHAVE_FILTROS = "conciliacoes_filtros";
let cacheContas = [];
let painelSaldosForcado = false;

function lerFiltros() {
    const contas = $("#filtro_conta").val();
    const contaId = Array.isArray(contas) ? contas.filter(Boolean).join(",") : (contas || "");

    return {
        texto: ($("#filtro_texto").val() || "").trim(),
        conta_id: contaId,
        conciliado: $("#filtro_conciliado").val() ?? "N",
        origem: $("#filtro_origem").val() || "todas",
        tipo: $("#filtro_tipo").val() || "",
        data_inicial: $("#filtro_data_inicial").val() || "",
        data_final: $("#filtro_data_final").val() || "",
    };
}

function guardarFiltros() {
    try {
        sessionStorage.setItem(CHAVE_FILTROS, JSON.stringify(lerFiltros()));
    } catch (e) {
        /* sessionStorage indisponível */
    }
}

function restaurarFiltros() {
    try {
        const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
        if (!salvos) return;
        if (salvos.texto !== undefined) $("#filtro_texto").val(salvos.texto);
        if (salvos.conciliado !== undefined) $("#filtro_conciliado").val(salvos.conciliado);
        if (salvos.origem !== undefined) $("#filtro_origem").val(salvos.origem);
        if (salvos.tipo !== undefined) $("#filtro_tipo").val(salvos.tipo);
        if (salvos.data_inicial !== undefined) $("#filtro_data_inicial").val(salvos.data_inicial);
        if (salvos.data_final !== undefined) $("#filtro_data_final").val(salvos.data_final);
    } catch (e) {
        /* sessionStorage indisponível */
    }
}

function formatarDataSimples(dataStr) {
    if (!dataStr) return "-";
    const partes = String(dataStr).substring(0, 10).split("-");
    if (partes.length === 3) {
        return `${partes[2]}/${partes[1]}/${partes[0]}`;
    }
    return dataStr;
}

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
    }[c]));
}

function descreverFiltros(total) {
    const f = lerFiltros();
    const partes = [];

    if (f.conciliado === "S") {
        partes.push("conciliados");
    } else if (f.conciliado === "N") {
        partes.push("não conciliados");
    } else {
        partes.push("todos");
    }

    if (f.conta_id) {
        const ids = f.conta_id.split(",").filter(Boolean);
        if (ids.length === 1) {
            const cObj = cacheContas.find((c) => String(c.codigo || c.CODIGO) === ids[0]);
            partes.push(cObj ? (cObj.nome || cObj.NOME) : "1 conta");
        } else if (ids.length > 1) {
            partes.push(`${ids.length} contas selecionadas`);
        }
    }

    if (f.origem === "R") {
        partes.push("recebimentos");
    } else if (f.origem === "P") {
        partes.push("pagamentos");
    } else if (f.origem === "D") {
        partes.push("lanç. diretos");
    }

    if (f.tipo === "C") {
        partes.push("entradas");
    } else if (f.tipo === "R") {
        partes.push("saídas");
    }

    if (f.data_inicial && f.data_final) {
        partes.push(`${formatarDataSimples(f.data_inicial)} a ${formatarDataSimples(f.data_final)}`);
    } else if (f.data_inicial) {
        partes.push(`a partir de ${formatarDataSimples(f.data_inicial)}`);
    } else if (f.data_final) {
        partes.push(`até ${formatarDataSimples(f.data_final)}`);
    }

    if (f.texto) {
        partes.push(`"${f.texto}"`);
    }

    const qtd = total.toLocaleString("pt-BR");
    const nome = total === 1 ? "lançamento" : "lançamentos";
    $("#resumo_filtros").text(partes.length ? `${qtd} ${nome} · ${partes.join(" · ")}` : `${qtd} ${nome}`);
}

/**
 * Renderiza a tabela de saldos bancários (Saldo Sistema x Saldo Conciliado x Diferença)
 * Aparece automaticamente quando contas são selecionadas no filtro ou sob demanda.
 */
function renderizarTabelaSaldos(forcarExibicao = false) {
    const $painel = $("#painel-saldos-contas");
    const $tbody = $("#corpo-saldos-contas");
    const $tfoot = $("#rodape-saldos-contas");
    const $titulo = $("#titulo-painel-saldos");
    const $subtitulo = $("#subtitulo-painel-saldos");

    const contasVal = $("#filtro_conta").val();
    const idsSelecionados = Array.isArray(contasVal) ? contasVal.filter(Boolean) : [];

    if (forcarExibicao) {
        painelSaldosForcado = true;
    }

    // Se nenhuma conta foi selecionada e não foi solicitado forçar exibição, oculta o painel
    if (idsSelecionados.length === 0 && !painelSaldosForcado) {
        $painel.slideUp(180);
        return;
    }

    let contasParaExibir = [];
    if (idsSelecionados.length > 0) {
        contasParaExibir = cacheContas.filter((c) => idsSelecionados.includes(String(c.codigo || c.CODIGO)));
        $titulo.html(`<i class="fas fa-university text-primary mr-1"></i> Saldos das Contas Selecionadas (${contasParaExibir.length})`);
        $subtitulo.text("Comparativo em tempo real do Saldo Sistema e Saldo Conciliado para as contas filtradas");
    } else {
        contasParaExibir = [...cacheContas];
        $titulo.html(`<i class="fas fa-university text-primary mr-1"></i> Saldos de Todas as Contas Bancárias (${contasParaExibir.length})`);
        $subtitulo.text("Listagem geral de saldos das contas bancárias ativas da empresa");
    }

    if (contasParaExibir.length === 0) {
        $tbody.html('<tr><td colspan="5" class="text-center text-muted py-3">Nenhuma conta encontrada.</td></tr>');
        $tfoot.hide();
        $painel.slideDown(200);
        return;
    }

    let totalSistema = 0;
    let totalConciliado = 0;
    let linhasHtml = "";

    contasParaExibir.forEach((c) => {
        const cod = c.codigo || c.CODIGO;
        const nome = c.nome || c.NOME || "Conta Bancária";
        const banco = c.banco || c.BANCO || "";
        const agencia = c.agencia || c.AGENCIA || "";
        const numConta = c.conta || c.CONTA || "";
        const titular = c.titular || c.TITULAR || "-";
        const filial = c.filial || c.FILIAL || "-";

        let detalhesConta = [];
        if (banco) detalhesConta.push(`Banco: ${banco}`);
        if (agencia) detalhesConta.push(`Ag: ${agencia}`);
        if (numConta) detalhesConta.push(`CC: ${numConta}`);

        const saldoSistema = parseFloat(c.saldo_sistema) || 0;
        const saldoConciliado = parseFloat(c.saldo_conciliado) || 0;

        totalSistema += saldoSistema;
        totalConciliado += saldoConciliado;

        linhasHtml += `
            <tr>
                <td>
                    <div class="grid-titulo">${escapar(nome)}</div>
                    <div class="grid-subtitulo">${escapar(detalhesConta.join(" | "))}</div>
                </td>
                <td class="text-center font-weight-bold text-muted">${escapar(filial)}</td>
                <td class="small text-muted">${escapar(titular)}</td>
                <td class="text-right">
                    <span class="grid-numero font-weight-bold ${saldoSistema >= 0 ? "text-dark" : "text-danger"}">
                        ${formatarMoeda(saldoSistema)}
                    </span>
                </td>
                <td class="text-right">
                    <span class="grid-numero font-weight-bold text-primary">
                        ${formatarMoeda(saldoConciliado)}
                    </span>
                </td>
            </tr>`;
    });

    $tbody.html(linhasHtml);

    // Se houver mais de uma conta exibida, inclui rodapé com somatório consolidado
    if (contasParaExibir.length > 1) {
        $tfoot.html(`
            <tr>
                <td colspan="3" class="text-right font-weight-bold text-uppercase">
                    Total Consolidado (${contasParaExibir.length} contas):
                </td>
                <td class="text-right grid-numero font-weight-bold ${totalSistema >= 0 ? "text-dark" : "text-danger"}">
                    ${formatarMoeda(totalSistema)}
                </td>
                <td class="text-right grid-numero font-weight-bold text-primary">
                    ${formatarMoeda(totalConciliado)}
                </td>
            </tr>
        `).show();
    } else {
        $tfoot.hide();
    }

    $painel.slideDown(200);
}

async function carregarContasFiltro() {
    try {
        const response = await api_get("/contas_movimento/", {
            ativa: "S",
            tipo_conta: "B,F",
            limit: -1,
        });
        const contas = (response && response.data) || [];
        cacheContas = contas;

        const $select = $("#filtro_conta");
        const valorAtual = $select.val() || [];

        $select.empty();

        contas.forEach((c) => {
            const cod = String(c.codigo || c.CODIGO);
            const nome = c.nome || c.NOME || "Conta Bancária";
            const banco = c.banco || c.BANCO || "";
            const agencia = c.agencia || c.AGENCIA || "";
            const numConta = c.conta || c.CONTA || "";
            const filial = c.filial || c.FILIAL || "";

            let detalhes = [];
            if (filial) detalhes.push(`Filial ${filial}`);
            if (banco) detalhes.push(banco);
            if (agencia) detalhes.push(`Ag: ${agencia}`);
            if (numConta) detalhes.push(`CC: ${numConta}`);

            const label = detalhes.length ? `${nome} (${detalhes.join(" | ")})` : nome;
            $select.append(`<option value="${cod}">${label}</option>`);
        });

        // Restaura valores selecionados anteriormente
        let valoresParaSelecionar = Array.isArray(valorAtual) && valorAtual.length ? valorAtual : [];
        if (!valoresParaSelecionar.length) {
            try {
                const salvos = JSON.parse(sessionStorage.getItem(CHAVE_FILTROS) || "null");
                if (salvos && salvos.conta_id) {
                    valoresParaSelecionar = salvos.conta_id.split(",").filter(Boolean);
                }
            } catch (e) {}
        }
        if (valoresParaSelecionar.length) {
            $select.val(valoresParaSelecionar);
        }

        // Inicializa o Select2 com multi-seleção e busca digitada
        if ($.fn.select2) {
            if ($select.data("select2")) {
                $select.select2("destroy");
            }
            $select.select2({
                theme: "bootstrap4",
                width: "100%",
                placeholder: "Selecione uma ou mais contas bancárias...",
                allowClear: true,
                closeOnSelect: false,
                language: {
                    noResults: function () {
                        return "Nenhuma conta bancária encontrada";
                    },
                },
            });
        }

        // Renderiza a tabela de saldos se houver contas selecionadas
        renderizarTabelaSaldos();
    } catch (e) {
        console.warn("Erro ao carregar contas para o filtro:", e);
    }
}

async function verificarBotaoOpenFinance() {
    try {
        const response = await api_get("/contas_movimento/", {
            ativa: "S",
            limit: -1,
        });
        const contas = (response && response.data) ? response.data : [];
        const temContaOpenFinance = contas.some((conta) => {
            return conta.open_finance === true || conta.open_finance === 1 || conta.open_finance === "1" || conta.open_finance === "S";
        });

        if (temContaOpenFinance) {
            $("#btnOpenFinance").prop("disabled", false).attr("title", "Abrir painel de contas Open Finance");
        } else {
            $("#btnOpenFinance").prop("disabled", true).attr("title", "Nenhuma conta bancária habilitada no Open Finance");
        }
    } catch (error) {
        console.warn("Erro ao verificar contas com Open Finance:", error);
        $("#btnOpenFinance").prop("disabled", true);
    }
}

async function carregarResumoContasOpenFinance() {
    const $tbody = $("#corpoContasOpenFinance");
    const $total = $("#totalGeralPendentesOpenFinance");
    const $info = $("#infoContasOpenFinance");

    $tbody.html(`
        <tr>
            <td colspan="7" class="text-center text-muted py-4">
                <div class="spinner-border text-info spinner-border-sm mr-2" role="status"></div>
                Carregando contas integradas...
            </td>
        </tr>
    `);

    try {
        const response = await api_get("/conciliacoes/open_finance/contas");
        if (!response || !response.success) {
            throw new Error((response && response.message) ? response.message : "Falha ao buscar contas Open Finance");
        }

        const totalGeral = response.totalGeralPendentes || 0;
        if (totalGeral > 0) {
            $total.removeClass("badge-success badge-light").addClass("badge-warning text-dark").text(`${totalGeral} pendente(s)`);
        } else {
            $total.removeClass("badge-warning text-dark").addClass("badge-success text-white").text("0 pendentes");
        }

        const contas = response.contas || [];
        $info.text(`${contas.length} conta(s) habilitada(s) encontrada(s)`);

        if (contas.length === 0) {
            $tbody.html(`
                <tr>
                    <td colspan="7" class="text-center text-muted py-4">
                        <i class="fas fa-info-circle mr-1"></i> Nenhuma conta bancária habilitada no Open Finance foi encontrada.
                    </td>
                </tr>
            `);
            return;
        }

        let linhasHtml = "";
        contas.forEach((c) => {
            const pendentes = parseInt(c.pendentes || 0, 10);
            const totalLinhas = parseInt(c.totalLinhas || 0, 10);

            let pendentesBadge = "";
            if (pendentes > 0) {
                pendentesBadge = `
                    <span class="badge badge-warning text-dark px-2 py-1 font-weight-bold" style="font-size: 0.85rem;">
                        <i class="fas fa-clock mr-1"></i> ${pendentes} pendente(s)
                    </span>`;
            } else if (totalLinhas > 0) {
                pendentesBadge = `
                    <span class="badge badge-success px-2 py-1 font-weight-bold" style="font-size: 0.82rem;">
                        <i class="fas fa-check-circle mr-1"></i> Conciliado
                    </span>`;
            } else {
                pendentesBadge = `
                    <span class="badge badge-light border text-muted px-2 py-1 font-weight-normal" style="font-size: 0.82rem;">
                        <i class="fas fa-minus mr-1"></i> Sem transações
                    </span>`;
            }

            const bancoInfo = `
                <div class="font-weight-bold text-dark" style="font-size: 0.875rem;">${c.banco || "-"}</div>
                <div class="text-muted small" style="font-size: 0.75rem;">Ag: ${c.agencia || "-"} | CC: ${c.conta || "-"}</div>
            `;

            const syncInfo = c.dataImportacao
                ? `<span class="font-weight-bold text-dark">${formatarDataSimples(c.dataImportacao)}</span>`
                : '<span class="text-muted small">Nunca</span>';

            let btnAcao = "";
            const baseUrl = window.base_url || "";
            if (c.extratoId) {
                btnAcao = `
                    <a href="${baseUrl}/financial/conciliations/ofx/${c.extratoId}?origem=open_finance" 
                       class="btn btn-xs btn-primary font-weight-bold px-2 py-1"
                       title="Abrir tela de conciliação desta conta">
                        <i class="fas fa-check-double mr-1"></i> Conciliar
                    </a>`;
            } else {
                btnAcao = `
                    <button type="button" class="btn btn-xs btn-light border text-muted px-2 py-1" disabled title="Nenhum extrato sincronizado ainda">
                        <i class="fas fa-ban mr-1"></i> Sem dados
                    </button>`;
            }

            linhasHtml += `
                <tr>
                    <td class="text-center font-weight-bold text-muted" style="vertical-align: middle; font-size: 0.85rem;">${c.codigo}</td>
                    <td style="vertical-align: middle;">
                        <div class="font-weight-bold text-dark" style="font-size: 0.875rem;">${c.filialNome || "Filial " + c.filial}</div>
                        <div class="small text-muted" style="font-size: 0.75rem;">Filial ${c.filial}</div>
                    </td>
                    <td style="vertical-align: middle;">
                        <span class="font-weight-bold text-dark" style="font-size: 0.875rem;">${c.nome || "-"}</span>
                    </td>
                    <td style="vertical-align: middle;">${bancoInfo}</td>
                    <td class="text-center" style="vertical-align: middle;">${pendentesBadge}</td>
                    <td class="text-center" style="vertical-align: middle; font-size: 0.85rem;">${syncInfo}</td>
                    <td class="text-center" style="vertical-align: middle;">${btnAcao}</td>
                </tr>`;
        });

        $tbody.html(linhasHtml);
    } catch (error) {
        console.error("Erro ao carregar resumo de contas Open Finance:", error);
        $tbody.html(`
            <tr>
                <td colspan="7" class="text-center text-danger py-4">
                    <i class="fas fa-exclamation-triangle mr-1"></i> Falha ao carregar contas Open Finance: ${error.message}
                </td>
            </tr>`);
        $total.removeClass("badge-warning").addClass("badge-light text-muted").text("0");
    }
}

$(async function () {
    restaurarFiltros();
    await carregarContasFiltro();

    let tabela;

    // Sem a permissão (Conciliar 120.06 / Desconciliar 120.07) o botão fica sempre clicável: o clique mostra
    // o "Acesso Negado" antes de pedir seleção ou data (ver data-sem-permissao no template).
    const semPermissao = (seletor) => $(seletor).is("[data-sem-permissao]");

    const atualizarBotoesAcao = () => {
        if (!tabela) return;
        const qtd = tabela.column(0).checkboxes.selected().count();
        const situacao = $("#filtro_conciliado").val();
        const dataConciliacao = $("#dataConciliacao").val();

        if (situacao === "S") {
            $("#btnDesconciliar")
                .show()
                .prop("disabled", qtd === 0 && !semPermissao("#btnDesconciliar"))
                .html(`<i class="fas fa-undo mr-1"></i> Desconciliar${qtd ? ` (${qtd})` : ""}`);
            $("#btnConciliar").hide();
            $("#dataConciliacao").hide();
            $("#saldoAnteriorContainer").removeClass("d-none").addClass("d-flex");
        } else if (situacao === "N") {
            $("#btnConciliar")
                .show()
                .prop("disabled", (qtd === 0 || !dataConciliacao) && !semPermissao("#btnConciliar"))
                .html(`<i class="fas fa-check mr-1"></i> Conciliar${qtd ? ` (${qtd})` : ""}`);
            $("#btnDesconciliar").hide();
            $("#dataConciliacao").show();
            $("#saldoAnteriorContainer").removeClass("d-flex").addClass("d-none");
        } else {
            // "Todos"
            $("#btnConciliar").show().prop("disabled", !semPermissao("#btnConciliar")).html('<i class="fas fa-check mr-1"></i> Conciliar');
            $("#btnDesconciliar").hide();
            $("#dataConciliacao").show();
            $("#saldoAnteriorContainer").removeClass("d-flex").addClass("d-none");
        }
    };

    const atualizarSaldoAnterior = (saldo) => {
        const formatado = formatarMoeda(saldo);
        $("#saldoAnteriorValor").text(formatado);
    };

    tabela = criarListagem({
        getFiltros: lerFiltros,
        aoCarregar: descreverFiltros,
        aoAtualizarSaldo: atualizarSaldoAnterior,
    });

    const recarregar = () => {
        guardarFiltros();
        atualizarBotoesAcao();
        renderizarTabelaSaldos();
        tabela.ajax.reload();
    };

    let temporizador = null;
    $("#filtro_texto").on("input", () => {
        clearTimeout(temporizador);
        temporizador = setTimeout(recarregar, 350);
    });

    $("#filtro_conta, #filtro_conciliado, #filtro_origem, #filtro_tipo, #filtro_data_inicial, #filtro_data_final").on(
        "change",
        recarregar
    );

    // Alternar visibilidade da tabela de saldos de todas as contas
    $("#btnToggleTabelaTodasContas").on("click", (e) => {
        e.preventDefault();
        const $painel = $("#painel-saldos-contas");
        if ($painel.is(":visible")) {
            painelSaldosForcado = false;
            $painel.slideUp(180);
        } else {
            renderizarTabelaSaldos(true);
        }
    });

    // Fechar painel de saldos
    $("#btnFecharPainelSaldos").on("click", (e) => {
        e.preventDefault();
        painelSaldosForcado = false;
        $("#painel-saldos-contas").slideUp(180);
    });

    $("#btnLimparFiltros").on("click", () => {
        painelSaldosForcado = false;
        $("#filtro_texto").val("");
        if ($.fn.select2 && $("#filtro_conta").data("select2")) {
            $("#filtro_conta").val([]).trigger("change.select2");
        } else {
            $("#filtro_conta").val("");
        }
        $("#filtro_conciliado").val("N");
        $("#filtro_origem").val("todas");
        $("#filtro_tipo").val("");
        $("#filtro_data_inicial").val("");
        $("#filtro_data_final").val("");
        $("#painel-saldos-contas").slideUp(180);
        recarregar();
        $("#filtro_texto").trigger("focus");
    });

    // Monitora seleção de checkboxes para habilitar/desabilitar botões
    tabela.on("select deselect draw", () => setTimeout(atualizarBotoesAcao));
    $("#datatable-conciliations").on("change", "input[type=checkbox]", () => setTimeout(atualizarBotoesAcao));
    $("#dataConciliacao").on("input change", atualizarBotoesAcao);

    // Conciliar lançamentos selecionados
    $("#btnConciliar").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();
        const dataConciliacao = $("#dataConciliacao").val();

        if (!dataConciliacao) {
            Swal.fire("Atenção", "Informe a data de conciliação.", "warning");
            return;
        }

        if (ids.length === 0) {
            Swal.fire("Atenção", "Selecione ao menos um lançamento para conciliar.", "warning");
            return;
        }

        const confirm = await Swal.fire({
            title: "Confirmar Conciliação",
            html: `Deseja conciliar <b>${ids.length}</b> lançamento(s) na data <b>${formatarDataSimples(dataConciliacao)}</b>?`,
            icon: "question",
            showCancelButton: true,
            confirmButtonText: "Sim, conciliar",
            cancelButtonText: "Cancelar",
        });

        if (!confirm.isConfirmed) return;

        Swal.fire({
            title: "Processando...",
            text: `Conciliando 0 de ${ids.length} lançamentos`,
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading(),
        });

        let sucesso = 0;
        let erros = 0;
        const avisos = [];

        for (let i = 0; i < ids.length; i++) {
            const id = ids[i];
            Swal.update({ text: `Conciliando ${i + 1} de ${ids.length} lançamentos` });
            const res = await api_requisicao("PUT", "/conciliacoes/conciliar/" + id, {
                data_conciliacao: dataConciliacao,
                conciliacao: "S",
            });
            // Sem permissão (Conciliar, data diferente de hoje ou mês anterior): para e mostra o caminho
            if (res.status === 403) {
                tabela.ajax.reload(null, false);
                avisarErroApi(res, "Acesso Negado");
                return;
            }
            if (res.ok) {
                sucesso++;
            } else {
                erros++;
                if (res.mensagem) avisos.push(res.mensagem);
            }
        }

        if (avisos.length) {
            Swal.fire({
                title: sucesso ? "Concluído com avisos" : "Nenhum lançamento conciliado",
                html: `Conciliados: <b>${sucesso}</b><br>Não conciliados: <b>${erros}</b><ul class="text-left small mt-2 mb-0">${avisos.map((m) => `<li>${escapar(m)}</li>`).join("")}</ul>`,
                icon: "warning",
            });
        } else if (erros === 0) {
            Swal.fire({
                title: "Sucesso!",
                html: `Todos os <b>${sucesso}</b> lançamento(s) foram conciliados com sucesso.`,
                icon: "success",
            });
        } else if (sucesso > 0) {
            Swal.fire({
                title: "Concluído com avisos",
                html: `Conciliados: <b>${sucesso}</b><br>Erros: <b>${erros}</b>`,
                icon: "warning",
            });
        } else {
            Swal.fire("Falha", "Não foi possível conciliar os lançamentos selecionados.", "error");
        }

        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
        atualizarBotoesAcao();
    });

    // Desconciliar lançamentos selecionados
    $("#btnDesconciliar").on("click", async () => {
        const ids = tabela.column(0).checkboxes.selected().toArray();

        if (ids.length === 0) {
            Swal.fire("Atenção", "Selecione ao menos um lançamento para desconciliar.", "warning");
            return;
        }

        const confirm = await Swal.fire({
            title: "Confirmar Desconciliação",
            html: `Deseja desconciliar <b>${ids.length}</b> lançamento(s)?`,
            icon: "question",
            showCancelButton: true,
            confirmButtonText: "Sim, desconciliar",
            cancelButtonText: "Cancelar",
        });

        if (!confirm.isConfirmed) return;

        Swal.fire({
            title: "Processando...",
            text: `Desconciliando 0 de ${ids.length} lançamentos`,
            allowOutsideClick: false,
            didOpen: () => Swal.showLoading(),
        });

        let sucesso = 0;
        let erros = 0;
        const avisos = [];

        for (let i = 0; i < ids.length; i++) {
            const id = ids[i];
            Swal.update({ text: `Desconciliando ${i + 1} de ${ids.length} lançamentos` });
            const res = await api_requisicao("PUT", "/conciliacoes/desconciliar/" + id, { desconciliar: true });
            // Sem permissão (Desconciliar ou mês anterior ao atual): para e mostra o caminho
            if (res.status === 403) {
                tabela.ajax.reload(null, false);
                avisarErroApi(res, "Acesso Negado");
                return;
            }
            if (res.ok) {
                sucesso++;
            } else {
                erros++;
                if (res.mensagem) avisos.push(res.mensagem);
            }
        }

        if (avisos.length) {
            Swal.fire({
                title: sucesso ? "Concluído com avisos" : "Nenhum lançamento desconciliado",
                html: `Desconciliados: <b>${sucesso}</b><br>Não desconciliados: <b>${erros}</b><ul class="text-left small mt-2 mb-0">${avisos.map((m) => `<li>${escapar(m)}</li>`).join("")}</ul>`,
                icon: "warning",
            });
        } else if (erros === 0) {
            Swal.fire({
                title: "Sucesso!",
                html: `Todos os <b>${sucesso}</b> lançamento(s) foram desconciliados com sucesso.`,
                icon: "success",
            });
        } else if (sucesso > 0) {
            Swal.fire({
                title: "Concluído com avisos",
                html: `Desconciliados: <b>${sucesso}</b><br>Erros: <b>${erros}</b>`,
                icon: "warning",
            });
        } else {
            Swal.fire("Falha", "Não foi possível desconciliar os lançamentos selecionados.", "error");
        }

        tabela.column(0).checkboxes.deselectAll();
        tabela.ajax.reload(null, false);
        atualizarBotoesAcao();
    });

    // Módulo OFX
    inicializarModuloOfx();

    // Verificação de contas Open Finance
    verificarBotaoOpenFinance();

    $("#btnOpenFinance").on("click", (e) => {
        e.preventDefault();
        $("#modalContasOpenFinance").modal("show");
        carregarResumoContasOpenFinance();
    });

    $("#btnRecarregarContasOpenFinance").on("click", (e) => {
        e.preventDefault();
        carregarResumoContasOpenFinance();
    });

    $("#btnSincronizarOpenFinanceAgora").on("click", async function (e) {
        e.preventDefault();
        const $btn = $(this);
        const $icon = $("#iconSyncOpenFinance");

        const confirm = await Swal.fire({
            title: "Sincronizar Extratos Open Finance?",
            text: "A rotina irá consultar a API bancária para todas as contas habilitadas e importar as movimentações.",
            icon: "question",
            showCancelButton: true,
            confirmButtonText: '<i class="fas fa-sync-alt mr-1"></i> Sincronizar Agora',
            cancelButtonText: "Cancelar",
            confirmButtonColor: "#17a2b8",
        });

        if (!confirm.isConfirmed) return;

        try {
            $btn.prop("disabled", true);
            $icon.addClass("fa-spin");

            Swal.fire({
                title: "Sincronizando extratos...",
                text: "Consultando API bancária e processando transações. Por favor, aguarde.",
                allowOutsideClick: false,
                allowEscapeKey: false,
                didOpen: () => Swal.showLoading(),
            });

            const res = await gravarApi("POST", "/conciliacoes/open_finance/sincronizar", {});

            let msgComplementar = "";
            if (res && res.resultados && res.resultados.length > 0) {
                const totalNovas = res.resultados.reduce((acc, r) => acc + (r.novasTransacoes || r.novas || 0), 0);
                const totalIgnoradas = res.resultados.reduce((acc, r) => acc + (r.transacoesIgnoradas || r.ignoradas || 0), 0);
                const protocolosCriados = res.resultados.filter((r) => r.status === "protocolo_solicitado").length;
                const protocolosProcessando = res.resultados.filter((r) => r.status === "protocolo_em_processamento").length;

                let detalhes = [];
                if (totalNovas > 0) detalhes.push(`<strong>Novas transações:</strong> ${totalNovas}`);
                if (totalIgnoradas > 0) detalhes.push(`<strong>Já importadas:</strong> ${totalIgnoradas}`);
                if (protocolosCriados > 0) detalhes.push(`<strong>Protocolos solicitados:</strong> ${protocolosCriados}`);
                if (protocolosProcessando > 0) detalhes.push(`<strong>Em processamento bancário:</strong> ${protocolosProcessando}`);

                if (detalhes.length > 0) {
                    msgComplementar = `<div class="mt-2 text-left small text-muted border-top pt-2">${detalhes.join("<br>")}</div>`;
                }
            }

            Swal.fire({
                title: "Sincronização Concluída!",
                html: `<p class="mb-1">${res.message || "Extratos sincronizados com sucesso!"}</p>${msgComplementar}`,
                icon: "success",
            });

            await carregarResumoContasOpenFinance();
        } catch (error) {
            console.error("Erro na sincronização manual:", error);
            if (error.status === 403) { avisarErroApi({ status: 403, mensagem: error.message }); return; } // sem permissão: mensagem da API com o caminho
            Swal.fire({
                title: "Erro na Sincronização",
                text: error.message || "Ocorreu um erro ao comunicar com a API do Open Finance.",
                icon: "error",
            });
        } finally {
            $btn.prop("disabled", false);
            $icon.removeClass("fa-spin");
        }
    });

    atualizarBotoesAcao();
    $("#filtro_texto").trigger("focus");
});