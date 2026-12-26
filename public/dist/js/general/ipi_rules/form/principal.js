import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { iniciarAplicacao, coletarAplicacao, prioridadeAtual, transacaoEspecifica, problemasAplicacao, textoOcultas, transacoesDeOutraEmpresa } from "./aplicacao.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { seloPrioridade } from "../utils/listagem.js";
import { iniciarRegraImposto, avisarPendente } from "../../../helpers/regra_imposto.js";

/*
 * Regra de IPI e II (Nova, Alterar e Ver), como o TCad_RegraIPIeII do desktop: operação e empresa, emitente,
 * destinatário com as UFs, cidades, transações e produtos (form/aplicacao.js), IPI (CST, modo, valor, base, livro
 * fiscal), dados adicionais (enquadramento, selo, justificativa) e II. Nova com ?copiar= parte de outra regra.
 */

let alterado = false;
let registro = null;
let tela = null;
let seguranca = null; // data de início, aprovação e simulação (helpers/regra_imposto.js)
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
const TEXTO_PRIORIDADE = {
    1: "Prioridade 1: específica por produtos. O cálculo confere antes das condicionais e das gerais.",
    2: "Prioridade 2: condicional por produtos. Vale quando nenhuma regra específica se aplica ao produto.",
    3: "Prioridade 3: geral. Vale quando nenhuma regra específica ou condicional se aplica ao produto.",
};

function atualizarPrioridade() {
    if (!tela) return;
    const p = prioridadeAtual();
    const trans = transacaoEspecifica() ? " Com transação específica, ela é conferida antes das regras sem transação." : "";
    $("#ajuda_prioridade").html(`${seloPrioridade(p)} ${escapar(TEXTO_PRIORIDADE[p] + trans)}`);
}

/* ---------- selects e dependências ---------- */

