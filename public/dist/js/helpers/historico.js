import { api_get } from "./api/get.js";

/*
 * Histórico de alterações de um registro (auditoria gravada pela API em xlog.log_alteracao).
 *
 * Na view, use o bloco padrão (ver app/Views/includes/historico_alteracoes.php) e chame:
 *   iniciarHistorico({ tabela: "cad_forn", registroId: $("#id").val() });
 * A lista só é buscada quando o usuário abre a seção. Sem a permissão do Log de usuário (065.01)
 * a view não inclui a seção e nada é feito aqui.
 *
 * Histórico agrupado (registro + partes ligadas a ele, numa lista só): informe o endpoint da API que monta
 * a lista, no lugar de tabela/registroId. Cada item traz `parte` (ex.: "Entrada"), exibida ao lado da ação:
 *   iniciarHistorico({ endpoint: `/apontamento/${cod}/historico` });
 *
 * Prévia (painel lateral) ou janela montada no JS: inclua na view 'includes/modelo_historico' e ponha no HTML
 *   blocoHistorico({ endpoint, parametros })   // "" sem a permissão; a lista é buscada ao abrir a seção
 */

const POR_PAGINA = 20;
const ACOES = {
    I: { texto: "Incluído", cor: "success" },
    A: { texto: "Alterado", cor: "primary" },
    E: { texto: "Excluído", cor: "danger" },
};

function escapar(texto) {
    return String(texto ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}

export function dataHora(texto) {
    const [data, hora = ""] = String(texto || "").split(" ");
    const [a, m, d] = data.split("-");
    return d ? `${d}/${m}/${a} ${hora.slice(0, 5)}` : texto;
}

// Data gravada como AAAA-MM-DD aparece como DD/MM/AAAA; em campo de mês ("Mês do arquivo"), como MM/AAAA
function valor(texto, rotulo = "") {
    if (texto === "" || texto === null || texto === undefined) return '<span class="text-muted">(vazio)</span>';
    const [, a, m, d] = /^(\d{4})-(\d{2})-(\d{2})$/.exec(texto) || [];
    if (!a) return escapar(texto);
    return /^mês\b/i.test(rotulo) && d === "01" ? `${m}/${a}` : `${d}/${m}/${a}`;
}

// Uma entrada do histórico (cabeçalho com ação, data, usuário e IP + tabela Campo / Antes / Depois)
export function renderizar(item) {
    const acao = ACOES[item.acao] || { texto: item.acao, cor: "secondary" };
    const linhas = (item.alteracoes || []).map((c) => {
        if (item.acao === "I") return `<tr><th>${escapar(c.rotulo)}</th><td colspan="2">${valor(c.para, c.rotulo)}</td></tr>`;
        if (item.acao === "E") return `<tr><th>${escapar(c.rotulo)}</th><td colspan="2">${valor(c.de, c.rotulo)}</td></tr>`;
        return `<tr><th>${escapar(c.rotulo)}</th><td class="historico-antes">${valor(c.de, c.rotulo)}</td><td class="historico-depois">${valor(c.para, c.rotulo)}</td></tr>`;
    }).join("");
    const cabecalhoTabela = item.acao === "A"
        ? '<thead><tr><th>Campo</th><th>Antes</th><th>Depois</th></tr></thead>'
        : `<thead><tr><th>Campo</th><th colspan="2">${item.acao === "E" ? "Valor no momento da exclusão" : "Valor informado"}</th></tr></thead>`;

    return `
        <li class="historico-item">
            <div class="historico-cabecalho">
                ${item.parte ? `<span class="badge badge-secondary historico-parte">${escapar(item.parte)}${item.parte_codigo ? ` ${escapar(item.parte_codigo)}` : ""}</span>` : ""}
                <span class="badge badge-${acao.cor}">${acao.texto}</span>
                <strong>${escapar(dataHora(item.data_hora))}</strong>
                <span>por ${escapar(item.apelido || "usuário " + item.usuario_id)}</span>
                ${item.ip ? `<small class="text-muted">IP ${escapar(item.ip)}</small>` : ""}
            </div>
            ${item.nota_acesso ? `<div class="small text-warning font-weight-bold mb-1"><i class="fas fa-user-secret mr-1" aria-hidden="true"></i>${escapar(item.nota_acesso)}</div>` : ""}
            ${linhas ? `<div class="table-responsive"><table class="table table-sm historico-tabela mb-0">${cabecalhoTabela}<tbody>${linhas}</tbody></table></div>` : ""}
        </li>`;
}

export function iniciarHistorico({ tabela, registroId, endpoint = "", parametros = {}, secao = "#secao_historico" }) {
    const $secao = $(secao);
    if (!$secao.length) return;
    const $lista = $secao.find(".historico-lista");
    const $mais = $secao.find(".historico-mais");
    const $status = $secao.find(".historico-status");
    let carregados = 0;
    let iniciado = false;

    async function carregar() {
        $mais.prop("disabled", true);
        const pagina = { offset: carregados, limit: POR_PAGINA };
        const resposta = await (endpoint
            ? api_get(endpoint, { ...parametros, ...pagina })
            : api_get("/log_alteracao/", { tabela, registro_id: registroId, ...pagina })).catch(() => null);
        $mais.prop("disabled", false);

        if (!resposta || !Array.isArray(resposta.data)) {
            $status.text("Não foi possível carregar o histórico agora.").removeClass("d-none");
            return;
        }
        if (carregados === 0 && resposta.data.length === 0) {
            $status.text("Nenhuma alteração registrada pelo Maestria ERP para este registro.").removeClass("d-none");
            return;
        }

        $status.addClass("d-none");
        $lista.append(resposta.data.map(renderizar).join(""));
        carregados += resposta.data.length;
        // Total no cabeçalho da própria seção (a tela pode ter mais de um histórico, ex.: Endereços)
        $secao.closest(".card").find(".historico-total").text(`· ${resposta.total} ${resposta.total === 1 ? "registro" : "registros"}`);
        
        $mais.toggleClass("d-none", carregados >= resposta.total);
    }

    $secao.on("show.bs.collapse", () => {
        if (iniciado) return;
        iniciado = true;
        carregar();
    });
    $mais.on("click", carregar);
}

let sequencia = 0;

/** HTML da seção de histórico para prévias e janelas, com id próprio (pode haver mais de uma aberta na tela). */
export function blocoHistorico({ endpoint, parametros = {} }) {
    const modelo = document.getElementById("modelo_historico_registro");
    if (!modelo) return "";
    const id = `historico_registro_${++sequencia}`;
    return modelo.innerHTML.replace(/secao_historico/g, id)
        .replace(`id="${id}"`, `id="${id}" data-historico="${escapar(JSON.stringify({ endpoint, parametros }))}"`);
}

// Um ouvinte só para todos os blocos: na primeira abertura, liga a seção e busca a lista
$(document).on("show.bs.collapse", "[data-historico]", function () {
    const $secao = $(this);
    const dados = JSON.parse($secao.attr("data-historico"));
    $secao.removeAttr("data-historico");
    iniciarHistorico({ ...dados, secao: $secao });
    $secao.triggerHandler("show.bs.collapse");
});
