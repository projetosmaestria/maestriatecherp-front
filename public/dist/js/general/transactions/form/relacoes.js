import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { buscarRegraCfop, sufixoRegraCfop } from "../../../helpers/buscas/regra_cfop.js";
import { buscarGrupoServico } from "../../../helpers/buscas/grupo.js";

/*
 * Cards "CFOP relacional (importação de XML)" e "Grupos de serviço aceitos" do cadastro de transações. As listas vão
 * no mesmo POST/PUT da transação (relacoes_cfop: [{ regra, cfop }], grupos_servico: [código]) e a API confere tudo de
 * novo (services/geral/transacao_relacoes.js):
 *   - CFOP relacional: uma linha por regra preenchida (CFOP01–CFOP08) com os CFOPs do documento ligados a ela; o
 *     usuário digita o CFOP completo (5102) ou escolhe pela busca de regras, e vale o final de 3 dígitos. Um final só
 *     pode estar em uma regra. Relações sem regra (gravadas pelo SAX desktop) ficam num grupo à parte para passar
 *     para uma regra ou remover; ao salvar, as que sobrarem saem. Regra trocada ou retirada: as relações dela saem,
 *     com aviso. Desabilitado no tipo Complemento, como o desktop.
 *   - Grupos de serviço: lista da busca compartilhada (vazia = aceita todos); só com "Aceita serviços".
 *
 *   iniciarRelacoes({ modo, aoAlterar })
 *   carregarRelacoes(t, regras, valores)      t: resposta de GET /transacoes/:id (relacoes_cfop, grupos_servico)
 *   atualizarRelacoes(regras, valores)        a cada mudança da tela: regras = [{ n, codigo, texto }]
 *   coletarRelacoes()                         campos para o corpo da gravação
 *   pendenciasRelacoes()                      [{ campo, texto }] para a validação da tela
 */

const PRIMEIRO_DIGITO = { E: "1", S: "5" };
const escapar = (texto) => String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

let modo = "view";
let aoAlterar = () => {};
let relacoes = []; // [{ regra, cfop: "102", descricao }]
let semRegra = []; // relações cuja regra não está na transação
let grupos = []; // [{ codigo, nome }]
let regras = []; // [{ n, codigo, texto }]
let entSai = "";
let complemento = false;
let aceitaServicos = true;
let carregado = false;

const leitura = () => modo === "view";
const rotuloCfop = (cfop) => `x.${cfop}`;
const regraDe = (codigo) => regras.find((r) => r.codigo === codigo);
const rotuloRegra = (r) => `Regra ${r.n}${r.texto ? ` · ${PRIMEIRO_DIGITO[entSai] || "x"}.${escapar(r.texto)}` : ""}`;
const alterar = () => aoAlterar();

function conflitos() {
    const porCfop = {};
    relacoes.forEach((r) => {
        porCfop[r.cfop] = porCfop[r.cfop] || [];
        if (!porCfop[r.cfop].includes(r.regra)) porCfop[r.cfop].push(r.regra);
    });
    return Object.entries(porCfop).filter(([, lista]) => lista.length > 1).map(([cfop, lista]) => ({ cfop, regras: lista }));
}

// ---------- Desenho ----------

function etiqueta(texto, { remover = "", conflito = false, dados = "" } = {}) {
    const botao = remover && !leitura() && !complemento
        ? `<button type="button" class="close ${remover}" ${dados} aria-label="Remover"><span aria-hidden="true">&times;</span></button>` : "";
    return `<span class="fa-etiqueta${conflito ? " border-danger" : ""}" style="white-space:normal">${texto}${botao}</span>`;
}

