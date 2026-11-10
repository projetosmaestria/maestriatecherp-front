import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base, dataBr } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, miniatura, textoMedidas, seloFormato } from "./listagem.js";

/* Prévia da etiqueta na listagem (GET /etiqueta_produto/:id): a imagem ampliada, as medidas e o uso nos produtos. */

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const qtd = (n) => (Number(n) || 0).toLocaleString("pt-BR");

/** Texto do uso (prévia e tela). */
export function htmlUso(d) {
    if (!d.uso.produtos) return '<p class="mb-0 small">Ainda não está em nenhum produto: pode ser excluída.</p>';
    const exemplos = d.uso.exemplos.map((p) => `<li class="pd-produto">${escapar(`${p.codigo} - ${p.descricao}`)}</li>`).join("");
    return `<p class="small mb-1">Está em <b>${qtd(d.uso.produtos)}</b> produto(s) e sai na impressão das etiquetas deles. Por isso não pode ser excluída.</p>
        <ul class="small mb-0">${exemplos}</ul>${d.uso.produtos > d.uso.exemplos.length ? `<p class="small text-muted mb-0">Mostrando ${d.uso.exemplos.length} de ${qtd(d.uso.produtos)}.</p>` : ""}`;
}

function desenhar(d) {
    if (!registros.has(String(d.id))) registros.set(String(d.id), { ...d, imagem: null });
    return {
        titulo: escapar(d.descricao),
        subtitulo: `Etiqueta ${d.id} · ${escapar(textoMedidas(d.medidas))} ${seloFormato(d.medidas)}`,
        corpo: [
            bloco("Imagem", miniatura(d, "img-etiqueta-grande")),
            bloco("Etiqueta", [linha("Arquivo", escapar(d.nome_arquivo || "—")), linha("Cadastro", dataBr(d.cadastro) || "—")].join("")),
            bloco("Uso nos produtos", htmlUso(d)),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/product_labels/view/${d.id}`, rotuloAbrir: "Abrir etiqueta",
            editar: linkPermitido(`${base()}/general/product_labels/edit/${d.id}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "etiquetas_produto",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/etiqueta_produto/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
