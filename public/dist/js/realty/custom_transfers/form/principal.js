import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { buscarFornecedor, textoFornecedor } from "../../../helpers/buscas/fornecedor.js";
import { buscarCliente, textoCliente } from "../../../helpers/buscas/cliente.js";
import { escapar, dataBr, moeda, tabela } from "../../../helpers/acoes_registro.js";
import { carregarResumo, blocoTotais, blocoTipos } from "../utils/detalhe.js";
import { imprimirRelatorio, lembrar } from "../utils/acoes.js";

/*
 * Apuração do Repasse personalizado (desktop: u_relRepassePersonalizado.pas), um módulo para os três modos:
 *   - create: nova apuração (o "Novo" do desktop): empresa (a do login com o parâmetro "Exigir empresa"), proprietário,
 *     locatário, ordem de repasse ou período de pagamento (o mês atual, como o desktop) e "Exibir detalhes dos extras";
 *   - edit: reapurar (o "Alterar" do desktop), com os filtros do relatório;
 *   - view: filtros, totais, itens apurados e o histórico, com "Imprimir" e "Reapurar".
 * Ao apurar, a API grava (ou responde 422 sem resultado, 409 com o relatório que já tem o período) e a tela abre a
 * visualização do relatório, que oferece imprimir.
 */

const urlBase = () => window.base_url || "";
let modo = "create";
let alterado = false;

const pad = (n) => String(n).padStart(2, "0");
const isoData = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
function fimDoMes(iso) {
    const [a, m] = iso.split("-").map(Number);
    return `${iso.slice(0, 7)}-${pad(new Date(a, m, 0).getDate())}`;
}

function mostrarCampo(campo, codigo, texto) {
    $(`#${campo}`).val(codigo || "");
    $(`#${campo}_texto`).val(codigo ? texto : "");
    const botao = { proprietario: "#btnLimparProprietario", locatario: "#btnLimparLocatario", ordem_repasse: "#btnLimparOrdem" }[campo];
    $(botao).toggleClass("d-none", !codigo);
}

/** Com a ordem de repasse, a empresa e o período são os da ordem (campos travados); sem ela, o período é digitado. */
function aplicarOrdem(ordem) {
    const comOrdem = !!ordem;
    if (comOrdem) {
        if ($(`#filial option[value="${ordem.filial}"]`).length) $("#filial").val(String(ordem.filial));
        $("#data_pag_inicial").val(ordem.data_pgto_inicial || "");
        $("#data_pag_final").val(ordem.data_pgto_final || "");
    }
    if (modo !== "view") $("#filial, #data_pag_inicial, #data_pag_final").prop("disabled", comOrdem);
    $("label[for=data_pag_inicial], label[for=data_pag_final]").toggleClass("obrigatorio", !comOrdem);
    $("#ajuda_periodo").text(comOrdem
        ? "Período de pagamento da ordem de repasse (só para consulta): entram os títulos de repasse da ordem."
        : "Sem ordem de repasse, entram os títulos de repasse pagos neste período. Ao mudar a data inicial, a final vai para o fim do mês.");
}

/** Empresas liberadas e a empresa inicial da apuração (parâmetro "Exigir empresa"). */
async function carregarOpcoes() {
    const r = await api_get("/repasse_personalizado/opcoes").catch(() => null);
    (r && Array.isArray(r.empresas) ? r.empresas : []).forEach((e) => $("#filial").append(new Option(`${e.filial} - ${e.nome}`, e.filial)));
    return r || {};
}

function preencher(r) {
    lembrar(r);
    if (r.filial && !$(`#filial option[value="${r.filial}"]`).length) $("#filial").append(new Option(`${r.filial} - ${r.empresa_nome}`, r.filial));
    $("#filial").val(String(r.filial || 0));
    mostrarCampo("proprietario", r.proprietario, `${r.proprietario} - ${r.proprietario_nome}`);
    mostrarCampo("locatario", r.locatario, `${r.locatario} - ${r.locatario_nome}`);
    mostrarCampo("ordem_repasse", r.ordem_repasse, `${r.ordem_repasse}${r.ordem_descricao ? ` - ${r.ordem_descricao}` : ""}`);
    $("#data_pag_inicial").val(r.data_pag_inicial || "");
    $("#data_pag_final").val(r.data_pag_final || "");
    $("#exibir_extras").prop("checked", r.exibir_extras !== "N");
    aplicarOrdem(r.ordem_repasse ? { filial: r.filial, data_pgto_inicial: r.data_pag_inicial, data_pgto_final: r.data_pag_final } : null);
}

