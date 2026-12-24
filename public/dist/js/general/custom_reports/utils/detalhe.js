import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, dataBr } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { API, itensMenu, caminho } from "./acoes.js";
import { registros, selos } from "./listagem.js";

/* Prévia do relatório na listagem (GET /relatorios_personalizados/:id): do que trata e como foi montado. */

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${escapar(rotulo)}</span><span class="text-break">${valor}</span></div>` : "");
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");

function desenhar(d) {
    registros.set(String(d.id), { ...(registros.get(String(d.id)) || {}), ...d });
    const bloqueio = d.bloqueado ? `<div class="alert alert-warning py-2"><i class="fas fa-lock mr-1"></i>Você ainda não pode abrir este relatório. <a href="#" data-sem-permissao="${escapar(d.bloqueado)}">Ver o que falta</a></div>` : "";
    return {
        titulo: escapar(d.nome),
        subtitulo: `${escapar(d.fonte_nome)} ${selos(d)}`,
        corpo: bloqueio
            + (d.descricao ? `<p>${escapar(d.descricao)}</p>` : "")
            + bloco("Montagem", (d.montagem || []).map(([rotulo, texto]) => linha(rotulo, escapar(texto))).join(""))
            + bloco("Cadastro", linha("Criado por", escapar(d.usuario_nome || "")) + linha("Criado em", dataBr(d.data_cadastro)) + linha("Alterado em", dataBr(d.data_alteracao))),
        rodape: rodapePrevia({
            abrir: caminho("view", d.id), rotuloAbrir: "Abrir relatório",
            editar: d.pode_alterar ? linkPermitido(caminho("edit", d.id), "alterar") : "", menu: itensMenu(d),
        }),
    };
}

export const criarPrevia = () => criarPainelDetalhe({
    chave: "relatorios_personalizados",
    carregar: async (id) => {
        const r = await api_requisicao("GET", `${API}/${encodeURIComponent(id)}`);
        if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
        return r.dados;
    },
    desenhar,
});
