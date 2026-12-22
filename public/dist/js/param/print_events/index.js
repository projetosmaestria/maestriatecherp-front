import { iniciarEventos, dataHora, preencherSelect } from "../events/listagem.js";
import { escapar } from "../../helpers/acoes_registro.js";

/*
 * Parâmetros > Eventos de impressão de usuário (desktop: _Shared/uImpressaoUsuarioLOG.pas): só consulta.
 */

$(() => iniciarEventos({
    tela: "eventos_impressao",
    pagina: "print_events",
    filtros: ["usuario", "modulo"],
    preencher: (opcoes) => {
        preencherSelect("#filtro_usuario", opcoes.usuarios);
        preencherSelect("#filtro_modulo", opcoes.modulos);
    },
    desenhos: { data_hora: (r) => escapar(dataHora(r.data)) },
    prioridades: { relatorio: 1, data: 2, usuario: 3 },
}));
