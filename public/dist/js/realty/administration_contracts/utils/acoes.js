import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda, dataBr, base, itensMenu as montarItens, janela, consultar, falhou, tabela } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do contrato de administração (linha da listagem e prévia), com as ações do menu de contexto da
 * consulta do desktop (u_consultaContratoAdm.pas) que fazem sentido na web:
 *   - Consultar: lançamentos extras (aba Extras do desktop) e registros do contrato (cancelamento, duplicação);
 *   - Imprimir (448.05): ficha do contrato; contrato e procuração do proprietário só para a empresa com o modelo;
 *   - Ações: alterar ou zerar a taxa de administração de um proprietário (448.03), duplicar o contrato
 *     (448.07 + 448.02) e cancelar o contrato com motivo (448.06).
 * Sem a permissão o item aparece e o clique mostra o aviso (data-aviso-<ação> da .tela); a API confere de novo.
 */

const contratos = new Map();
let aoMudar = null;
const comModelos = () => document.querySelector(".tela")?.dataset.modelos === "1";
const num = (v) => Number(v || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const SITUACOES_EXTRA = { A: "warning", P: "info", F: "success", C: "secondary" };

/** O que fazer depois de mudar um contrato (recarregar a grid e a prévia). */
export function configurarAcoes({ depoisDeMudar }) {
    aoMudar = depoisDeMudar || null;
}

export function lembrar(r) {
    if (!r || r.codigo === undefined) return;
    contratos.set(String(r.codigo), { ...(contratos.get(String(r.codigo)) || {}), ...r });
}

export function itensMenu(r) {
    lembrar(r);
    const imprimir = [["ficha", "fa-file-alt", "Ficha do contrato"]];
    if (comModelos()) {
        imprimir.push(["contrato", "fa-file-signature", "Contrato de administração"]);
        imprimir.push(["procuracao", "fa-stamp", "Procuração do proprietário"]);
    }
    const acoes = [["taxa", "fa-percent", "Alterar ou zerar a taxa de administração"]];
    if (r.situacao !== "C" && !r.data_duplicacao) acoes.push(["duplicar", "fa-copy", "Duplicar (renovar) o contrato"]);
    if (r.situacao !== "C") acoes.push(["cancelar", "fa-ban", "Cancelar o contrato"]);
    return montarItens([
        ["Consultar", [["extras", "fa-plus-circle", "Lançamentos extras"], ["registros", "fa-history", "Registros do contrato"]]],
        ["Imprimir", imprimir],
        ["Ações", acoes],
    ], { atributo: "acao-contrato", codigo: r.codigo });
}

const titulo = (r) => `Contrato ${escapar(r.codigo)}${r.imovel_nome ? ` · ${escapar(r.imovel_nome)}` : ""}`;
const abrirDocumento = (modelo, r, extra = "") => window.open(`${base()}/realty/administration_contracts/documento/${modelo}/${encodeURIComponent(r.codigo)}${extra}`, "_blank", "noopener");

/** Lançamentos extras do contrato (tabela usada na janela e no formulário). */
export function tabelaExtras(lista) {
    const linhas = lista.map((x) => `<tr>
        <td class="text-nowrap">${dataBr(x.referencia) ? dataBr(x.referencia).slice(3) : "—"}</td>
        <td>${escapar(x.servico_nome || `Serviço ${x.servico}`)}${x.observacao ? `<div class="grid-subtitulo">${escapar(x.observacao)}</div>` : ""}</td>
        <td>${escapar(x.proprietario_nome || "")}</td>
        <td class="text-right grid-numero text-nowrap ${x.deb_cre === "C" ? "text-success" : ""}">${x.deb_cre === "C" ? "+" : "−"} ${moeda(x.valor)}</td>
        <td><span class="badge badge-${SITUACOES_EXTRA[x.situacao] || "light"}">${escapar(x.situacao_nome)}</span></td></tr>`);
    return tabela([["Referência"], ["Serviço"], ["Proprietário"], ["Valor", 1], ["Situação"]], linhas, "Nenhum lançamento extra neste contrato.");
}

/** Registros do contrato (contrato_adm_auditoria). */
export function tabelaRegistros(lista) {
    const linhas = lista.map((x) => `<tr><td class="text-nowrap">${dataBr(x.data) || "—"} ${escapar(x.hora || "")}</td><td style="white-space:pre-line">${escapar(x.mensagem)}</td>
        <td>${escapar(x.usuario_nome || (x.usuario ? `Usuário ${x.usuario}` : ""))}</td><td>${escapar(x.tipo)}</td></tr>`);
    return tabela([["Data"], ["Registro"], ["Usuário"], ["Tipo"]], linhas, "Nenhum registro neste contrato.");
}

async function extras(r) {
    const $m = janela("Lançamentos extras", `${titulo(r)} · serviços cobrados (−) ou creditados (+) ao proprietário`, "modal-lg");
    try { $m.find(".modal-body").html(tabelaExtras((await consultar(`/contrato_adm/${encodeURIComponent(r.codigo)}/extras`)).data)); } catch (erro) { falhou($m, erro); }
}

async function registros(r) {
    const $m = janela("Registros do contrato", `${titulo(r)} · cancelamento, duplicação e observações`, "modal-lg");
    try { $m.find(".modal-body").html(tabelaRegistros((await consultar(`/contrato_adm/${encodeURIComponent(r.codigo)}/registros`)).data)); } catch (erro) { falhou($m, erro); }
}

/** Procuração: escolhe o proprietário do contrato. */
async function procuracao(r) {
    const $m = janela("Procuração do proprietário", `${titulo(r)} · escolha o proprietário`, "modal-md");
    let d;
    try { d = await consultar(`/contrato_adm/${encodeURIComponent(r.codigo)}`); } catch (erro) { return falhou($m, erro); }
    if (!d.proprietarios.length) return $m.find(".modal-body").html('<p class="text-muted mb-0">O contrato não tem proprietários.</p>');
    $m.find(".modal-body").html(d.proprietarios.map((p) => `
        <button type="button" class="btn btn-light border btn-block text-left mb-2 btn-procuracao" data-fornecedor="${p.fornecedor}">
            <div class="grid-titulo">${escapar(p.nome || `Fornecedor ${p.fornecedor}`)}${p.principal === "S" ? ' <span class="badge badge-primary">Principal</span>' : ""}</div>
            <div class="grid-subtitulo">Cód. ${escapar(p.fornecedor)}${p.cnpj ? ` · ${escapar(p.cnpj)}` : ""} · quota ${num(p.quota)}%</div>
        </button>`).join(""));
    $m.on("click", ".btn-procuracao", function () {
        abrirDocumento("procuracao", r, `?proprietario=${encodeURIComponent($(this).data("fornecedor"))}`);
        $m.modal("hide");
    });
}

/** Alterar ou zerar a taxa de administração de cada proprietário. */
async function taxaAdm(r) {
    const $m = janela("Taxa de administração", `${titulo(r)} · a taxa é descontada do aluguel repassado a cada proprietário`, "modal-lg");
    const desenhar = (proprietarios) => {
        const linhas = proprietarios.map((p) => `<tr>
            <td>${escapar(p.nome || `Fornecedor ${p.fornecedor}`)}${p.principal === "S" ? ' <span class="badge badge-primary">Principal</span>' : ""}<div class="grid-subtitulo">Cód. ${escapar(p.fornecedor)} · quota ${num(p.quota)}%</div></td>
            <td class="text-right grid-numero text-nowrap">${num(p.taxa_adm)}%</td>
            <td style="width:150px"><input type="number" class="form-control form-control-sm text-right campo-taxa" data-fornecedor="${p.fornecedor}" min="0" max="100" step="0.01" inputmode="decimal" value="${Number(p.taxa_adm) || 0}"></td>
            <td class="text-right text-nowrap">
                <button type="button" class="btn btn-sm btn-primary btn-gravar-taxa" data-fornecedor="${p.fornecedor}">Gravar</button>
                <button type="button" class="btn btn-sm btn-light border btn-zerar-taxa" data-fornecedor="${p.fornecedor}" ${Number(p.taxa_adm) === 0 ? "disabled" : ""}>Zerar</button>
            </td></tr>`);
        $m.find(".modal-body").html(tabela([["Proprietário"], ["Taxa atual", 1], ["Nova taxa (%)"], [""]], linhas, "O contrato não tem proprietários."));
    };
    let d;
    try { d = await consultar(`/contrato_adm/${encodeURIComponent(r.codigo)}`); } catch (erro) { return falhou($m, erro); }
    desenhar(d.proprietarios);
    const gravar = async (fornecedor, valor) => {
        const p = d.proprietarios.find((x) => String(x.fornecedor) === String(fornecedor));
        const nova = Number(String(valor).replace(",", "."));
        if (!Number.isFinite(nova) || nova < 0 || nova > 100) return toastr["warning"]("Informe uma taxa entre 0 e 100%.");
        const confirma = await Swal.fire({
            icon: "question",
            title: nova === 0 ? "Zerar a taxa de administração?" : "Alterar a taxa de administração?",
            html: `${escapar(p.nome)}<br>Imóvel ${escapar(d.imovel_nome)}: de <b>${num(p.taxa_adm)}%</b> para <b>${num(nova)}%</b>`,
            showCancelButton: true, confirmButtonText: "Confirmar", cancelButtonText: "Cancelar",
        });
        if (!confirma.isConfirmed) return;
        const resultado = await api_requisicao("PUT", `/contrato_adm/${encodeURIComponent(r.codigo)}/taxa`, { fornecedor: Number(fornecedor), taxa_adm: nova });
        if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível alterar a taxa");
        toastr["success"](resultado.dados.message, "Sucesso");
        d.proprietarios = resultado.dados.proprietarios;
        desenhar(d.proprietarios);
        if (aoMudar) aoMudar(r.codigo);
    };
    $m.on("click", ".btn-gravar-taxa", function () { gravar($(this).data("fornecedor"), $m.find(`.campo-taxa[data-fornecedor="${$(this).data("fornecedor")}"]`).val()); });
    $m.on("click", ".btn-zerar-taxa", function () { gravar($(this).data("fornecedor"), 0); });
}

/** Cancelar: avisos do desktop (locação ativa, extras em aberto, títulos a pagar) e motivo obrigatório. */
async function cancelar(r) {
    const pend = await api_requisicao("GET", `/contrato_adm/${encodeURIComponent(r.codigo)}/pendencias`);
    if (!pend.ok) return avisarErroApi(pend, "Não foi possível conferir o contrato");
    const p = pend.dados;
    const avisos = [];
    if (p.locacao) avisos.push(`O imóvel tem o contrato de locação ${escapar(p.locacao.codigo)} ativo (${escapar(p.locacao.locatario_nome)}).`);
    if (p.extras_abertos) avisos.push(`${p.extras_abertos} lançamento(s) extra(s) em aberto ou em prévia serão cancelados.`);
    if (p.titulos_pendentes && p.titulos_pendentes.qtd) avisos.push(`Há ${p.titulos_pendentes.qtd} título(s) a pagar em aberto gerados pelas ordens de repasse (${moeda(p.titulos_pendentes.valor)}).`);
    const resposta = await Swal.fire({
        icon: "warning",
        title: `Cancelar o contrato ${escapar(r.codigo)}?`,
        html: `<p class="mb-2">${escapar(p.imovel_nome || "")}. O contrato fica inativo, com a data de hoje como cancelamento; os lançamentos extras não faturados são cancelados.</p>
            ${avisos.length ? `<ul class="text-left small mb-2">${avisos.map((a) => `<li>${a}</li>`).join("")}</ul>` : ""}`,
        input: "textarea",
        inputLabel: "Motivo do cancelamento",
        inputPlaceholder: "Ex.: o proprietário vendeu o imóvel",
        inputAttributes: { maxlength: 2000 },
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o motivo do cancelamento." : undefined),
        showCancelButton: true,
        confirmButtonText: "Cancelar o contrato",
        confirmButtonColor: "#dc3545",
        cancelButtonText: "Voltar",
    });
    if (!resposta.isConfirmed) return;
    const resultado = await api_requisicao("PUT", `/contrato_adm/${encodeURIComponent(r.codigo)}/cancelar`, { motivo: resposta.value });
    if (!resultado.ok) return avisarErroApi(resultado, "Não foi possível cancelar o contrato");
    lembrar({ codigo: r.codigo, situacao: "C" });
    toastr["success"](resultado.dados.message, "Sucesso");
    if (aoMudar) aoMudar(r.codigo);
}

export function ligarAcoesContrato() {
    $(document).on("click", "[data-acao-contrato]", function (e) {
        e.preventDefault();
        const acao = $(this).data("acao-contrato");
        const r = contratos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        switch (acao) {
            case "extras": extras(r); break;
            case "registros": registros(r); break;
            case "ficha": abrirDocumento("ficha", r); break;
            case "contrato": abrirDocumento("contrato", r); break;
            case "procuracao": procuracao(r); break;
            case "taxa": taxaAdm(r); break;
            case "duplicar": location.href = `${base()}/realty/administration_contracts/create?duplicar=${encodeURIComponent(r.codigo)}`; break;
            case "cancelar": cancelar(r); break;
            default: break;
        }
    });
}
