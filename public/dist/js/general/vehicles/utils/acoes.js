import { escapar, dataBr, itensMenu as montarItens, listaPaginada, cartao } from "../../../helpers/acoes_registro.js";

/*
 * Menu "Mais ações" do veículo (linha da listagem e prévia), com a ação do menu de contexto da consulta de veículos
 * do SAX desktop: as ordens de serviço do veículo (API /veiculos/:id/ordens_servico), numa janela de consulta.
 */

const veiculos = new Map();
export function lembrar(v) {
    if (!v || v.codigo === undefined) return;
    veiculos.set(String(v.codigo), { ...(veiculos.get(String(v.codigo)) || {}), ...v });
}

const GRUPOS = [["Consultar", [["ordens", "fa-tools", "Ordens de serviço do veículo"]]]];

export function itensMenu(v) {
    lembrar(v);
    return montarItens(GRUPOS, { atributo: "acao-veiculo", codigo: v.codigo });
}

const SITUACOES = { ABERTO: ["Aberta", "warning"], "EM EXECUCAO": ["Em execução", "info"], FINALIZADO: ["Finalizada", "success"] };
const numero = (v) => (Number(v) || 0).toLocaleString("pt-BR");

function ordens(v) {
    listaPaginada({
        titulo: "Ordens de serviço do veículo", subtitulo: `${escapar(v.placa || "")} · ${escapar([v.marca, v.modelo].filter(Boolean).join(" "))}`,
        url: `/veiculos/${encodeURIComponent(v.codigo)}/ordens_servico`, vazio: "Nenhuma ordem de serviço registrada para este veículo.",
        resumo: (d) => `${d.total.toLocaleString("pt-BR")} ${d.total === 1 ? "ordem" : "ordens"} de serviço`,
        desenhar: (o) => {
            const [rotulo, cor] = SITUACOES[o.status] || [o.status || "—", "secondary"];
            const contador = o.horimetro ? `${numero(o.horimetro)} h` : o.km ? `${numero(o.km)} km` : "";
            return cartao(
                `<strong>Ordem ${escapar(o.id)} · ${dataBr(o.data)}</strong><span><span class="badge badge-${cor}">${rotulo}</span>${contador ? ` <span class="grid-subtitulo ml-1">${contador}</span>` : ""}</span>`,
                `${o.itens ? `<div>${escapar(o.itens)}</div>` : ""}${o.observacoes ? `<div class="grid-subtitulo" style="white-space:pre-line">${escapar(o.observacoes)}</div>` : ""}${o.data_execucao ? `<div class="grid-subtitulo">Executada em ${dataBr(o.data_execucao)}</div>` : ""}`,
            );
        },
    });
}

export function ligarAcoesVeiculo() {
    $(document).on("click", "[data-acao-veiculo]", function (e) {
        e.preventDefault();
        const v = veiculos.get(String($(this).data("codigo"))) || { codigo: $(this).data("codigo") };
        if ($(this).data("acao-veiculo") === "ordens") ordens(v);
    });
}
