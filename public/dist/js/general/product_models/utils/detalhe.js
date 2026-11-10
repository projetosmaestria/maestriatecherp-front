import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base, dataBr } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloSituacao } from "./listagem.js";

/* Prévia do modelo na listagem (GET /modelo_produto/:id): situação, cadastro e uso nos produtos. */

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const qtd = (n) => (Number(n) || 0).toLocaleString("pt-BR");

/** Texto do uso (prévia e tela). */
export function htmlUso(d) {
    if (!d.uso.produtos) return '<p class="mb-0 small">Ainda não está em nenhum produto: pode ser excluído.</p>';
    const exemplos = d.uso.exemplos.map((p) => `<li class="pd-produto">${escapar(`${p.codigo} - ${p.descricao}`)}</li>`).join("");
    return `<p class="small mb-1">Está em <b>${qtd(d.uso.produtos)}</b> produto(s): não pode ser excluído. Para tirá-lo de uso, inative-o.</p>
        <ul class="small mb-0">${exemplos}</ul>${d.uso.produtos > d.uso.exemplos.length ? `<p class="small text-muted mb-0">Mostrando ${d.uso.exemplos.length} de ${qtd(d.uso.produtos)}.</p>` : ""}`;
}

function desenhar(d) {
    if (!registros.has(String(d.id))) registros.set(String(d.id), d);
    return {
        titulo: escapar(d.descricao),
        subtitulo: `Modelo ${d.id} · ${seloSituacao(d.ativo)}`,
        corpo: [bloco("Modelo", [linha("Situação", seloSituacao(d.ativo)), linha("Cadastro", dataBr(d.cadastro) || "—")].join("")), bloco("Uso nos produtos", htmlUso(d))].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/product_models/view/${d.id}`, rotuloAbrir: "Abrir modelo",
            editar: linkPermitido(`${base()}/general/product_models/edit/${d.id}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "modelos_produto",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/modelo_produto/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