function desenharCfop() {
    const $lista = $("#lista_relacoes_cfop");
    if (!$lista.length) return;
    const emConflito = new Set(conflitos().map((c) => c.cfop));
    const bloqueado = leitura() || complemento;

    if (!regras.length) {
        $lista.html('<p class="text-muted mb-2">Preencha as regras de CFOP (card "CFOPs e séries") para ligar os CFOPs do documento a elas.</p>');
    } else {
        $lista.html(regras.map((r) => {
            const daRegra = relacoes.filter((x) => x.regra === r.codigo);
            const etiquetas = daRegra.length
                ? daRegra.map((x) => etiqueta(`<b>${rotuloCfop(x.cfop)}</b>${x.descricao ? `&nbsp;– ${escapar(x.descricao)}` : ""}`, {
                    remover: "rel-remover", conflito: emConflito.has(x.cfop), dados: `data-regra="${r.codigo}" data-cfop="${x.cfop}"`,
                })).join("")
                : '<span class="text-muted small">Nenhum CFOP do documento ligado a esta regra.</span>';
            const adicionar = bloqueado ? "" : `
                <div class="input-group mt-2">
                    <input type="text" class="form-control rel-cfop" data-regra="${r.codigo}" inputmode="numeric" maxlength="5" placeholder="CFOP do documento (ex.: 5102)" aria-label="CFOP do documento para a regra ${r.n}">
                    <div class="input-group-append">
                        <button type="button" class="btn btn-outline-secondary rel-buscar" data-regra="${r.codigo}" title="Escolher pela busca de regras de CFOP"><i class="fas fa-search"></i></button>
                        <button type="button" class="btn btn-outline-primary rel-incluir" data-regra="${r.codigo}" title="Adicionar" aria-label="Adicionar"><i class="fas fa-plus"></i><span class="d-none d-sm-inline ml-1">Adicionar</span></button>
                    </div>
                </div>`;
            return `<div class="border rounded p-2 mb-2" data-regra-relacao="${r.codigo}">
                <div class="font-weight-bold">${rotuloRegra(r)} <small class="text-muted">(cód. ${r.codigo})</small></div>
                <div class="fa-etiquetas mt-1">${etiquetas}</div>${adicionar}</div>`;
        }).join(""));
    }

    // Sem regra: passar para uma regra ou remover
    const $sem = $("#relacoes_sem_regra");
    if (!semRegra.length) $sem.addClass("d-none").empty();
    else {
        const opcoes = regras.map((r) => `<option value="${r.codigo}">${rotuloRegra(r).replace(/<[^>]+>/g, "")}</option>`).join("");
        $sem.removeClass("d-none").html(`<div class="border border-warning rounded p-2 mb-2">
            <div class="font-weight-bold">Sem regra (não usadas na importação)</div>
            <p class="ajuda mt-1 mb-2">CFOPs gravados sem uma regra desta transação (pelo SAX desktop ou de uma regra retirada). ${bloqueado ? "" : "Passe cada um para uma regra ou remova; ao salvar, os que ficarem aqui são removidos."}</p>
            ${semRegra.map((x, i) => `<div class="d-flex flex-wrap align-items-center mb-2" style="gap:.5rem">
                ${etiqueta(`<b>${rotuloCfop(x.cfop)}</b>${x.descricao ? `&nbsp;– ${escapar(x.descricao)}` : ""}`)}
                ${bloqueado || !regras.length ? "" : `<select class="form-control rel-mover" data-indice="${i}" style="max-width:20rem" aria-label="Passar o CFOP ${rotuloCfop(x.cfop)} para a regra">
                    <option value="">Passar para a regra...</option>${opcoes}</select>
                    <button type="button" class="btn btn-outline-danger rel-remover-sem" data-indice="${i}"><i class="fas fa-trash-alt mr-1"></i>Remover</button>`}
            </div>`).join("")}</div>`);
    }

    // Avisos: conflito (correção exigida ao salvar) e tipo Complemento
    const avisos = [];
    if (complemento) avisos.push("No tipo Complemento o CFOP relacional não é usado e não pode ser alterado (como no SAX desktop).");
    conflitos().forEach((c) => avisos.push(`O CFOP <b>${rotuloCfop(c.cfop)}</b> está em mais de uma regra (${c.regras.map((g) => (regraDe(g) ? `regra ${regraDe(g).n}` : `regra ${g}`)).join(" e ")}). Deixe em uma só: a correção é exigida ao salvar.`));
    $("#aviso_relacoes_cfop").toggleClass("d-none", !avisos.length).html(avisos.map((a) => `<div><i class="fas fa-exclamation-triangle mr-1"></i>${a}</div>`).join(""));
}

