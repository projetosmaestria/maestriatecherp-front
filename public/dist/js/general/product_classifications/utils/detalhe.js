import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base, dataBr } from "../../../helpers/acoes_registro.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/*
 * Prévia da classificação na listagem (GET /classificacao_produto/:id): caminho, classificações logo abaixo e alguns
 * produtos, sem sair da grid.
 */

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const qtd = (n) => (Number(n) || 0).toLocaleString("pt-BR");

function desenhar(d) {
    if (!registros.has(String(d.id))) registros.set(String(d.id), d);
    const caminho = d.caminho.map((a) => `${escapar(a.classificacao)} ${escapar(a.nome)}`).join("<br>");
    return {
        titulo: escapar(d.nome),
        subtitulo: `${escapar(d.classificacao)} · nº ${d.id} · ${d.nivel}º nível · ${seloSituacao(d.ativo)}`,
        corpo: [
            caminho ? bloco("Caminho", `<div class="small">${caminho}</div>`) : "",
            bloco("Uso", [
                linha("Produtos nesta classificação", qtd(d.uso.produtos)), linha("Produtos nas de baixo", qtd(d.uso.produtos_abaixo)),
                linha("Classificações abaixo", `${qtd(d.uso.abaixo)} (${qtd(d.uso.abaixo_ativas)} ativas)`), d.cadastro ? linha("Cadastro", dataBr(d.cadastro)) : "",
            ].join("")),
            d.filhas.length ? bloco("Logo abaixo", d.filhas.slice(0, 12).map((f) => linha(escapar(f.classificacao), `${escapar(f.nome)}${f.ativo === "N" ? " (inativa)" : ""}`)).join("")) : "",
            d.produtos.length ? bloco("Alguns produtos", d.produtos.map((p) => `<div class="small pd-produto">${escapar(`${p.codigo} - ${p.descricao}`)}</div>`).join("")) : "",
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/product_classifications/view/${d.id}`, rotuloAbrir: "Abrir classificação",
            editar: `href="${base()}/general/product_classifications/edit/${d.id}"`, menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "classificacao_produto",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/classificacao_produto/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