function preencherSelects(empresas) {
    $("#filial").html(opcoes([["0", "Todas as empresas"], ...empresas.map((e) => [e.valor, e.texto])], "0"));
    $("#dominio").html(opcoes(Object.entries(tela.dominios), "*"));
    $("#tipo_trans").html(opcoes(Object.entries(tela.transacoes), "*"));
    ["regime_emit", "regime_dest"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.regimes), "*")));
    ["ativ_emit", "ativ_dest"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.atividades), "*")));
    ["sufr_emit", "sufr_dest", "consum_final"].forEach((id) => $(`#${id}`).html(opcoes(Object.entries(tela.sim_nao), "*")));
    $("#livro_fiscal").html(opcoes(Object.entries(tela.livros), "T"));
    $("#enquadramento").html(opcoes(tela.enquadramentos.map(([c, t]) => [c, `${c} - ${t}`]), "999"));
    $("#selo").html(opcoes(tela.selos.map(([c, t]) => [c, c ? `${c} - ${t}` : "Nenhum"]), 0));
    $("#ufs_destino").html(tela.ufs.map((uf) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input uf-destino" id="uf_${uf}" value="${uf}" ${leitura() ? "disabled" : ""}>
        <label class="custom-control-label" for="uf_${uf}">${uf}</label></div>`).join(""));
}

/** CSTs do tipo de operação; mantém o atual quando ele vale para a operação. */
function preencherCst(atual) {
    const lista = tela.csts[$("#ent_sai").val()] || [];
    const valor = lista.some(([c]) => c === atual) ? atual : lista[0][0];
    $("#cst").html(opcoes(lista.map(([c, t]) => [c, `${c} - ${t}`]), valor));
}

/** Liga/desliga os campos que dependem do CST, do modo, do livro, do selo, do domínio e das UFs (eventos *Change do desktop). */
function atualizarDependentes() {
    const ro = leitura();
    const cst = $("#cst").val();
    const comValor = tela.csts_com_valor.includes(cst);
    if (!comValor) $("#tipo_tributacao").val("A");
    $("#tipo_tributacao").prop("disabled", ro || !comValor);
    $("#aliquota").prop("disabled", ro || !comValor);
    if (!comValor) $("#aliquota").val("");
    const porUnidade = $("#tipo_tributacao").val() === "V";
    $("#rotulo_aliquota").text(porUnidade ? "Valor do IPI por unidade (R$)" : "Alíquota do IPI (%)").toggleClass("obrigatorio", tela.csts_valor_obrigatorio.includes(cst));
    $("#aliquota").attr("placeholder", porUnidade ? "0,0000" : "0,00");
    $("#ajuda_aliquota").text(!comValor ? `Com o CST ${cst} a nota não leva valor de IPI.` : tela.csts_valor_obrigatorio.includes(cst) ? "Obrigatório com este CST." : "");
    if (porUnidade) $("#frete_base").prop("checked", false);
    $("#frete_base").prop("disabled", ro || porUnidade);
    const credito = tela.livros_com_credito.includes($("#livro_fiscal").val());
    if (!credito) $("#creditar").val("N");
    $("#creditar").prop("disabled", ro || !credito);
    const selo = Number($("#selo").val()) > 0;
    if (!selo) $("#qtde_selos").val("");
    $("#qtde_selos").prop("disabled", ro || !selo);
    const nacional = $("#dominio").val() === "N";
    if (nacional) $("#tec").val("");
    $("#tec, #incide_total_produtos").prop("disabled", ro || nacional);
    $("#card_ii").toggleClass("card-desligado", nacional);
    $("#ajuda_ii").text(nacional ? "Operação nacional: não há II." : "Só nas operações internacionais ou de domínio indiferente.");
    const todas = $("#todas_ufs").is(":checked");
    $(".uf-destino").prop("disabled", ro || todas);
    if (todas) $(".uf-destino").prop("checked", false);
    // Os botões segmentados (helpers/segmentos.js, carregado pelo template) acompanham as gravações do valor e copiam o
    // "desligado" do select nessa hora: regravar o valor sincroniza os botões
    $("#form-cadastro select[data-segmentos]").each(function () { $(this).val($(this).val()); });
}

/* ---------- regra ---------- */

function preencher(d, { copia = false } = {}) {
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, 100) : d.descricao || "");
    $("#ent_sai").val(d.ent_sai === "E" ? "E" : "S");
    $("#filial").val(String(d.filial || 0));
    if ($("#filial").val() === null) $("#filial").append(`<option value="${d.filial}">${d.filial} - (empresa inativa)</option>`).val(String(d.filial));
    $("#dominio").val(d.dominio);
    $("#tipo_trans").val(d.tipo_trans);
    $("#regime_emit").val(d.emitente.regime);
    $("#sufr_emit").val(d.emitente.suframa);
    $("#ativ_emit").val(d.emitente.atividade);
    $("#regime_dest").val(d.destinatario.regime);
    $("#consum_final").val(d.destinatario.consumidor_final);
    $("#sufr_dest").val(d.destinatario.suframa);
    $("#ativ_dest").val(d.destinatario.atividade);
    const ufs = d.destinatario.ufs || [];
    $("#todas_ufs").prop("checked", !ufs.length);
    ufs.forEach((uf) => $(`#uf_${uf}`).prop("checked", true));
    const ipi = d.ipi;
    preencherCst(ipi.cst);
    $("#tipo_tributacao").val(ipi.tipo_tributacao);
    $("#aliquota").val(ipi.aliquota ? num(ipi.aliquota, ipi.tipo_tributacao === "V" ? 4 : 2) : "");
    $("#frete_base").prop("checked", ipi.frete_base === "S");
    $("#subtrai_desconto").prop("checked", ipi.subtrai_desconto === "S");
    $("#livro_fiscal").val(ipi.livro_fiscal);
    $("#creditar").val(ipi.creditar);
    $("#enquadramento").val(ipi.enquadramento);
    $("#classe_enquadramento").val(ipi.classe_enquadramento);
    $("#selo").val(String(ipi.selo || 0));
    $("#qtde_selos").val(ipi.qtde_selos || "");
    $("#justificativa").val(ipi.justificativa);
    $("#tec").val(Number(d.ii.tec) ? num(d.ii.tec) : "");
    $("#incide_total_produtos").prop("checked", d.ii.incide_total_produtos === "S");
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_regra").html(`<span class="badge badge-light border">CST ${escapar(ipi.cst)}</span> <span class="badge badge-light border">${escapar(d.textos.ipi)}</span>`);
    if (d.sem_uf) toastr["warning"]("Esta regra não tinha UF gravada e por isso não entrava no cálculo. Ao salvar, ela passa a valer para as UFs marcadas aqui.");
}

function coletar() {
    const ufs = $("#todas_ufs").is(":checked") ? [] : $(".uf-destino:checked").toArray().map((el) => el.value);
    return {
        descricao: $("#descricao").val().trim(), ent_sai: $("#ent_sai").val(), filial: Number($("#filial").val()) || 0, dominio: $("#dominio").val(), tipo_trans: $("#tipo_trans").val(),
        emitente: { regime: $("#regime_emit").val(), suframa: $("#sufr_emit").val(), atividade: $("#ativ_emit").val() },
        destinatario: { regime: $("#regime_dest").val(), consumidor_final: $("#consum_final").val(), suframa: $("#sufr_dest").val(), atividade: $("#ativ_dest").val(), ufs },
        ...coletarAplicacao(),
        ipi: {
            cst: $("#cst").val(), tipo_tributacao: $("#tipo_tributacao").val(), aliquota: $("#aliquota").val(), frete_base: $("#frete_base").is(":checked") ? "S" : "N",
            subtrai_desconto: $("#subtrai_desconto").is(":checked") ? "S" : "N", livro_fiscal: $("#livro_fiscal").val(), creditar: $("#creditar").val(),
            enquadramento: $("#enquadramento").val(), classe_enquadramento: $("#classe_enquadramento").val().trim(), selo: Number($("#selo").val()) || 0,
            qtde_selos: $("#qtde_selos").val().trim(), justificativa: $("#justificativa").val().trim(),
        },
        ii: { tec: $("#tec").val(), incide_total_produtos: $("#incide_total_produtos").is(":checked") ? "S" : "N" },
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    if (!$("#todas_ufs").is(":checked") && !d.destinatario.ufs.length) p.push(["#todas_ufs", 'Marque ao menos uma UF do destinatário ou "Todas as UFs".']);
    const valor = lerNumero(d.ipi.aliquota);
    if (!Number.isFinite(valor) || valor < 0) p.push(["#aliquota", "Informe um valor de IPI válido."]);
    else if (tela.csts_valor_obrigatorio.includes(d.ipi.cst) && !(valor > 0)) p.push(["#aliquota", `Com o CST ${d.ipi.cst}, informe ${d.ipi.tipo_tributacao === "V" ? "o valor por unidade" : "a alíquota"} do IPI.`]);
    const tec = lerNumero(d.ii.tec);
    if (!Number.isFinite(tec) || tec < 0 || tec > 999.99) p.push(["#tec", "A alíquota do II (TEC) vai de 0 a 999,99%."]);
    if (d.ipi.qtde_selos !== "" && !/^\d+$/.test(d.ipi.qtde_selos)) p.push(["#qtde_selos", "A quantidade de selos é um número inteiro."]);
    problemasAplicacao().forEach((x) => p.push([x.alvo, x.texto]));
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
    const r = modo === "edit" ? await api_requisicao("PUT", `/regra_ipi/${$tela().data("id")}`, d) : await api_requisicao("POST", "/regra_ipi/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        // Equivalente a outra regra: mostra qual e oferece abri-la em outra aba
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Já existe uma regra equivalente", text: r.mensagem || (r.dados && r.dados.message),
                showCancelButton: true, confirmButtonText: "Ver a outra regra", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#1e1d3f",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/ipi_rules/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar a regra");
    }
    alterado = false;
    if (await seguranca.concluir(r)) return;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/ipi_rules/view/${r.dados.codigo}`), 700);
}

/** "Copiar de outra regra" (o "Copiar..." do desktop, que aqui traz também as listas e as UFs). */
function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra regra", endpoint: "/regra_ipi/", placeholder: "Descrição, código ou CST",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || "(sem descrição)", subtitulo: `${r.operacao} · CST ${r.cst.codigo} · ${r.texto_ipi} · produtos: ${r.produtos.texto}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra regra", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/ipi_rules/create?copiar=${r.codigo}`;
        },
    });
}