function desenharGrupos() {
    const $lista = $("#lista_grupos_servico");
    if (!$lista.length) return;
    const bloqueado = leitura() || !aceitaServicos;
    $lista.html(grupos.length
        ? grupos.map((g) => etiqueta(`${escapar(g.nome)} <small class="text-muted">(${g.codigo})</small>`, { remover: bloqueado ? "" : "grupo-remover", dados: `data-codigo="${g.codigo}"` })).join("")
        : `<span class="text-muted">${aceitaServicos ? "Nenhum grupo: a transação aceita serviços de todos os grupos." : "Disponível com \"Aceita serviços\" marcado (card Configuração)."}</span>`);
    $("#btn_grupo_servico").prop("disabled", bloqueado).toggleClass("d-none", leitura());
}

function desenhar() {
    desenharCfop();
    desenharGrupos();
}

// ---------- Ações ----------

function incluirCfop(regra, cfop, descricao) {
    const r = regraDe(regra);
    if (!r) return false;
    if (relacoes.some((x) => x.regra === regra && x.cfop === cfop)) {
        toastr["info"](`O CFOP ${rotuloCfop(cfop)} já está nesta regra.`);
        return false;
    }
    const outra = relacoes.find((x) => x.cfop === cfop && x.regra !== regra);
    if (outra) {
        const o = regraDe(outra.regra);
        toastr["warning"](`O CFOP ${rotuloCfop(cfop)} já está na regra ${o ? o.n : outra.regra}: um CFOP do documento vale para uma regra só. Remova-o de lá antes.`);
        return false;
    }
    relacoes.push({ regra, cfop, descricao: descricao || "" });
    relacoes.sort((a, b) => a.regra - b.regra || a.cfop.localeCompare(b.cfop));
    alterar();
    desenharCfop();
    return true;
}

async function incluirDigitado(regra) {
    const $campo = $(`.rel-cfop[data-regra="${regra}"]`);
    const digitado = String($campo.val() || "").trim();
    if (!digitado) {
        toastr["info"]("Digite o CFOP do documento (ex.: 5102) ou use a busca.");
        $campo.trigger("focus");
        return;
    }
    const r = await api_requisicao("GET", `/transacoes/cfop_documento?cfop=${encodeURIComponent(digitado)}`);
    if (!r.ok) {
        toastr["warning"]((r.dados && r.dados.message) || r.mensagem || "CFOP não encontrado.");
        $campo.addClass("is-invalid").trigger("focus");
        return;
    }
    if (incluirCfop(regra, r.dados.sufixo, r.dados.descricao)) $(`.rel-cfop[data-regra="${regra}"]`).trigger("focus");
}

function buscarCfop(regra) {
    buscarRegraCfop({
        titulo: "CFOP do documento (escolha uma regra com o mesmo final)",
        entSai,
        aoSelecionar: (x) => {
            const cfop = sufixoRegraCfop(x);
            if (/^\d{3}$/.test(cfop)) incluirCfop(regra, cfop, x.descricao);
        },
    });
}

function moverSemRegra(indice, regra) {
    const x = semRegra[indice];
    if (!x || !regra) return;
    if (incluirCfop(regra, x.cfop, x.descricao) || relacoes.some((y) => y.regra === regra && y.cfop === x.cfop)) {
        semRegra.splice(indice, 1);
        alterar();
    }
    desenharCfop();
}

// ---------- API do módulo ----------

export function iniciarRelacoes({ modo: m, aoAlterar: fn } = {}) {
    modo = m;
    if (fn) aoAlterar = fn;
    desenhar();
    if (leitura()) return;
    $("#card_cfop_relacional")
        .on("click", ".rel-incluir", function () { incluirDigitado(Number($(this).data("regra"))); })
        .on("click", ".rel-buscar", function () { buscarCfop(Number($(this).data("regra"))); })
        .on("keydown", ".rel-cfop", function (e) {
            if (e.key !== "Enter") return;
            e.preventDefault();
            e.stopPropagation();
            incluirDigitado(Number($(this).data("regra")));
        })
        .on("input", ".rel-cfop", function () { $(this).removeClass("is-invalid"); })
        .on("click", ".rel-remover", function () {
            const regra = Number($(this).data("regra"));
            const cfop = String($(this).data("cfop")).padStart(3, "0");
            relacoes = relacoes.filter((x) => !(x.regra === regra && x.cfop === cfop));
            alterar();
            desenharCfop();
        })
        .on("change", ".rel-mover", function () { moverSemRegra(Number($(this).data("indice")), Number($(this).val())); })
        .on("click", ".rel-remover-sem", function () {
            semRegra.splice(Number($(this).data("indice")), 1);
            alterar();
            desenharCfop();
        });
    $("#card_grupos_servico")
        .on("click", "#btn_grupo_servico", () => buscarGrupoServico({
            titulo: "Grupo de serviço aceito",
            aoSelecionar: (g) => {
                const codigo = Number(g.codigo);
                if (grupos.some((x) => x.codigo === codigo)) return toastr["info"]("Este grupo já está na lista.");
                grupos.push({ codigo, nome: String(g.nome || "").trim() });
                alterar();
                desenharGrupos();
                return undefined;
            },
        }))
        .on("click", ".grupo-remover", function () {
            const codigo = Number($(this).data("codigo"));
            grupos = grupos.filter((x) => x.codigo !== codigo);
            alterar();
            desenharGrupos();
        });
}

