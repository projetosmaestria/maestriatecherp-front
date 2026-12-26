import { api_requisicao } from "../../../helpers/api/requisicao.js";
import { escapar } from "../../../helpers/acoes_registro.js";

/*
 * Modelos prontos na montagem de um relatório novo (GET /relatorios_personalizados/modelos). Sem permissão, o modelo
 * continua na lista com cadeado e o clique mostra o que falta liberar.
 */

const ICONES = { colunas: "fa-chart-bar", barras: "fa-align-left", linha: "fa-chart-line", pizza: "fa-chart-pie" };

export async function carregarModelos(api, aoEscolher) {
    const r = await api_requisicao("GET", `${api}/modelos`, null, { silencioso: true });
    const modelos = r.ok ? r.dados.data : [];
    const grupos = [...new Set(modelos.map((m) => m.modulo))];
    $("#lista_modelos").html(grupos.map((g) => `<h3 class="cr-modelos-modulo">${escapar(g)}</h3><div class="cr-modelos">${modelos.filter((m) => m.modulo === g).map((m) => `
        <button type="button" class="cr-modelo" data-modelo="${escapar(m.chave)}">
            <i class="fas ${m.bloqueado ? "fa-lock" : ICONES[(m.definicao.grafico || {}).tipo] || "fa-table"}" aria-hidden="true"></i>
            <span><b>${escapar(m.nome)}</b><small>${escapar(m.descricao)}</small></span>
        </button>`).join("")}</div>`).join(""));
    $("#lista_modelos").on("click", "[data-modelo]", function () {
        const m = modelos.find((x) => x.chave === $(this).data("modelo"));
        if (m.bloqueado) {
            Swal.fire({ icon: "error", title: "Acesso Negado", html: m.bloqueado, confirmButtonColor: "#06afa8", confirmButtonText: "Entendi" });
            return;
        }
        aoEscolher(JSON.parse(JSON.stringify(m)));
    });
    return modelos.length;
}
