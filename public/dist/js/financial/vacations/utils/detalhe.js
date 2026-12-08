import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { criarPainelDetalhe } from "../../../helpers/painel_detalhe.js";
import { rodapePrevia, moeda, dataBr, escapar, base } from "../../../helpers/acoes_registro.js";
import { linkPermitido } from "../../../helpers/permissao.js";
import { menuAcoes } from "./acoes.js";
import { seloSituacao, seloVencido } from "./listagem.js";

/*
 * Prévia do lançamento de férias na listagem (GET /ferias/:id): colaborador, período aquisitivo e data limite, gozo,
 * abono, dias que ainda restam no período e todos os períodos do colaborador, sem sair da grid.
 */

const linha = (rotulo, valor) => (valor === "" || valor === null || valor === undefined ? "" : `<div class="pd-linha"><span>${rotulo}</span><span>${valor}</span></div>`);
const bloco = (titulo, html) => (html ? `<section class="pd-secao"><h3>${titulo}</h3>${html}</section>` : "");
const periodo = (i, f) => (i ? `${dataBr(i)} a ${dataBr(f)}` : "");
const dias = (n) => `${n} dia${n === 1 ? "" : "s"}`;
/** Dia seguinte (retorno ao trabalho), em 'AAAA-MM-DD'. */
const diaSeguinte = (d) => {
    const [a, m, dia] = d.split("-").map(Number);
    return new Date(Date.UTC(a, m - 1, dia + 1)).toISOString().slice(0, 10);
};

/** Rodapé: abrir o lançamento, o aviso de férias (com gozo marcado) e o menu Mais ações. */
function rodape(f) {
    const aviso = f.ferias_inicial
        ? `<a ${linkPermitido(`${base()}/financial/vacations/aviso/${f.codigo}`, "relatorios")} target="_blank" rel="noopener" class="btn btn-light border"><i class="fas fa-file-pdf mr-1"></i>Aviso de férias</a>`
        : "";
    const html = rodapePrevia({ abrir: `${base()}/financial/vacations/edit/${f.codigo}`, rotuloAbrir: "Abrir lançamento", editar: null, menu: menuAcoes(f) });
    const fimAbrir = html.indexOf("</a>") + 4;
    return html.slice(0, fimAbrir) + aviso + html.slice(fimAbrir);
}

function desenhar(f) {
    const periodos = (f.periodos || []).map((p) => `
        <div class="pd-linha${p.codigo === f.codigo ? " font-weight-bold" : ""}">
            <span>${escapar(periodo(p.aquisicao_inicial, p.aquisicao_final))}<br><small class="text-muted">${p.ferias_inicial ? `Gozo ${escapar(periodo(p.ferias_inicial, p.ferias_final))}` : "Sem gozo marcado"}</small></span>
            <span>${seloSituacao(p)}${p.dias_atraso > 0 ? ' <span class="badge badge-danger">Vencido</span>' : ""}</span>
        </div>`).join("");
    return {
        titulo: escapar(f.colaborador_nome),
        subtitulo: [`Cód. ${escapar(f.codigo)}`, seloSituacao(f), seloVencido(f)].filter(Boolean).join(" · "),
        corpo: [
            bloco("Colaborador", [
                linha("Código", escapar(f.colaborador)),
                linha("Função", escapar(f.funcao) || "—"),
                linha("Departamento", escapar(f.departamento) || "—"),
                linha("Contratação", dataBr(f.contratacao) || "—"),
                f.remuneracao !== null && f.remuneracao !== undefined ? linha("Remuneração", moeda(f.remuneracao)) : "",
                linha("Últimas férias (cadastro)", escapar(f.ult_ferias_texto) || "—"),
                !f.ativo ? linha("Situação", '<span class="badge badge-secondary">Inativo ou desligado</span>') : "",
            ].join("")),
            bloco("Período aquisitivo", [
                linha("Período", escapar(periodo(f.aquisicao_inicial, f.aquisicao_final))),
                linha("Data limite", `<span class="${f.dias_atraso > 0 ? "text-danger font-weight-bold" : ""}">${dataBr(f.data_limite) || "—"}</span>`),
                f.dias_atraso > 0 ? linha("Vencido há", `<span class="text-danger">${dias(f.dias_atraso)}</span>`) : "",
                linha("Usados em outros lançamentos", dias(f.dias_outros_lancamentos || 0)),
                linha("Restam no período", dias(f.dias_restantes || 0)),
            ].join("")),
            bloco("Gozo e abono", [
                linha("Gozo", f.ferias_inicial ? `${escapar(periodo(f.ferias_inicial, f.ferias_final))} (${dias(f.dias_ferias)})` : "Não marcado"),
                f.ferias_final ? linha("Retorno", dataBr(diaSeguinte(f.ferias_final))) : "",
                linha("Abono pecuniário", f.abono_inicial ? `${escapar(periodo(f.abono_inicial, f.abono_final))} (${dias(f.dias_abono)})` : "Sem abono"),
            ].join("")),
            periodos ? bloco(`Férias do colaborador (${(f.periodos || []).length})`, periodos) : "",
        ].join(""),
        rodape: rodape(f),
    };
}

export function criarPrevia() {
    return criarPainelDetalhe({
        chave: "ferias",
        carregar: async (id) => {
            const r = await api_requisicao("GET", `/ferias/${id}`);
            if (!r.ok) throw { status: r.status, mensagem: r.mensagem };
            return r.dados;
        },
        desenhar,
    });
}