/** Listas lidas da transação (ou do modelo); `regras` e `valores` são os da tela já preenchida. */
export function carregarRelacoes(t = {}, regrasTela = [], valores = {}) {
    const codigos = regrasTela.map((r) => r.codigo);
    const lidas = Array.isArray(t.relacoes_cfop) ? t.relacoes_cfop : [];
    relacoes = [];
    semRegra = [];
    lidas.forEach((x) => {
        const item = { regra: Number(x.regra) || 0, cfop: String(x.cfop).padStart(3, "0"), descricao: x.descricao || "" };
        if (codigos.includes(item.regra) && !x.sem_regra) {
            if (!relacoes.some((y) => y.regra === item.regra && y.cfop === item.cfop)) relacoes.push(item);
        } else if (!semRegra.some((y) => y.cfop === item.cfop)) semRegra.push(item);
    });
    grupos = (Array.isArray(t.grupos_servico) ? t.grupos_servico : []).map((g) => ({ codigo: Number(g.codigo), nome: g.nome || "" }));
    carregado = true;
    regras = regrasTela;
    atualizarRelacoes(regrasTela, valores, { silencioso: true });
}

/*
 * A cada mudança da tela: regras preenchidas, entrada/saída, tipo e "Aceita serviços". Regra retirada ou trocada:
 * as relações dela saem (com aviso); "Aceita serviços" desmarcado: a lista de grupos é limpa (com aviso).
 */
export function atualizarRelacoes(regrasTela = [], valores = {}, { silencioso = false } = {}) {
    const codigos = regrasTela.map((r) => r.codigo);
    const removidas = carregado ? relacoes.filter((x) => !codigos.includes(x.regra)) : [];
    if (removidas.length) {
        const nomes = [...new Set(removidas.map((x) => x.regra))].map((c) => { const r = regraDe(c); return r ? `regra ${r.n} (cód. ${c})` : `regra ${c}`; });
        relacoes = relacoes.filter((x) => codigos.includes(x.regra));
        if (!silencioso) toastr["info"](`CFOP relacional: os CFOPs do documento da ${nomes.join(", ")} foram removidos porque a regra saiu da transação.`);
        alterar();
    }
    regras = regrasTela;
    entSai = valores.ent_sai || "";
    complemento = valores.tipo === "L";
    const servicos = valores.servicos === "S";
    if (!servicos && grupos.length && carregado && !leitura()) {
        toastr["info"]("Grupos de serviço aceitos: a lista foi limpa porque a transação não aceita serviços.");
        grupos = [];
        alterar();
    }
    aceitaServicos = servicos;
    desenhar();
}

/** Campos do corpo da gravação (no tipo Complemento o CFOP relacional não vai: a API não muda). */
export function coletarRelacoes() {
    const dados = { grupos_servico: aceitaServicos ? grupos.map((g) => g.codigo) : [] };
    if (!complemento) dados.relacoes_cfop = relacoes.map((x) => ({ regra: x.regra, cfop: x.cfop }));
    return dados;
}

/** Pendências para a validação da tela: um CFOP do documento em mais de uma regra. */
export function pendenciasRelacoes() {
    if (complemento) return [];
    return conflitos().map((c) => ({
        campo: `#card_cfop_relacional [data-regra-relacao="${c.regras[0]}"] .rel-cfop`,
        texto: `CFOP relacional: o CFOP ${rotuloCfop(c.cfop)} está em mais de uma regra (${c.regras.map((g) => (regraDe(g) ? `regra ${regraDe(g).n}` : g)).join(" e ")}); deixe em uma só`,
    }));
}
