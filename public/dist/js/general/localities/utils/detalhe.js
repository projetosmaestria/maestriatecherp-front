import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { registros, seloLocalidade, km } from "./listagem.js";

/*
 * Prévia da localidade na listagem e o quadro "Uso" da tela (GET /localidade/:id): onde o código IBGE é usado.
 */

const linha = (rotulo, valor) => `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`;
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

/** Texto do uso (prévia e tela). */
export function htmlUso(d) {
    if (d.exterior) return '<p class="mb-0 small">É o código especial das notas fiscais para clientes e fornecedores do exterior: não pode ser excluído.</p>';
    if (!d.uso.length) return '<p class="mb-0 small">O código IBGE não é usado em nenhum cadastro: a localidade pode ser excluída.</p>';
    return `<p class="small mb-1">O código IBGE ${escapar(d.ibge)} está em:</p><ul class="small mb-1">${d.uso.map((u) => `<li>${escapar(u)}</li>`).join("")}</ul>
        <p class="small text-muted mb-0">Por isso a localidade não pode ser excluída.</p>`;
}

function desenhar(d) {
    if (!registros.has(String(d.id))) registros.set(String(d.id), d);
    return {
        titulo: escapar(`${d.nome}/${d.uf}`),
        subtitulo: `IBGE ${escapar(d.ibge)} · ${seloLocalidade(d)}`,
        corpo: [
            bloco("Localidade", [linha("Estado", escapar(d.uf)), linha("Código IBGE", escapar(d.ibge)), linha("Capital / interior", seloLocalidade(d)),
                d.tem_distancia ? linha("Distância (km)", km(d.distancia_km) || "—") : ""].join("")),
            bloco("Uso", htmlUso(d)),
        ].join(""),
        rodape: rodapePrevia({
            abrir: `${base()}/general/localities/view/${d.id}`, rotuloAbrir: "Abrir localidade",
            editar: linkPermitido(`${base()}/general/localities/edit/${d.id}`, "alterar"), menu: menuAcoes(d),
        }),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "localidades",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/localidade/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
