import { api_get } from "../../../helpers/api/get.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../../helpers/historico.js";
import { abrirBusca } from "../../../helpers/modal_busca.js";
import { escapar, base } from "../../../helpers/acoes_registro.js";
import { menuAcoes, ligarAcoes } from "../utils/acoes.js";
import { iniciarRegraImposto, avisarPendente } from "../../../helpers/regra_imposto.js";

/*
 * Regra de ICMS do CT-e (Nova, Alterar e Ver), como o TFrmCadastroRegraICMSCTe do desktop: descrição, empresa,
 * destinatário contribuinte, CST, alíquota, incidência, código de benefício fiscal e as UFs de início e de fim da
 * prestação. Nova com ?copiar= parte de outra regra.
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
const GRADES = ["ufs_origem", "ufs_destino"];
const marcadas = (grade) => $(`#${grade} input:checked`).toArray().map((el) => el.value);
const marcarAlterado = () => { alterado = true; };

function contarUfs() {
    GRADES.forEach((g) => {
        const n = marcadas(g).length;
        $(`#qtd_${g}`).text(n === tela.ufs.length ? "Todas as UFs" : `${n} UF${n === 1 ? "" : "s"}`);
    });
}

function preencherSelects(empresas) {
    $("#empresa").html(opcoes([["0", "Todas as empresas"], ...empresas.map((e) => [e.valor, e.texto])], "0"));
    $("#destinatario_contribuinte").html(opcoes(Object.entries(tela.contribuinte), "INDIFERENTE"));
    $("#cst").html(opcoes(tela.csts.map((c) => [c.valor, c.texto]), "SIMPLES NACIONAL"));
    GRADES.forEach((g) => $(`#${g}`).html(tela.ufs.map((uf) => `<div class="custom-control custom-checkbox">
        <input type="checkbox" class="custom-control-input" id="${g}_${uf}" value="${uf}" ${leitura() ? "disabled" : ""}>
        <label class="custom-control-label" for="${g}_${uf}">${uf}</label></div>`).join("")));
    // Banco antigo: sem CST, benefício e contribuinte (valem o padrão e não são gravados)
    if (tela.indisponiveis.length) {
        $("#aviso_banco").removeClass("d-none");
        tela.indisponiveis.forEach((campo) => $(`#${campo}`).prop("disabled", true));
    }
}

function preencher(d, { copia = false } = {}) {
    $("#descricao").val(copia ? `${d.descricao || ""} (cópia)`.slice(0, tela.tamanho_descricao) : d.descricao || "");
    $("#empresa").val(String(d.empresa || 0));
    if ($("#empresa").val() === null) $("#empresa").append(`<option value="${d.empresa}">${d.empresa} - (empresa inativa)</option>`).val(String(d.empresa));
    $("#destinatario_contribuinte").val(d.destinatario_contribuinte || "INDIFERENTE");
    $("#cst").val(d.cst || "SIMPLES NACIONAL");
    $("#aliquota").val(num(d.aliquota));
    $("#incidencia").val(num(d.incidencia));
    $("#codigo_beneficio_fiscal").val(d.codigo_beneficio_fiscal || "");
    d.ufs_origem.forEach((uf) => $(`#ufs_origem_${uf}`).prop("checked", true));
    d.ufs_destino.forEach((uf) => $(`#ufs_destino_${uf}`).prop("checked", true));
    if (copia) return;
    $("#titulo_codigo").text(`nº ${d.codigo}`);
    $("#selos_regra").html(`<span class="badge badge-light border">${escapar(d.textos.icms.rotulo)}</span> <span class="badge badge-light border">${escapar(d.textos.icms.texto)}</span>`);
    $("#texto_uso").html(d.usos.length ? `Usada em ${escapar(d.usos.join(" e "))}. Regra usada não pode ser excluída.` : '<span class="text-muted">Nenhum conhecimento usa esta regra.</span>');
}

function coletar() {
    return {
        descricao: $("#descricao").val().trim(), empresa: Number($("#empresa").val()) || 0, destinatario_contribuinte: $("#destinatario_contribuinte").val(),
        cst: $("#cst").val(), aliquota: $("#aliquota").val(), incidencia: $("#incidencia").val(), codigo_beneficio_fiscal: $("#codigo_beneficio_fiscal").val().trim(),
        ufs_origem: marcadas("ufs_origem"), ufs_destino: marcadas("ufs_destino"),
    };
}

function validar(d) {
    $(".is-invalid").removeClass("is-invalid");
    const p = [];
    if (!d.descricao) p.push(["#descricao", "Informe a descrição."]);
    [["aliquota", "Alíquota"], ["incidencia", "Incidência"]].forEach(([id, rotulo]) => {
        const n = lerNumero(d[id]);
        if (!Number.isFinite(n) || n < 0 || n > 100) p.push([`#${id}`, `${rotulo}: de 0 a 100%.`]);
    });
    if (!d.ufs_origem.length) p.push(["#ufs_origem", "Marque ao menos uma UF de início da prestação."]);
    if (!d.ufs_destino.length) p.push(["#ufs_destino", "Marque ao menos uma UF de fim da prestação."]);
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
    const r = modo === "edit" ? await api_requisicao("PUT", `/regra_icms_cte/${$tela().data("id")}`, d) : await api_requisicao("POST", "/regra_icms_cte/", d);
    $b.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (!r.ok) {
        if (r.status === 409 && r.dados && r.dados.conflito) {
            const ok = await Swal.fire({
                icon: "warning", title: "Já existe uma regra equivalente", text: r.mensagem || (r.dados && r.dados.message),
                showCancelButton: true, confirmButtonText: "Ver a outra regra", cancelButtonText: "Voltar e ajustar", confirmButtonColor: "#1e1d3f",
            });
            if (ok.isConfirmed) window.open(`${base()}/general/cte_icms_rules/view/${r.dados.conflito}`, "_blank");
            return;
        }
        return avisarErroApi(r, "Não foi possível gravar a regra");
    }
    alterado = false;
    if (await seguranca.concluir(r)) return;
    toastr["success"](r.dados.message, "Sucesso");
    setTimeout(() => (location.href = `${base()}/general/cte_icms_rules/view/${r.dados.codigo}`), 700);
}

function copiarDeOutra() {
    abrirBusca({
        titulo: "Copiar de outra regra", endpoint: "/regra_icms_cte/", placeholder: "Descrição, código ou UF",
        item: (r) => ({ codigo: r.codigo, titulo: r.descricao || "(sem descrição)", subtitulo: `${r.icms.rotulo} · ${r.icms.texto} · ${r.prestacao.origem} → ${r.prestacao.destino}` }),
        aoSelecionar: async (r) => {
            if (alterado) {
                const ok = await Swal.fire({ icon: "question", title: "Copiar de outra regra", text: "O que você já preencheu será substituído. Continuar?", showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Voltar", confirmButtonColor: "#1e1d3f" });
                if (!ok.isConfirmed) return;
            }
            alterado = false;
            location.href = `${base()}/general/cte_icms_rules/create?copiar=${r.codigo}`;
        },
    });
}

export function iniciarFormulario(modo) {
    $(async function () {
        const meta = await api_get("/regra_icms_cte/filtros").catch(() => null);
        if (!meta || !meta.tela) {
            await Swal.fire({ icon: "error", title: "Não foi possível abrir a regra", text: "Verifique a conexão e tente de novo." });
            location.href = `${base()}/general/cte_icms_rules`;
            return;
        }
        tela = meta.tela;
        preencherSelects(meta.empresas || []);
        if (modo !== "create") {
            const r = await api_requisicao("GET", `/regra_icms_cte/${$tela().data("id")}`);
            if (!r.ok || !r.dados) {
                await avisarErroApi(r.status ? r : { status: 404, mensagem: "Regra de ICMS do CT-e não encontrada." }, "Regra não disponível");
                location.href = `${base()}/general/cte_icms_rules`;
                return;
            }
            registro = r.dados;
            preencher(registro);
            iniciarHistorico({ tabela: "regra_icms_cte", registroId: registro.historico_id });
        } else {
            const copiar = Number($tela().data("copiar")) || 0;
            const origem = copiar ? await api_requisicao("GET", `/regra_icms_cte/${copiar}`) : null;
            if (origem && origem.ok) {
                preencher(origem.dados, { copia: true });
                toastr["info"](`Copiado da regra ${origem.dados.codigo}. Ajuste as UFs ou o destinatário: duas regras não podem valer para o mesmo conhecimento.`);
            } else {
                $("#aliquota").val(num(0));
                $("#incidencia").val(num(100));
            }
        }
        contarUfs();

        if (modo !== "create") avisarPendente({ imposto: "CTE_ICMS", regra: $tela().data("id"), antesDe: "#form-cadastro" });
        if (modo === "view") {
            $("#menu_regra").html(menuAcoes(registro));
            ligarAcoes({ registro: () => registro, aoConcluir: () => { location.href = `${base()}/general/cte_icms_rules`; } });
            return;
        }
        $(".ufs-todas, .ufs-nenhuma").on("click", function () {
            $(`#${$(this).data("grade")} input`).prop("checked", $(this).hasClass("ufs-todas"));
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
            imposto: "CTE_ICMS", codigo: modo === "edit" ? $tela().data("id") : null, tela: "general/cte_icms_rules", coletar, validar, salvar: () => salvar(modo),
        });
        $("#btn_salvar").on("click", () => salvar(modo));
        $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
        window.addEventListener("beforeunload", (e) => { if (!alterado) return; e.preventDefault(); e.returnValue = ""; });
        alterado = modo === "create" && Number($tela().data("copiar")) > 0;
        $("#descricao").trigger("focus");
    });
}
