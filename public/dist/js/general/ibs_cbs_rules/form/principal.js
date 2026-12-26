import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { iniciarAplicacao, coletarAplicacao, prioridadeAtual, transacaoEspecifica, problemasAplicacao, transacoesDeOutraEmpresa } from "./aplicacao.js";
import { copiaSemOcultas } from "../../../helpers/transacoes_ocultas.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloPrioridade } from "../utils/listagem.js";
import { iniciarRegraImposto, avisarPendente } from "../../../helpers/regra_imposto.js";

/*
 * Regra de IBS e CBS (Nova, Alterar e Ver), como o TFrmCadastroRegraIBSCBS do desktop. NF-e: empresa, tipo de
 * transação, emitente e destinatário (com a inversão), UFs e cidades, origens, transações, produtos, serviços e
 * atividades (form/aplicacao.js). CT-e: empresa, contribuinte e UFs de origem e de destino. As duas: CST,
 * classificação tributária e, por tributo, alíquota, redução (com a alíquota efetiva), diferimento e devolução, e a
 * tributação regular quando a classificação a exige. Nova com ?copiar= parte de outra regra.
 */

let alterado = false;
let registro = null;
let tela = null;
let seguranca = null; // data de início, aprovação e, onde há, simulação (helpers/regra_imposto.js)
const $tela = () => $(".tela").first();
const leitura = () => $tela().data("modo") === "view";
const marcarAlterado = () => { alterado = true; atualizarPrioridade(); };
const num = (v, casas = 2) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: casas, maximumFractionDigits: casas });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const opcoes = (pares, atual) => pares.map(([v, t]) => `<option value="${escapar(v)}"${String(v) === String(atual) ? " selected" : ""}>${escapar(t)}</option>`).join("");
const documento = () => $("#documento").val();
const hoje = new Date().toISOString().slice(0, 10);
const TEXTO_PRIORIDADE = {
    1: "Prioridade 1: específica por produtos. O cálculo confere antes das condicionais e das gerais.",
    2: "Prioridade 2: condicional por produtos. Vale quando nenhuma regra específica se aplica ao produto.",
    3: "Prioridade 3: geral. Vale para qualquer produto quando nenhuma regra específica ou condicional se aplica.",
    4: "Não vale para produtos: só para os serviços escolhidos abaixo.",
};

function atualizarPrioridade() {
    if (!tela || documento() !== "NFE") return;
    const p = prioridadeAtual();
    const trans = transacaoEspecifica() ? " Com transação específica, ela é conferida antes das regras sem transação." : "";
    $("#ajuda_prioridade").html(`${seloPrioridade(p)} ${escapar(TEXTO_PRIORIDADE[p] + trans)}`);
}

/* ---------- selects, grades e tributos ---------- */

const gradeUfs = (id) => $(`#${id}`).html(tela.ufs.map((uf) => `<div class="custom-control custom-checkbox">
    <input type="checkbox" class="custom-control-input uf-${id}" id="${id}_${uf}" value="${uf}" ${leitura() ? "disabled" : ""}>
    <label class="custom-control-label" for="${id}_${uf}">${uf}</label></div>`).join(""));
const marcarUfs = (id, ufs) => { $(`.uf-${id}`).prop("checked", false); (ufs || []).forEach((uf) => $(`#${id}_${uf}`).prop("checked", true)); };
const ufsMarcadas = (id) => $(`.uf-${id}:checked`).toArray().map((el) => el.value);

/** CSTs da tabela; os que a coluna da regra não aceita (221, 222, 400, 820 nos bancos atuais) aparecem desligados. */
const opcoesCst = (atual) => tela.situacoes.map((s) => `<option value="${escapar(s.cst)}"${s.cst === atual ? " selected" : ""}${s.permitido ? "" : " disabled"}>${escapar(`${s.cst} - ${s.descricao}`)}${s.permitido ? "" : " (este banco ainda não grava)"}</option>`).join("");