/** Ao trocar a empresa da regra com transações específicas de outra empresa, avisa (cmbEmpresaChange do desktop). */
function avisarTransacoes() {
    const outras = transacoesDeOutraEmpresa($("#filial").val());
    if (outras.length) toastr["warning"](`As transações ${outras.map((x) => `${x.codigo} (empresa ${x.filial})`).join(", ")} não são da empresa escolhida. Remova-as ou escolha "Todas as empresas".`);
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/regra_ipi/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a regra", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/ipi_rules`;
            return;
        }
        tela = meta.tela;
        preencherSelects(meta.empresas || []);
        let dados = null;
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/regra_ipi/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Regra de IPI e II não encontrada." }, "Regra não disponível");
                location.href = `${base()}/general/ipi_rules`;
                return;
            }
            registro = r.dados;
            dados = registro;
            preencher(registro);
            iniciarHistorico({ tabela: "regras_ipi_ii", registroId: registro.historico_id });
        } else {
            const copiar = Number($tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/regra_ipi/${copiar}`) : null;
            if (origem && origem.ok) {
                dados = origem.dados;
                preencher(dados, { copia: true });
                toastr["info"](`Copiado da regra ${dados.codigo}. Ajuste as condições: duas regras não podem ser equivalentes.${dados.transacoes.ocultas ? ` ${dados.transacoes.ocultas === 1 ? "Não veio" : "Não vieram"} ${textoOcultas(dados.transacoes.ocultas)}.` : ""}`);
            } else {
                $("#todas_ufs").prop("checked", true);
                preencherCst("50");
            }
        }
        await iniciarAplicacao({ tela, dados, modo, aoAlterar: marcarAlterado, filial: () => Number($("#filial").val()) || 0 });
        atualizarDependentes();
        atualizarPrioridade();

        if (modo !== "create") avisarPendente({ imposto: "IPI_II", regra: $tela().data("id"), antesDe: "#form-cadastro" });
        if (modo === "view") {
            $("#menu_regra").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/ipi_rules`; } });
            return;
        }
        $("#ent_sai").on("change", () => { preencherCst($("#cst").val()); atualizarDependentes(); });
        $("#cst, #tipo_tributacao, #livro_fiscal, #selo, #dominio, #todas_ufs").on("change", atualizarDependentes);
        $("#filial").on("change", avisarTransacoes);
        $("#qtde_selos").on("input", function () { $(this).val($(this).val().replace(/\D/g, "").slice(0, 9)); });
        $("#aliquota, #tec").on("blur", function () {
            const v = lerNumero($(this).val());
            const casas = this.id === "aliquota" && $("#tipo_tributacao").val() === "V" ? 4 : 2;
            if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(num(v, casas));
        });
        $("#btn_copiar_regra").on("click", copiarDeOutra);
        seguranca = await iniciarRegraImposto({
            imposto: "IPI_II", codigo: modo === "edit" ? $tela().data("id") : null, tela: "general/ipi_rules", coletar, validar, salvar: () => salvar(modo),
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number($tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}
