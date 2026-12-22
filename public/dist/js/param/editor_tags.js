import { api_requisicao, avisarErroApi } from "../helpers/api/requisicao.js";
import { escapar } from "../helpers/acoes_registro.js";

/*
 * Editor do texto com tags (view param/editor_tags.php): a lista de tags insere no cursor, a prévia vem da API com dados
 * de exemplo e o texto sugerido serve de ponto de partida.
 *
 *   const editor = criarEditorTags({ endpoint: "/textos_empresa/recibo", aoMudar });
 *   await editor.abrir();                      lê as tags em <endpoint>/opcoes; false se a API recusar
 *   editor.preencher({ forma, texto });        editor.valores() → { forma, texto }
 */

const semAcento = (t) => String(t).normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

/** Tag na largura pedida; no texto matricial, completada com os espaços que ela vai ocupar. */
function montarTag(codigo, largura, forma) {
    const n = Math.max(0, Math.min(999, parseInt(largura, 10) || 0));
    const tag = `»${codigo}[${String(n).padStart(3, "0")}]`;
    return forma === "M" ? tag.padEnd(n, " ") : tag;
}

function desenharTags(grupos) {
    $("#tags").html(grupos.map((g) => `
        <details ${g.recolhido ? "" : "open"}>
            <summary>${escapar(g.titulo)}</summary>
            ${g.repete ? `<button type="button" data-inserir="${escapar(g.repete)}"><code>${escapar(g.repete)}</code> Repete a linha seguinte para cada item</button>` : ""}
            ${g.tags.map((t) => `<button type="button" data-tag="${escapar(t.codigo)}"><code>${escapar(t.codigo)}</code> ${escapar(t.rotulo)}</button>`).join("")}
        </details>`).join(""));
}

/** Mostra só as tags com o texto procurado; os grupos com resultado ficam abertos. */
function filtrarTags(busca) {
    const procurado = semAcento(busca.trim());
    $("#tags details").each(function () {
        const $grupo = $(this);
        if ($grupo.data("aberto") === undefined) $grupo.data("aberto", this.open);
        const grupoAtende = semAcento($grupo.find("summary").text()).includes(procurado);
        const $botoes = $grupo.find("button").each(function () { $(this).toggle(grupoAtende || semAcento($(this).text()).includes(procurado)); });
        const algum = $botoes.toArray().some((b) => b.style.display !== "none");
        $grupo.toggle(algum);
        this.open = procurado ? algum : $grupo.data("aberto");
    });
}

export function criarEditorTags({ endpoint, aoMudar = () => {} }) {
    const campo = document.getElementById("texto");
    let sugestao = "";
    const valores = () => ({ forma: $("#forma").val(), texto: campo.value });

    function inserir(texto) {
        campo.focus();
        campo.setRangeText(texto, campo.selectionStart, campo.selectionEnd, "end");
        aoMudar();
    }

    async function mostrarPrevia() {
        const r = await api_requisicao("POST", `${endpoint}/previa`, valores());
        if (!r.ok) {
            avisarErroApi(r, "Não foi possível montar a prévia");
            return;
        }
        const html = r.dados.forma === "H";
        const desconhecidas = r.dados.tags_desconhecidas;
        $("#tags_desconhecidas").toggleClass("d-none", !desconhecidas.length)
            .text(desconhecidas.length ? `Tags que não existem neste documento e saem como foram digitadas: ${desconhecidas.map((c) => `»${c}`).join(", ")}.` : "");
        // O HTML abre numa moldura isolada: não executa scripts nem acessa a página
        $("#previa_html").toggleClass("d-none", !html).attr("srcdoc", html ? r.dados.texto : "");
        $("#previa_texto").toggleClass("d-none", html).text(html ? "" : r.dados.texto);
    }

    async function usarSugestao() {
        if (campo.value.trim()) {
            const r = await Swal.fire({
                icon: "question", title: "Trocar o texto?", text: "O texto sugerido entra no lugar do que está na tela. Nada é gravado até você salvar.",
                showCancelButton: true, confirmButtonText: "Trocar", cancelButtonText: "Voltar", confirmButtonColor: "#375265",
            });
            if (!r.isConfirmed) return;
        }
        preencher({ forma: "H", texto: sugestao });
        aoMudar();
    }

    /** Põe o formato e o texto na tela e volta para a aba Texto. */
    function preencher({ forma, texto }) {
        $("#forma").val(forma);
        campo.value = texto;
        campo.setSelectionRange(0, 0);
        campo.scrollTop = 0;
        $("#link_texto").tab("show");
    }

    async function abrir() {
        const r = await api_requisicao("GET", `${endpoint}/opcoes`);
        if (!r.ok) {
            avisarErroApi(r, "Não foi possível abrir a configuração");
            return false;
        }
        sugestao = r.dados.sugestao;
        desenharTags(r.dados.tags);
        return true;
    }

    $("#tags").on("click", "[data-tag]", function () { inserir(montarTag(this.dataset.tag, $("#largura_tag").val(), $("#forma").val())); });
    $("#tags").on("click", "[data-inserir]", function () { inserir(`${this.dataset.inserir}\n`); });
    $("#busca_tag").on("input", function () { filtrarTags(this.value); });
    $("#btnSugestao").on("click", usarSugestao);
    $("#link_previa").on("shown.bs.tab", mostrarPrevia);
    $("#texto").on("input", aoMudar);
    $("#forma").on("change", () => {
        aoMudar();
        if ($("#aba_previa").hasClass("active")) mostrarPrevia();
    });

    return { abrir, preencher, valores };
}
