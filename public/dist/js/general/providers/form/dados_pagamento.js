import { api_requisicao } from "../../../helpers/api/requisicao.js";

/*
 * Dados do fornecedor para o pagamento pelo banco (Financeiro > Pagamentos por remessa): tipo da chave PIX, tipo de
 * conta e CPF/CNPJ do titular da conta, que o cadastro do fornecedor (cad_forn) não tem. Lidos em
 * GET /pagamento_remessa/fornecedor/:id e gravados depois que o fornecedor é salvo, em PUT
 * /pagamento_remessa/fornecedor/:id (002.03; a API confere a chave PIX com o tipo e responde 422 com os problemas).
 */

const digitos = (v) => String(v ?? "").replace(/\D/g, "");
let original = null;
let tipoSugerido = false;

function cpfValido(d) {
    if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
    const dv = (n) => { let s = 0; for (let i = 0; i < n; i += 1) s += Number(d[i]) * (n + 1 - i); const r = (s * 10) % 11; return r === 10 ? 0 : r; };
    return dv(9) === Number(d[9]) && dv(10) === Number(d[10]);
}

function cnpjValido(d) {
    if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
    const dv = (n) => { const p = n === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2]; let s = 0; for (let i = 0; i < n; i += 1) s += Number(d[i]) * p[i]; const r = s % 11; return r < 2 ? 0 : 11 - r; };
    return dv(12) === Number(d[12]) && dv(13) === Number(d[13]);
}

/** Tipo da chave quando não há dúvida (mesma regra da API): e-mail, aleatória, +55..., CNPJ, CPF que não parece celular. */
function inferirTipo(chave) {
    const c = String(chave || "").trim();
    if (!c) return "";
    if (c.includes("@")) return "EMAIL";
    if (/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(c)) return "ALEATORIA";
    if (/^\+\d{12,13}$/.test(c.replace(/[\s()-]/g, ""))) return "TELEFONE";
    const d = digitos(c);
    if (d.length === 14 && cnpjValido(d)) return "CPF_CNPJ";
    if (d.length === 11 && cpfValido(d) && !/^\d{2}9/.test(d)) return "CPF_CNPJ";
    return "";
}

const atuais = () => ({
    pix_tipo: String($("#pg_pix_tipo").val() || ""),
    tipo_conta: String($("#pg_tipo_conta").val() || "CC"),
    documento_titular: digitos($("#pg_documento_titular").val()),
});

function ajudaTipo(texto) {
    $("#pg_pix_tipo_ajuda").text(texto || "Necessário para pagar por PIX pela remessa do banco.");
}

/** Lê os dados do fornecedor (editar/visualizar). */
export async function carregarDadosPagamento(id) {
    if (!$("#pg_pix_tipo").length || !id) return;
    const r = await api_requisicao("GET", `/pagamento_remessa/fornecedor/${encodeURIComponent(id)}`);
    if (!r.ok || !r.dados) return;
    const d = r.dados;
    $("#pg_pix_tipo").val(d.pix_tipo || d.pix_tipo_sugerido || "");
    $("#pg_tipo_conta").val(d.tipo_conta || "CC");
    $("#pg_documento_titular").val(d.documento_titular || "");
    tipoSugerido = !d.pix_tipo && !!d.pix_tipo_sugerido;
    if (tipoSugerido) ajudaTipo("Sugerido pela chave PIX: confira e salve.");
    original = { pix_tipo: d.pix_tipo || "", tipo_conta: d.tipo_conta || "CC", documento_titular: digitos(d.documento_titular), chave_pix: String(d.chave_pix || "") };
}

/** Sugere o tipo ao digitar a chave PIX (só quando o tipo está vazio ou foi sugerido). */
export function ligarDadosPagamento() {
    $("#chave_pix").on("input", function () {
        const atual = $("#pg_pix_tipo").val();
        if (atual && !tipoSugerido) return;
        const tipo = inferirTipo($(this).val());
        if (tipo || tipoSugerido) {
            $("#pg_pix_tipo").val(tipo);
            tipoSugerido = !!tipo;
            ajudaTipo(tipo ? "Sugerido pela chave PIX: confira." : "");
        }
    });
    $("#pg_pix_tipo").on("change", () => { tipoSugerido = false; ajudaTipo(""); });
}

/** Pendências para a validação do formulário: [{ campo, texto }]. */
export function pendenciasDadosPagamento() {
    const p = [];
    if (!$("#pg_pix_tipo").length) return p;
    const d = atuais();
    if (d.documento_titular && !(cpfValido(d.documento_titular) || cnpjValido(d.documento_titular))) p.push({ campo: "#pg_documento_titular", texto: "CPF/CNPJ do titular da conta inválido" });
    if (String($("#chave_pix").val() || "").trim() && !d.pix_tipo) p.push({ campo: "#pg_pix_tipo", texto: "Tipo da chave PIX (telefone, e-mail, CPF/CNPJ ou aleatória)" });
    return p;
}

/**
 * Grava os dados depois do fornecedor salvo (só se algo mudou, ou no cadastro novo com algum dado informado).
 * Devolve { ok: true } ou o resultado de api_requisicao com o erro.
 */
export async function gravarDadosPagamento(id) {
    if (!$("#pg_pix_tipo").length || !id) return { ok: true };
    const d = atuais();
    const chave = String($("#chave_pix").val() || "").trim();
    const base = original || { pix_tipo: "", tipo_conta: "CC", documento_titular: "", chave_pix: "" };
    const mudou = d.pix_tipo !== base.pix_tipo || d.tipo_conta !== base.tipo_conta || d.documento_titular !== base.documento_titular || (chave !== base.chave_pix && !!d.pix_tipo);
    if (!mudou) return { ok: true };
    const r = await api_requisicao("PUT", `/pagamento_remessa/fornecedor/${encodeURIComponent(id)}`, { ...d, chave_pix: chave });
    if (r.ok) original = { ...d, chave_pix: chave };
    return r;
}
