import { api_get } from "../../../helpers/api/get.js";
import { escapar } from "../utils/listagem.js";

/*
 * Especialidades do produto (módulo Editora), como a aba Especialidades do SAX desktop no modo Editora: a lista vem do
 * cadastro Editora > Cadastro > Especialidades (o mesmo do cadastro de clientes). A seção só aparece com o módulo
 * Editora contratado (ou, sem ele, só para consulta quando o produto já tem especialidades gravadas).
 */

let especialidades = [];
let opcoes = [];
let leitura = false;
let aoAlterar = () => {};

const nome = (e) => `${e.descricao || `Especialidade ${e.codigo}`}${e.especificacao ? ` - ${e.especificacao}` : ""}`;

function desenhar() {
    $("#especialidades_vazio").toggleClass("d-none", especialidades.length > 0);
    $("#lista_especialidades").html(especialidades.map((e, i) => `
        <span class="badge badge-light border px-2 py-1">${escapar(nome(e))}
            ${leitura ? "" : `<a href="#" class="text-danger ml-1 es-remover" data-indice="${i}" title="Remover" aria-label="Remover ${escapar(nome(e))}"><i class="fas fa-times"></i></a>`}
        </span>`).join(""));
    if (leitura) return;
    const usadas = new Set(especialidades.map((e) => String(e.codigo)));
    $("#incluir_especialidade").html('<option value="">Incluir especialidade…</option>' + opcoes
        .filter((o) => !usadas.has(String(o.codigo)))
        .map((o) => `<option value="${escapar(o.codigo)}">${escapar(nome(o))}</option>`).join(""));
}

/** Mostra a seção com o módulo Editora ou quando já há especialidades gravadas (sem o módulo, só para consulta). */
export async function iniciarEspecialidades({ lista = [], editora = false, modo, alterou }) {
    especialidades = lista.map((e) => ({ ...e }));
    const visivel = editora || especialidades.length > 0;
    $("#bloco_especialidades").toggleClass("d-none", !visivel);
    if (!visivel) return;
    leitura = modo === "view" || !editora;
    aoAlterar = alterou || (() => {});
    if (leitura) {
        $("#incluir_especialidade").closest(".input-group").remove();
        desenhar();
        return;
    }

    // Todas as especialidades do cadastro (a consulta não depende de permissão: é a lista para escolher)
    const resposta = await api_get("/especialidade/", { limit: -1 }).catch(() => null);
    opcoes = resposta && Array.isArray(resposta.data) ? resposta.data : [];
    desenhar();

    $("#btn_add_especialidade").on("click", () => {
        const codigo = $("#incluir_especialidade").val();
        if (!codigo) {
            $("#incluir_especialidade").trigger("focus");
            return;
        }
        const escolhida = opcoes.find((o) => String(o.codigo) === String(codigo));
        if (escolhida && !especialidades.some((e) => String(e.codigo) === String(codigo))) {
            especialidades.push({ codigo: escolhida.codigo, descricao: escolhida.descricao, especificacao: escolhida.especificacao });
            desenhar();
            aoAlterar();
        }
        $("#incluir_especialidade").trigger("focus");
    });
    $("#lista_especialidades").on("click", ".es-remover", function (e) {
        e.preventDefault();
        especialidades.splice(Number($(this).data("indice")), 1);
        desenhar();
        aoAlterar();
    });
}

/** Códigos para gravar (undefined sem o módulo: a API mantém os gravados). */
export function coletarEspecialidades() {
    if (leitura || $("#bloco_especialidades").hasClass("d-none")) return undefined;
    return especialidades.map((e) => Number(e.codigo));
}
