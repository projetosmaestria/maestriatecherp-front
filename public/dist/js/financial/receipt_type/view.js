import { iniciarFormulario } from "./form/principal.js";
import { menuTipoRecebimento, ligarAcoesTipoRecebimento } from "./utils/impressao_cobranca.js";

iniciarFormulario("view");

// Mais ações: montado ao abrir, com o nome já carregado; depois de gravar recarrega, para o histórico mostrar a alteração
$("#menu_mais_acoes").parent().on("show.bs.dropdown", () => $("#menu_mais_acoes").html(menuTipoRecebimento({ codigo: $("#id").val(), nome: $("#nome").val() })));
ligarAcoesTipoRecebimento({ aoSalvar: () => location.reload() });