function preencherSelects(empresas) {
    $("#empresa").html(opcoes([["0", "Todas as empresas"], ...empresas.map((e) => [e.valor, e.texto])], "0"));
    $("#tipo_transacao").html(opcoes(Object.entries(tela.transacoes), "*"));
    $("#uf_emitente").html(opcoes([["*", "(Indiferente)"], ...tela.ufs.map((u) => [u, u])], "*"));
    $("#regime_emitente").html(opcoes(Object.entries(tela.regimes_emitente), "S"));
    $("#regime_destinatario").html(opcoes(Object.entries(tela.regimes_destinatario), "*"));
    ["atividade_emitente", "atividade_destinatario"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.atividades), "*")));
    ["suframa_emitente", "suframa_destinatario", "consumidor_final", "contribuinte", "contribuinte_cte"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.sim_nao), "*")));
    ["ufs_destino", "ufs_origem_cte", "ufs_destino_cte"].forEach(gradeUfs);
    $("#origens").html(tela.origens.map(([c, t]) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input origem" id="origem_${c}" value="${c}" ${leitura() ? "disabled" : ""}>
        <label class="custom-control-label small" for="origem_${c}">${c} - ${escapar(t)}</label></div>`).join(""));
    $("#cst, #cst_regular").html(opcoesCst("000"));
    $("#tributos").html(tela.tributos.map((x) => `
        <tr data-tributo="${x.chave}">
            <th scope="row">${escapar(x.rotulo)}</th>
            <td class="text-right"><input type="text" id="aliquota_${x.chave}" class="form-control form-control-sm text-right percentual" inputmode="decimal" placeholder="0,00" aria-label="Alíquota ${escapar(x.doTributo)}" ${leitura() ? "disabled" : ""}></td>
            <td class="text-right"><input type="text" id="reducao_${x.chave}" class="form-control form-control-sm text-right percentual" inputmode="decimal" placeholder="0,00" aria-label="Redução ${escapar(x.doTributo)}" ${leitura() ? "disabled" : ""}></td>
            <td class="text-right efetiva grid-numero" id="efetiva_${x.chave}">0,00</td>
            <td class="text-right"><input type="text" id="diferimento_${x.chave}" class="form-control form-control-sm text-right percentual" inputmode="decimal" placeholder="0,00" aria-label="Diferimento ${escapar(x.doTributo)}" ${leitura() ? "disabled" : ""}></td>
            <td class="text-center"><div class="custom-control custom-switch d-inline-block"><input type="checkbox" class="custom-control-input" id="devolucao_${x.chave}" ${leitura() ? "disabled" : ""}><label class="custom-control-label" for="devolucao_${x.chave}"><span class="sr-only">Devolução ${escapar(x.doTributo)}</span></label></div></td>
        </tr>`).join(""));
}

/** Classificações do CST: vigentes, e a gravada mesmo fora da vigência. */
function preencherClassificacoes(seletor, cst, atual) {
    const lista = tela.classificacoes.filter((c) => c.cst === cst && (!c.fim || c.fim >= hoje || c.id === Number(atual)));
    const valor = lista.some((c) => c.id === Number(atual)) ? Number(atual) : (lista[0] ? lista[0].id : "");
    $(seletor).html(lista.length ? lista.map((c) => `<option value="${c.id}"${c.id === valor ? " selected" : ""}>${escapar(`${c.codigo} - ${String(c.descricao).slice(0, 110)}${c.fim && c.fim < hoje ? " (vigência encerrada)" : ""}`)}</option>`).join("")
        : '<option value="">Nenhuma classificação para este CST</option>');
}
const classificacaoEscolhida = () => tela.classificacoes.find((c) => c.id === Number($("#classificacao").val())) || null;
const exigeRegular = () => { const c = classificacaoEscolhida(); return !!c && c.regular === tela.tributacao_regular_exigida; };
const dataBr = (iso) => (iso ? iso.split("-").reverse().join("/") : "");

/** Alíquotas efetivas, exigências do CST (situacao_tributaria_ibscbs) e a tributação regular. */
function atualizarTributacao() {
    const ro = leitura();
    const exige = tela.situacoes.find((s) => s.cst === $("#cst").val()) || {};
    for (const x of tela.tributos) {
        ["reducao", "diferimento"].forEach((campo) => {
            const proibido = exige[campo] === "NAO_PERMITIDO";
            if (proibido) $(`#${campo}_${x.chave}`).val("");
            $(`#${campo}_${x.chave}`).prop("disabled", ro || proibido);
        });
        if (exige.devolucao === "NAO_PERMITIDO") $(`#devolucao_${x.chave}`).prop("checked", false);
        $(`#devolucao_${x.chave}`).prop("disabled", ro || exige.devolucao === "NAO_PERMITIDO");
        const aliquota = lerNumero($(`#aliquota_${x.chave}`).val());
        const reducao = lerNumero($(`#reducao_${x.chave}`).val());
        $(`#efetiva_${x.chave}`).text(Number.isFinite(aliquota) && Number.isFinite(reducao) ? num(Math.round(aliquota * (1 - reducao / 100) * 100) / 100) : "—");
    }
    const c = classificacaoEscolhida();
    const vigencia = c ? [c.inicio && `vigente desde ${dataBr(c.inicio)}`, c.fim && `até ${dataBr(c.fim)}`].filter(Boolean).join(" ") : "";
    $("#ajuda_classificacao").text(c ? `${vigencia ? `Classificação ${vigencia}. ` : ""}${exigeRegular() ? "Exige a tributação regular (abaixo)." : ""}` : "");
    $("#card_regular").toggle(exigeRegular());
    // Os botões segmentados acompanham as gravações do valor: regravar sincroniza o "desligado"
    $("#form-cadastro select[data-segmentos]").each(function () { $(this).val($(this).val()); });
}

