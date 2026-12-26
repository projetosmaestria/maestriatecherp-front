import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, escapar, dataBr, base } from "../../../helpers/acoes_registro.js";
import { API, ROTA, LADOS, itensMenu, selo, aguardando, prazo, corPrazo } from "./acoes.js";
import { registros } from "./listagem.js";

/* Prévia da pendência na listagem (GET /contador_pendencia/:id), com as três últimas mensagens. */

const linha = (rotulo, valor) => (valor ? `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>` : "");
const secao = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const cortar = (t) => (t.length > 220 ? `${t.slice(0, 220).trimEnd()}…` : t);
const arquivos = (m) => (m.arquivos.length ? `<div class="text-muted small"><i class="fas fa-paperclip mr-1"></i>${m.arquivos.map((a) => escapar(a.nome)).join(", ")}</div>` : "");
const mensagem = (m) => `<div class="mb-2"><div class="small text-muted">${escapar(m.autor || m.lado_nome)} · ${m.lado_nome} · ${dataBr(m.em)}</div>${m.texto ? `<div style="word-break:break-word">${escapar(cortar(m.texto))}</div>` : ""}${arquivos(m)}</div>`;

function desenhar(p) {
    registros.set(String(p.codigo), p);
    const ultimas = p.conversa.slice(-3);
    const antes = p.conversa.length - ultimas.length;
    return {
        titulo: escapar(p.titulo), subtitulo: escapar(p.empresa),
        corpo: [
            secao("Pendência", [linha("Situação", selo(p)), linha("Aguardando", aguardando(p)), linha("Prazo", p.prazo ? `${dataBr(p.prazo)}${prazo(p) ? `<br><span class="${corPrazo(p)}">${prazo(p)}</span>` : ""}` : ""),
                linha("Pedida por", `${escapar(p.aberta_por)} (${LADOS[p.lado].toLowerCase()})`), linha("Em", dataBr(p.aberta_em)), linha("Motivo do cancelamento", escapar(p.motivo))].join("")),
            secao("Conversa", `${antes > 0 ? `<div class="small text-muted mb-2">${antes === 1 ? "1 mensagem anterior" : `${antes} mensagens anteriores`}</div>` : ""}${ultimas.map(mensagem).join("")}`),
        ].join(""),
        rodape: rodapePrevia({ abrir: `${base()}/${ROTA}/view/${encodeURIComponent(p.codigo)}`, rotuloAbrir: "Abrir pendência", menu: itensMenu(p) }),
    };
}

export const criarPrevia = () => criarPainelDetalhe({
    chave: "contador_pendencia",
    carregar: async (codigo) => {
        const r = await api_requisicao("GET", `${API}/${encodeURIComponent(codigo)}`);
        if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
        return r.dados;
    },
    desenhar,
});
