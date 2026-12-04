import { api_requisicao } from "./api/requisicao.js";

/*
 * Campos do MaestriaTech Chat nos cadastros: atendente e carteira do colaborador (include includes/campo_xkeychat_colaborador.php)
 * e equipe do departamento. O card (#card_xkeychat) só aparece quando alguma empresa liberada ao usuário tem o MaestriaTech Chat
 * ativo; as listas vêm do MaestriaTech Chat dessa empresa (GET /xkeychat/empresa/:id/cadastros/atendentes|carteiras|equipes).
 *
 *   await iniciarCamposXkeychat();      // antes de preencher
 *   preencherXkeychat(registro);        // xkeychat_atendente, xkeychat_carteira, xkeychat_equipe (os que a tela tem)
 *   Object.assign(dados, valoresXkeychat());   // {} quando o card está oculto (não apaga o que está gravado)
 */

let ativo = false;
const CAMPOS = [["xkeychat_atendente", "atendentes", "Nenhum"], ["xkeychat_carteira", "carteiras", "Nenhuma"], ["xkeychat_equipe", "equipes", "Nenhuma"]];
const presentes = () => CAMPOS.filter(([campo]) => $("#" + campo).length);
const escapar = (t) => String(t ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

async function opcoes(empresa, tipo, $select, vazio) {
    const r = await api_requisicao("GET", `/xkeychat/empresa/${empresa}/cadastros/${tipo}`);
    const itens = r.ok ? (r.dados.data || []) : [];
    $select.html(`<option value="">${vazio}</option>` + itens.map((i) => `<option value="${escapar(i.id)}">${escapar(i.nome)}</option>`).join(""));
}

export async function iniciarCamposXkeychat() {
    if (!$("#card_xkeychat").length) return false;
    const r = await api_requisicao("GET", "/xkeychat/ativo");
    const empresas = r.ok ? (r.dados.empresas || []) : [];
    if (!empresas.length) return false;
    ativo = true;
    await Promise.all(presentes().map(([campo, tipo, vazio]) => opcoes(empresas[0], tipo, $("#" + campo), vazio)));
    $("#card_xkeychat").prop("hidden", false);
    return true;
}

export function preencherXkeychat(c) {
    if (!ativo || !c) return;
    for (const [campo] of presentes()) {
        const vazio = "(gravado)";
        const v = String(c[campo] || "");
        const $s = $("#" + campo);
        if (v && !$s.find(`option[value="${CSS.escape(v)}"]`).length) $s.append(`<option value="${escapar(v)}">${escapar(v)} ${vazio}</option>`);
        $s.val(v);
    }
}

export function valoresXkeychat() {
    if (!ativo) return {};
    return Object.fromEntries(presentes().map(([campo]) => [campo, $("#" + campo).val() || ""]));
}