/** Partes de NF-e ou de CT-e; inversão de emitente e destinatário; "todas" nas UFs e origens. */
function atualizarCondicoes() {
    const ro = leitura();
    const cte = documento() === "CTE";
    $(".so-nfe").toggle(!cte);
    $(".so-cte").toggle(cte);
    $("#card_servicos").toggle(!cte && tela.servico !== false);
    const invertida = $("#inverter").is(":checked");
    $("#titulo_emitente").text(invertida ? "Destinatário (operação invertida)" : "Emitente");
    $("#titulo_destinatario").text(invertida ? "Emitente (operação invertida)" : "Destinatário");
    if (invertida) $("#consumidor_final").val("*");
    $("#consumidor_final").prop("disabled", ro || invertida);
    const todasUfs = $("#todas_ufs_destino").is(":checked");
    if (todasUfs) $(".uf-ufs_destino").prop("checked", false);
    $(".uf-ufs_destino").prop("disabled", ro || todasUfs);
    const todasOrigens = $("#todas_origens").is(":checked");
    if (todasOrigens) $(".origem").prop("checked", false);
    $(".origem").prop("disabled", ro || todasOrigens);
    atualizarPrioridade();
}

/* ---------- regra ---------- */

function preencherTributacao(trib, regular) {
    $("#cst").val(trib.cst);
    preencherClassificacoes("#classificacao", trib.cst, trib.classificacao);
    for (const x of tela.tributos) {
        const v = trib[x.chave] || {};
        $(`#aliquota_${x.chave}`).val(v.aliquota !== undefined ? num(v.aliquota) : "");
        $(`#reducao_${x.chave}`).val(Number(v.reducao) ? num(v.reducao) : "");
        $(`#diferimento_${x.chave}`).val(Number(v.diferimento) ? num(v.diferimento) : "");
        $(`#devolucao_${x.chave}`).prop("checked", v.devolucao === "S");
    }
    const r = regular || {};
    const cstReg = r.cst && r.classificacao ? r.cst : "000";
    $("#cst_regular").val(cstReg);
    preencherClassificacoes("#classificacao_regular", cstReg, r.classificacao);
    ["ibs_estadual", "ibs_municipal", "cbs"].forEach((k) => $(`#regular_${k}`).val(Number(r[k]) ? num(r[k]) : ""));
}

