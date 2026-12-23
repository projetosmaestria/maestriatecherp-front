import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Cidade por UF do MDF-e (GET /mdfe/cadastro/municipios?uf=): select com busca (select2), usado no cadastro e nas janelas
 * de encerramento. O valor da opção é o código IBGE.
 */

const municipiosPorUf = new Map();

async function municipios(uf, silencioso) {
    if (!uf) return [];
    if (!municipiosPorUf.has(uf)) {
        const r = await api_requisicao("GET", `/mdfe/cadastro/municipios?uf=${encodeURIComponent(uf)}`, null, { silencioso });
        if (!r.ok) {
            toastr["error"](`Não foi possível carregar as cidades de ${escapar(uf)}. Escolha a UF de novo.`);
            return [];
        }
        municipiosPorUf.set(uf, r.dados);
    }
    return municipiosPorUf.get(uf);
}

export async function preencherMunicipios(seletor, uf, valor = "", { silencioso = false } = {}) {
    const $s = $(seletor).data("uf-pedida", uf || "");
    const lista = await municipios(uf, silencioso);
    // A UF mudou de novo enquanto a lista carregava: vale a última
    if ($s.data("uf-pedida") !== (uf || "")) return;
    $s.html(`<option value="">${uf ? "Selecione a cidade" : "Escolha a UF"}</option>${lista.map((m) => `<option value="${m.ibge}">${escapar(m.nome)}</option>`).join("")}`);
    $s.val(valor ? String(valor) : "").trigger("change.select2");
}

/** `$janela`: a janela em que o select está, para a busca do select2 aceitar digitação dentro dela. */
export function iniciarSelect2(seletor, $janela = null) {
    if (!$.fn.select2) return;
    $(seletor).select2({ theme: "bootstrap4", width: "100%", language: "pt-BR", placeholder: "Selecione a cidade", ...($janela ? { dropdownParent: $janela } : {}) });
}