/** Totais e itens apurados (visualização). */
async function mostrarResultado(r) {
    $("#resultado_totais").html(blocoTotais(r));
    $("#resultado_tipos").html(blocoTipos(r));
    $("#resultado_apuracao").html(`${escapar(r.qtd_itens)} ${r.qtd_itens === 1 ? "item" : "itens"} de ${escapar(r.qtd_proprietarios)} proprietário(s)
        em ${escapar(r.qtd_ordens_repasse)} ordem(ns) de repasse · apurado por ${escapar(r.usuario_nome || "—")} em ${dataBr(r.data_cadastro)}
        ${r.somente_liberadas ? "<br>Relatório de todas as empresas: só as empresas liberadas para você." : ""}`);
    $("#repasse_subtitulo").text(`${r.proprietario ? r.proprietario_nome : "Todos os proprietários"} · ${r.periodo_texto}`);

    const resposta = await api_requisicao("GET", `/repasse_personalizado/${encodeURIComponent(r.id)}/itens`);
    if (!resposta.ok) {
        $("#itens_lista").html(`<div class="alert alert-warning mb-0">${escapar(resposta.mensagem || "Não foi possível carregar os itens agora.")}</div>`);
        return;
    }
    const itens = resposta.dados.itens || [];
    $("#itens_qtd").text(`(${itens.length.toLocaleString("pt-BR")})`);
    const d = (v) => `<td class="text-right text-nowrap grid-numero">${Number(v) ? moeda(v) : ""}</td>`;
    let proprietarioAnterior = null;
    const linhas = [];
    itens.forEach((i) => {
        if (i.proprietario !== proprietarioAnterior) {
            linhas.push(`<tr class="table-active"><td colspan="13"><b>${escapar(i.proprietario)} - ${escapar(i.proprietario_nome)}</b></td></tr>`);
            proprietarioAnterior = i.proprietario;
        }
        linhas.push(`<tr>
            <td class="text-nowrap">${escapar(i.data_refer)}</td>
            <td>${escapar(i.filial)}</td>
            <td class="grid-numero">${escapar(i.ordem_repasse)}</td>
            <td>${escapar(i.lista_imoveis)}</td>
            <td>${i.locatario ? `${escapar(i.locatario)} - ${escapar(i.locatario_apelido || i.locatario_nome)}` : ""}</td>
            <td>${escapar(i.tipo_nome)}</td>
            <td class="text-nowrap">${dataBr(i.vencimento)}</td>
            ${d(i.aluguel_bruto)}${d(i.desconto)}${d(i.ir)}${d(i.taxa)}
            <td class="text-right text-nowrap grid-numero"><b>${moeda(i.repasse)}</b></td>
            ${d(i.outros)}
        </tr>`);
    });
    $("#itens_lista").html(tabela([
        ["Refer."], ["Empresa"], ["Ordem"], ["Imóvel(is)"], ["Locatário"], ["Tipo"], ["Vencimento"],
        ["Aluguel bruto", true], ["Desconto", true], ["I.R.", true], ["Tx Adm.", true], ["Valor repasse", true], ["Outros", true],
    ], linhas, "Nenhum item nas empresas liberadas para você."));
}