function preencher(d, { copia = false } = {}) {
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, 100) : d.descricao || "");
    $("#documento").val(d.documento);
    $("#empresa").val(String(d.empresa || 0));
    if ($("#empresa").val() === null) $("#empresa").append(`<option value="${d.empresa}">${d.empresa} - (empresa inativa)</option>`).val(String(d.empresa));
    $("#tipo_transacao").val(d.tipo_transacao);
    $("#inverter").prop("checked", d.inverter === "S");
    const e = d.emitente;
    $("#uf_emitente").val(e.uf || "*");
    $("#regime_emitente").val(e.regime || "S");
    $("#suframa_emitente").val(e.suframa);
    $("#atividade_emitente").val(e.atividade);
    const de = d.destinatario;
    ["contribuinte", "consumidor_final", "suframa"].forEach((k) => $(`#${k === "suframa" ? "suframa_destinatario" : k}`).val(de[k] || "*"));
    $("#regime_destinatario").val(de.regime || "*");
    $("#atividade_destinatario").val(de.atividade || "*");
    $("#todas_ufs_destino").prop("checked", !(de.ufs || []).length);
    marcarUfs("ufs_destino", de.ufs);
    if (de.uf_cabecalho && de.uf_cabecalho !== "*") {
        $("#ajuda_uf_cabecalho").text(`Esta regra também tem a UF ${de.uf_cabecalho} no campo antigo "UF do destinatário" (escondido no desktop): o cálculo só a usa nas vendas para ${de.uf_cabecalho}. O campo é mantido ao salvar.`);
    }
    $("#todas_origens").prop("checked", !(d.origens || []).length);
    (d.origens || []).forEach((o) => $(`#origem_${o}`).prop("checked", true));
    $("#contribuinte_cte").val(d.cte.contribuinte || "*");
    marcarUfs("ufs_origem_cte", d.cte.ufs_origem);
    marcarUfs("ufs_destino_cte", d.cte.ufs_destino);
    preencherTributacao(d.tributacao, d.regular);
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    const tx = d.textos.tributacao;
    $("#selos_regra").html(`<span class="badge badge-light border">${d.documento === "CTE" ? "CT-e" : "NF-e"}</span> <span class="badge badge-light border">CST ${escapar(tx.cst)}${tx.classificacao ? ` · ${escapar(tx.classificacao)}` : ""}</span> <span class="badge badge-light border">${escapar(tx.texto)}</span>`);
    if (d.sem_uf) toastr["info"]("Esta regra não tinha UF gravada: no desktop ela não entrava no cálculo; no Maestria ERP vale para todas as UFs. Ao salvar, fica gravada com as UFs marcadas aqui.");
}

