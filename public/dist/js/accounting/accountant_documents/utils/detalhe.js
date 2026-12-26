import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { mesBr } from "../../utils/mes.js";
import { API, ROTA, itensMenu, selo, vencimento, corValidade } from "./acoes.js";
import { listaArquivos, ligarArquivos } from "./arquivos.js";
import { registros } from "./listagem.js";

/* Prévia do documento na listagem (GET /contador_documento/:id), com os arquivos para abrir ou baixar. */

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const secao = (titulo, html) => `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>`;

function desenhar(d) {
    registros.set(String(d.codigo), d);
    const pagina = (modo) => `${base()}/${ROTA}/${modo}/${encodeURIComponent(d.codigo)}`;
    return {
        titulo: escapar(d.titulo), subtitulo: escapar(d.empresa),
        corpo: [
            secao("Documento", [linha("Categoria", escapar(d.categoria_nome)), linha("Mês", d.mes ? mesBr(d.mes) : ""),
                linha("Validade", d.validade ? `${dataBr(d.validade)} ${selo(d)}${vencimento(d) ? `<br><span class="${corValidade(d)}">${vencimento(d)}</span>` : ""}` : "Sem validade"),
                linha("Enviado por", `${escapar(d.enviado_por)} (${d.lado_nome.toLowerCase()})`), linha("Em", dataBr(d.enviado_em)), linha("Observação", escapar(d.observacao))].join("")),
            secao("Arquivos", listaArquivos(d)),
        ].join(""),
        rodape: rodapePrevia({ abrir: pagina("view"), rotuloAbrir: "Abrir documento", editar: d.pode.alterar ? linkPermitido(pagina("edit"), "alterar") : "", menu: itensMenu(d) }),
    };
}

export function criarPrevia() {
    const painel = criarPainelDetalhe({
        chave: "contador_documento",
        carregar: async (codigo) => {
            const r = await api_requisicao("GET", `${API}/${encodeURIComponent(codigo)}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
    ligarArquivos("body", () => painel.atual());
    return painel;
}