/** Validação da tela: lista todos os campos pendentes numa mensagem e foca o primeiro. */
function validar() {
    const pendentes = [];
    if (!$("#ordem_repasse").val()) {
        const ini = $("#data_pag_inicial").val();
        const fim = $("#data_pag_final").val();
        if (!ini) pendentes.push(["#data_pag_inicial", "Pagamento de"]);
        if (!fim) pendentes.push(["#data_pag_final", "Pagamento até"]);
        if (ini && fim && ini > fim) pendentes.push(["#data_pag_inicial", "A data inicial do pagamento é maior que a final"]);
    }
    if (!pendentes.length) return true;
    Swal.fire({ icon: "warning", title: "Confira os campos", html: `Informe o período de pagamento ou a ordem de repasse:<br><b>${pendentes.map((p) => escapar(p[1])).join("<br>")}</b>` })
        .then(() => $(pendentes[0][0]).trigger("focus"));
    return false;
}

async function apurar() {
    if (!validar()) return;
    const id = $("#id").val();
    const corpo = {
        id: id ? Number(id) : 0,
        filial: Number($("#filial").val()) || 0,
        proprietario: Number($("#proprietario").val()) || 0,
        locatario: Number($("#locatario").val()) || 0,
        ordem_repasse: Number($("#ordem_repasse").val()) || 0,
        data_pag_inicial: $("#data_pag_inicial").val(),
        data_pag_final: $("#data_pag_final").val(),
        exibir_extras: $("#exibir_extras").is(":checked") ? "S" : "N",
    };
    const $botao = $("#btn_apurar").prop("disabled", true);
    const resultado = await api_requisicao("POST", "/repasse_personalizado/apurar", corpo);
    $botao.prop("disabled", false);
    if (!resultado.ok) {
        // Período já apurado: oferece abrir o relatório que já tem esses filtros
        if (resultado.status === 409 && resultado.dados && resultado.dados.relatorio) {
            const r = await Swal.fire({
                icon: "info", title: "Período já apurado", text: resultado.mensagem,
                showCancelButton: true, confirmButtonText: `Abrir o relatório ${resultado.dados.relatorio}`, cancelButtonText: "Fechar",
            });
            if (r.isConfirmed) {
                alterado = false;
                location.href = `${urlBase()}/realty/custom_transfers/view/${resultado.dados.relatorio}`;
            }
            return;
        }
        if (resultado.status === 422 && !(resultado.dados && resultado.dados.erros)) {
            Swal.fire({ icon: "info", title: "Apurar", text: resultado.mensagem });
            return;
        }
        avisarErroApi(resultado, "Não foi possível apurar");
        return;
    }
    alterado = false;
    location.href = `${urlBase()}/realty/custom_transfers/view/${resultado.dados.id}?apurado=1`;
}