function coletar() {
    const tributacao = { cst: $("#cst").val(), classificacao: Number($("#classificacao").val()) || 0 };
    for (const x of tela.tributos) {
        tributacao[x.chave] = {
            aliquota: $(`#aliquota_${x.chave}`).val(), reducao: $(`#reducao_${x.chave}`).val(), diferimento: $(`#diferimento_${x.chave}`).val(),
            devolucao: $(`#devolucao_${x.chave}`).is(":checked") ? "S" : "N",
        };
    }
    const comum = {
        descricao: $("#descricao").val().trim(), documento: documento(), empresa: Number($("#empresa").val()) || 0, tributacao,
        regular: exigeRegular() ? {
            cst: $("#cst_regular").val(), classificacao: Number($("#classificacao_regular").val()) || 0,
            ibs_estadual: $("#regular_ibs_estadual").val(), ibs_municipal: $("#regular_ibs_municipal").val(), cbs: $("#regular_cbs").val(),
        } : {},
    };
    if (documento() === "CTE") return { ...comum, cte: { contribuinte: $("#contribuinte_cte").val(), ufs_origem: ufsMarcadas("ufs_origem_cte"), ufs_destino: ufsMarcadas("ufs_destino_cte") } };
    return {
        ...comum, tipo_transacao: $("#tipo_transacao").val(), inverter: $("#inverter").is(":checked") ? "S" : "N",
        emitente: { uf: $("#uf_emitente").val(), regime: $("#regime_emitente").val(), suframa: $("#suframa_emitente").val(), atividade: $("#atividade_emitente").val() },
        destinatario: {
            ufs: $("#todas_ufs_destino").is(":checked") ? [] : ufsMarcadas("ufs_destino"), contribuinte: $("#contribuinte").val(), consumidor_final: $("#consumidor_final").val(),
            regime: $("#regime_destinatario").val(), suframa: $("#suframa_destinatario").val(), atividade: $("#atividade_destinatario").val(),
        },
        origens: $("#todas_origens").is(":checked") ? [] : $(".origem:checked").toArray().map((el) => Number(el.value)),
        ...coletarAplicacao(),
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    if (d.documento === "NFE") {
        if (!$("#todas_ufs_destino").is(":checked") && !d.destinatario.ufs.length) p.push(["#todas_ufs_destino", 'Marque ao menos uma UF do destinatário ou "Todas as UFs".']);
        if (!$("#todas_origens").is(":checked") && !d.origens.length) p.push(["#todas_origens", 'Marque ao menos uma origem ou "Todas as origens".']);
        problemasAplicacao().forEach((x) => p.push([x.alvo, x.texto]));
    } else {
        if (!d.cte.ufs_origem.length) p.push(["#ufs_origem_cte", "Marque ao menos uma UF de origem do transporte."]);
        if (!d.cte.ufs_destino.length) p.push(["#ufs_destino_cte", "Marque ao menos uma UF de destino do transporte."]);
    }
    if (!d.tributacao.classificacao) p.push(["#classificacao", "Escolha a classificação tributária."]);
    for (const x of tela.tributos) {
        const v = d.tributacao[x.chave];
        const a = lerNumero(v.aliquota);
        if (!Number.isFinite(a) || a < 0 || a > 999.99) p.push([`#aliquota_${x.chave}`, `Alíquota ${x.doTributo}: de 0 a 999,99%.`]);
        ["reducao", "diferimento"].forEach((campo) => {
            const n = lerNumero(v[campo]);
            if (!Number.isFinite(n) || n < 0 || n > 100) p.push([`#${campo}_${x.chave}`, `${campo === "reducao" ? "Redução" : "Diferimento"} ${x.doTributo}: de 0 a 100%.`]);
        });
    }
    if (exigeRegular() && !d.regular.classificacao) p.push(["#classificacao_regular", "A classificação exige a tributação regular: escolha a classificação regular."]);
    if (!p.length) return true;
    p.forEach(([c]) => $(c).first().addClass("is-invalid"));
    Swal.fire({ icon: "warning", title: "Revise a regra", html: `<ul class="text-left mb-0">${p.map(([, t]) => `<li>${escapar(t)}</li>`).join("")}</ul>` }).then(() => {
        const el = $(p[0][0]).first();
        if (el.length) { el[0].scrollIntoView({ behavior: "smooth", block: "center" }); el.trigger("focus"); }
    });
    return false;
}

async function salvar(modo) {
    const d = coletar();
    if (!validar(d) || !seguranca.podeSalvar()) return;
    Object.assign(d, seguranca.extras());
    const $b = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Gravando...');
    const r = modo === "edit" ? await api_requisicao("PUT", `/regra_ibscbs/${$tela().data("id")}`, d) : await api_requisicao("POST", "/regra_ibscbs/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        // Equivalente a outra regra: mostra qual e oferece abri-la em outra aba
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Já existe uma regra equivalente", text: r.mensagem || (r.dados && r.dados.message),
                showCancelButton: true, confirmButtonText: "Ver a outra regra", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#1e1d3f",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/ibs_cbs_rules/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar a regra");
    }
    alterado = false;
    if (await seguranca.concluir(r)) return;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/ibs_cbs_rules/view/${r.dados.codigo}`), 700);
}

/** "Copiar de outra regra": traz todos os dados (listas e UFs também) para uma regra nova. */
function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra regra", endpoint: "/regra_ibscbs/", placeholder: "Descrição, código ou CST",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || "(sem descrição)", subtitulo: `${r.operacao} · CST ${r.tributacao.cst} · ${r.tributacao.texto} · produtos: ${r.produtos.texto}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra regra", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/ibs_cbs_rules/create?copiar=${r.codigo}`;
        },
    });
}

