import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { iniciarRegraImposto, avisarPendente } from "../../../helpers/regra_imposto.js";

/*
 * Regra de PIS/COFINS do CT-e (Nova, Alterar e Ver), como o TFrmCadastroRegraPISCOFINSCTe do desktop: descrição,
 * empresa emitente, alíquotas, condições do emitente (origem, regime, tipo de empresa) e do destinatário (origem,
 * pessoa, consumidor final, SUFRAMA, tipo de empresa, regime) e as UFs de fim. As condições vêm da API (tela.condicoes).
 * Nova com ?copiar= parte de outra regra.
 */

let alterado = false;
let registro = null;
let tela = null;
let seguranca = null; // data de início, aprovação e, onde há, simulação (helpers/regra_imposto.js)
const $tela = () => $(".tela").first();
const leitura = () => $tela().data("modo") === "view";
const opcoes = (pares, atual) => pares.map(([v, t]) => `<option value="${escapar(v)}"${String(v) === String(atual) ? " selected" : ""}>${escapar(t)}</option>`).join("");
const num = (v) => (Number(v) || 0).toLocaleString("pt-BR", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const lerNumero = (v) => {
    const t = String(v ?? "").trim();
    if (!t) return 0;
    const n = Number(t.includes(",") ? t.replace(/\./g, "").replace(",", ".") : t);
    return Number.isFinite(n) ? n : NaN;
};
const idCondicao = (c) => `${c.parte}_${c.campo}`;
const ROTULO_CURTO = (c) => c.rotulo.replace(/ do emitente$| do destinatário$/, "");
const marcadas = () => $("#ufs_destino input:checked").toArray().map((el) => el.value);
const marcarAlterado = () => { alterado = true; };

function contarUfs() {
    const n = marcadas().length;
    $("#qtd_ufs_destino").text(n === tela.ufs.length ? "Todas as UFs" : `${n} UF${n === 1 ? "" : "s"}`);
}

function montarCampos(empresas) {
    $("#empresa").html(opcoes([["0", "Todas as empresas"], ...empresas.map((e) => [e.valor, e.texto])], "0"));
    for (const parte of ["emitente", "destinatario"]) {
        $(`#campos_${parte}`).html(tela.condicoes.filter((c) => c.parte === parte).map((c) => `
            <div class="col-12 col-md-6 ${parte === "destinatario" ? "col-xl-4" : "col-xl-12"}"><div class="form-group">
                <label for="${idCondicao(c)}">${escapar(ROTULO_CURTO(c))}</label>
                <select id="${idCondicao(c)}" class="form-control" ${leitura() ? "disabled" : ""}>${opcoes(Object.entries(c.opcoes), "INDIFERENTE")}</select>
            </div></div>`).join(""));
    }
    $("#ufs_destino").html(tela.ufs.map((uf) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input" id="ufs_destino_${uf}" value="${uf}" ${leitura() ? "disabled" : ""}>
        <label class="custom-control-label" for="ufs_destino_${uf}">${uf}</label></div>`).join(""));
}

function preencher(d, { copia = false } = {}) {
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, tela.tamanho_descricao) : d.descricao || "");
    $("#empresa").val(String(d.empresa || 0));
    if ($("#empresa").val() === null) $("#empresa").append(`<option value="${d.empresa}">${d.empresa} - (empresa inativa)</option>`).val(String(d.empresa));
    $("#aliquota_pis").val(num(d.aliquota_pis));
    $("#aliquota_cofins").val(num(d.aliquota_cofins));
    tela.condicoes.forEach((c) => $(`#${idCondicao(c)}`).val((d[c.parte] || {})[c.campo] || "INDIFERENTE"));
    d.ufs_destino.forEach((uf) => $(`#ufs_destino_${uf}`).prop("checked", true));
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_regra").html(`<span class="badge badge-light border">${escapar(d.textos.aliquotas.texto)}</span>`);
    $("#texto_uso").html(d.usos.length ? `Usada em ${escapar(d.usos.join(" e "))}. Regra usada não pode ser excluída.` : '<span class="text-muted">Nenhum conhecimento usa esta regra.</span>');
}

function coletar() {
    const d = {
        descricao: $("#descricao").val().trim(), empresa: Number($("#empresa").val()) || 0,
        aliquota_pis: $("#aliquota_pis").val(), aliquota_cofins: $("#aliquota_cofins").val(), emitente: {}, destinatario: {}, ufs_destino: marcadas(),
    };
    tela.condicoes.forEach((c) => { d[c.parte][c.campo] = $(`#${idCondicao(c)}`).val(); });
    return d;
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    [["aliquota_pis", "Alíquota do PIS"], ["aliquota_cofins", "Alíquota da COFINS"]].forEach(([id, rotulo]) => {
        const n = lerNumero(d[id]);
        if (!Number.isFinite(n) || n < 0 || n > 100) p.push([`#${id}`, `${rotulo}: de 0 a 100%.`]);
    });
    if (!d.ufs_destino.length) p.push(["#ufs_destino", "Marque ao menos uma UF de fim da prestação (ou todas)."]);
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
    const r = modo === "edit" ? await api_requisicao("PUT", `/regra_pis_cofins_cte/${$tela().data("id")}`, d) : await api_requisicao("POST", "/regra_pis_cofins_cte/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Já existe uma regra que vale para o mesmo conhecimento", text: r.mensagem || (r.dados && r.dados.message),
                showCancelButton: true, confirmButtonText: "Ver a outra regra", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#375265",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/cte_pis_cofins_rules/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar a regra");
    }
    alterado = false;
    if (await seguranca.concluir(r)) return;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/cte_pis_cofins_rules/view/${r.dados.codigo}`), 700);
}

function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra regra", endpoint: "/regra_pis_cofins_cte/", placeholder: "Descrição, código ou UF",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || "(sem descrição)", subtitulo: `${r.aliquotas.texto} · ${r.condicoes} · fim: ${r.texto_ufs}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra regra", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#375265" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/cte_pis_cofins_rules/create?copiar=${r.codigo}`;
        },
    });
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/regra_pis_cofins_cte/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a regra", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/cte_pis_cofins_rules`;
            return;
        }
        tela = meta.tela;
        montarCampos(meta.empresas || []);
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/regra_pis_cofins_cte/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Regra de PIS/COFINS do CT-e não encontrada." }, "Regra não disponível");
                location.href = `${base()}/general/cte_pis_cofins_rules`;
                return;
            }
            registro = r.dados;
            preencher(registro);
            iniciarHistorico({ tabela: "regra_pis_cofins_cte", registroId: registro.historico_id });
        } else {
            const copiar = Number($tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/regra_pis_cofins_cte/${copiar}`) : null;
            if (origem && origem.ok) {
                preencher(origem.dados, { copia: true });
                toastr["info"](`Copiado da regra ${origem.dados.codigo}. Ajuste as condições ou as UFs: duas regras não podem valer para o mesmo conhecimento.`);
            } else {
                $("#aliquota_pis, #aliquota_cofins").val(num(0));
                $("#ufs_destino input").prop("checked", true); // como o "(INDIF.)" do desktop
            }
        }
        contarUfs();

        if (modo !== "create") avisarPendente({ imposto: "CTE_PIS_COFINS", regra: $tela().data("id"), antesDe: "#form-cadastro" });
        if (modo === "view") {
            $("#menu_regra").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/cte_pis_cofins_rules`; } });
            return;
        }
        $(".ufs-todas, .ufs-nenhuma").on("click", function () {
            $("#ufs_destino input").prop("checked", $(this).hasClass("ufs-todas"));
            contarUfs();
            marcarAlterado();
        });
        $("#form-cadastro").on("change", ".ufs-grade input", contarUfs);
        $("#form-cadastro").on("blur", ".numero", function () {
            const v = lerNumero($(this).val());
            if (String($(this).val()).trim() && Number.isFinite(v)) $(this).val(num(v));
        });
        $("#btn_copiar_regra").on("click", copiarDeOutra);
        seguranca = await iniciarRegraImposto({
            imposto: "CTE_PIS_COFINS", codigo: modo === "edit" ? $tela().data("id") : null, tela: "general/cte_pis_cofins_rules", coletar, validar, salvar: () => salvar(modo),
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number($tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}