function ligarBuscas() {
    const marcar = () => { alterado = true; };
    $("#btnBuscarProprietario, #proprietario_texto").on("click", () => {
        if (modo === "view") return;
        buscarFornecedor({
            titulo: "Selecionar proprietário",
            params: {},
            temValor: () => !!$("#proprietario").val(),
            aoSelecionar: (r) => { mostrarCampo("proprietario", r.codigo, textoFornecedor(r)); marcar(); },
            aoLimpar: () => { mostrarCampo("proprietario", "", ""); marcar(); },
        });
    });
    $("#btnLimparProprietario").on("click", () => { mostrarCampo("proprietario", "", ""); marcar(); });
    $("#btnBuscarLocatario, #locatario_texto").on("click", () => {
        if (modo === "view") return;
        buscarCliente({
            titulo: "Selecionar locatário",
            params: {},
            temValor: () => !!$("#locatario").val(),
            aoSelecionar: (r) => { mostrarCampo("locatario", r.codigo, textoCliente(r)); marcar(); },
            aoLimpar: () => { mostrarCampo("locatario", "", ""); marcar(); },
        });
    });
    $("#btnLimparLocatario").on("click", () => { mostrarCampo("locatario", "", ""); marcar(); });

    // Ordens de repasse das empresas liberadas (da empresa escolhida, como o desktop)
    $("#btnBuscarOrdem, #ordem_repasse_texto").on("click", () => {
        if (modo === "view") return;
        abrirBusca({
            titulo: "Selecionar ordem de repasse",
            endpoint: "/repasse_personalizado/ordens_repasse",
            params: () => (Number($("#filial").val()) && !$("#ordem_repasse").val() ? { filial: $("#filial").val() } : {}),
            placeholder: "Número ou descrição da ordem",
            ordem: { campo: "codigo", ordem: "desc" },
            item: (o) => ({
                codigo: o.codigo,
                titulo: `${o.codigo} - ${o.descricao || "Ordem de repasse"}`,
                subtitulo: o.empresa_nome ? `Empresa ${o.filial} - ${o.empresa_nome}` : `Empresa ${o.filial}`,
                detalhes: [
                    { icone: "fa-calendar-alt", texto: o.data_pgto_inicial ? `Pagamentos de ${dataBr(o.data_pgto_inicial)} a ${dataBr(o.data_pgto_final)}` : "" },
                    { icone: "fa-flag", texto: o.situacao_nome },
                ],
                selo: o.situacao === "F" ? { texto: "Faturada", cor: "success" } : null,
            }),
            temValor: () => !!$("#ordem_repasse").val(),
            aoSelecionar: (o) => { mostrarCampo("ordem_repasse", o.codigo, `${o.codigo} - ${o.descricao}`); aplicarOrdem(o); marcar(); },
            aoLimpar: () => { mostrarCampo("ordem_repasse", "", ""); aplicarOrdem(null); marcar(); },
        });
    });
    $("#btnLimparOrdem").on("click", () => { mostrarCampo("ordem_repasse", "", ""); aplicarOrdem(null); marcar(); });

    // Como o desktop: a data inicial leva a final para o fim do mês
    $("#data_pag_inicial").on("change", function () {
        if (/^\d{4}-\d{2}-\d{2}$/.test(this.value)) $("#data_pag_final").val(fimDoMes(this.value));
    });
    $("#form-repasse").on("change input", "select, input", marcar);
}

export async function iniciarFormulario(modoTela) {
    modo = modoTela;
    const opcoes = await carregarOpcoes();
    const id = $("#id").val();
    ligarBuscas();

    if (modo === "create") {
        // Parâmetro "Exigir empresa": a empresa do login; período: o mês atual (como o desktop)
        if (Number(opcoes.filial_inicial)) $("#filial").val(String(opcoes.filial_inicial));
        const hoje = new Date();
        const inicio = isoData(new Date(hoje.getFullYear(), hoje.getMonth(), 1));
        $("#data_pag_inicial").val(inicio);
        $("#data_pag_final").val(fimDoMes(inicio));
        aplicarOrdem(null);
    } else {
        let r;
        try {
            r = await carregarResumo(id);
        } catch (erro) {
            await Swal.fire({ icon: "warning", title: "Repasse personalizado", html: erro.status === 403 ? erro.mensagem : escapar(erro.mensagem) });
            location.href = `${urlBase()}/realty/custom_transfers`;
            return;
        }
        preencher(r);
        if (modo === "view") {
            await mostrarResultado(r);
            $("#btn_imprimir").on("click", () => imprimirRelatorio(r));
            // Logo depois da apuração, como o desktop: "Deseja imprimir o relatório?"
            if (new URLSearchParams(location.search).get("apurado") === "1") {
                history.replaceState(null, "", location.pathname);
                const pergunta = await Swal.fire({
                    icon: "success", title: "Apuração gerada com sucesso",
                    html: `Relatório ${escapar(r.id)}: ${escapar(r.qtd_itens)} item(ns) de ${escapar(r.qtd_proprietarios)} proprietário(s).<br>Deseja imprimir o relatório?`,
                    showCancelButton: true, confirmButtonText: "Imprimir", cancelButtonText: "Agora não",
                });
                if (pergunta.isConfirmed) imprimirRelatorio(r);
            }
        }
        iniciarHistorico({ tabela: "ordem_repasse_personalizado", registroId: id });
    }

    if (modo !== "view") {
        $("#btn_apurar").on("click", apurar);
        alterado = false;
        window.addEventListener("beforeunload", (e) => {
            if (!alterado) return;
            e.preventDefault();
            e.returnValue = "";
        });
    }
}