/** Ao trocar a empresa com transações específicas de outra empresa, avisa. */
function avisarTransacoes() {
    const outras = transacoesDeOutraEmpresa($("#empresa").val());
    if (outras.length) toastr["warning"](`As transações ${outras.map((x) => x.nome || x.codigo).join(", ")} não são da empresa escolhida. Remova-as ou escolha "Todas as empresas".`);
}

/** Valores da regra nova: os padrões do desktop (TRegraIBSCBS.Create). */
function preencherNova() {
    $("#todas_ufs_destino, #todas_origens").prop("checked", true);
    const p = tela.aliquotas_padrao;
    preencherTributacao({ cst: "000", classificacao: 0, ...Object.fromEntries(tela.tributos.map((x) => [x.chave, { aliquota: p[x.chave] || 0 }])) }, null);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/regra_ibscbs/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a regra", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/ibs_cbs_rules`;
            return;
        }
        tela = meta.tela;
        preencherSelects(meta.empresas || []);
        if (!tela.documentos.includes("CTE")) {
            $('#documento option[value="CTE"]').remove();
            $("#ajuda_documento").text("Este banco ainda não tem as regras de CT-e.");
        }
        let dados = null;
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/regra_ibscbs/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Regra de IBS e CBS não encontrada." }, "Regra não disponível");
                location.href = `${base()}/general/ibs_cbs_rules`;
                return;
            }
            registro = r.dados;
            dados = registro;
            preencher(registro);
            iniciarHistorico({ tabela: "regra_ibscbs", registroId: registro.historico_id });
        } else {
            const copiar = Number($tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/regra_ibscbs/${copiar}`) : null;
            if (origem && origem.ok) {
                dados = origem.dados;
                preencher(dados, { copia: true });
                toastr["info"](`Copiado da regra ${dados.codigo}. Ajuste as condições: duas regras não podem valer para as mesmas operações.${copiaSemOcultas(Number(dados.transacoes.ocultas) || 0)}`);
            } else {
                preencherNova();
            }
        }
        await iniciarAplicacao({ tela, dados: dados && dados.documento === "NFE" ? dados : null, modo, aoAlterar: marcarAlterado, empresa: () => Number($("#empresa").val()) || 0 });
        atualizarCondicoes();
        atualizarTributacao();

        if (modo !== "create") avisarPendente({ imposto: "IBS_CBS", regra: $tela().data("id"), antesDe: "#form-cadastro" });
        if (modo === "view") {
            $("#menu_regra").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/ibs_cbs_rules`; } });
            return;
        }
        $("#documento, #inverter, #todas_ufs_destino, #todas_origens").on("change", atualizarCondicoes);
        $("#cst").on("change", () => { preencherClassificacoes("#classificacao", $("#cst").val(), 0); atualizarTributacao(); });
        $("#cst_regular").on("change", () => { preencherClassificacoes("#classificacao_regular", $("#cst_regular").val(), 0); });
        $("#classificacao").on("change", atualizarTributacao);
        $("#tributos").on("input", "input", atualizarTributacao);
        $("#form-cadastro").on("blur", ".percentual, #card_regular input[type=text]", function () {
            const v = lerNumero($(this).val());
            if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(num(v));
        });
        $("#empresa").on("change", avisarTransacoes);
        $("#btn_copiar_regra").on("click", copiarDeOutra);
        seguranca = await iniciarRegraImposto({
            imposto: "IBS_CBS", codigo: modo === "edit" ? $tela().data("id") : null, tela: "general/ibs_cbs_rules", documento: () => (documento() === "CTE" ? "CTE" : "NF"), coletar, validar, salvar: () => salvar(modo),
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number($tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}
