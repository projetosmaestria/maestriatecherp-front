import { iniciarFormularioEditora, escapar } from "../../editora/formulario.js";

/* Editora > Cadastro > Tipos de periódico: criar, editar e visualizar (GET/POST/PUT /editora/tipo_periodico). */

export function iniciarFormulario(modo) {
    iniciarFormularioEditora(modo, {
        rota: "periodical_types", endpoint: "/editora/tipo_periodico", tabela: "editora_tipoperiodico", nome: "tipo de periódico",
        obrigatorios: [["#nome", "Tipo de periódico"]],
        preencher: (d) => {
            $("#nome").val(d.nome || "");
            $("#data_inicio").val(d.data_inicio || "");
            $("#observacoes").val(d.observacoes || "");
        },
        coletar: () => ({ nome: $("#nome").val().trim(), data_inicio: $("#data_inicio").val(), observacoes: $("#observacoes").val() }),
        // Periódicos com o tipo (somente consulta)
        aoCarregar: (d) => {
            const lista = d.periodicos || [];
            $("#resumo_lista").text(d.qtd_periodicos ? `(${d.qtd_periodicos})` : "");
            if (!lista.length) return $("#lista_status").text("Nenhum periódico usa este tipo.");
            $("#lista_status").addClass("d-none");
            $("#lista_vinculos").html(`
                <table class="table grid-padrao mb-0">
                    <thead><tr><th>Cód.</th><th>Periódico</th><th>Situação</th></tr></thead>
                    <tbody>${lista.map((p) => `
                        <tr class="linha-link" data-href="${window.base_url || ""}/general/periodicals/view/${p.codigo}" style="cursor:pointer">
                            <td class="grid-numero">${p.codigo}</td>
                            <td><div class="grid-titulo">${escapar(p.nome)}</div></td>
                            <td>${p.ativo ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>'}</td>
                        </tr>`).join("")}</tbody>
                </table>${d.qtd_periodicos > lista.length ? `<p class="ajuda mt-2 mb-0">Mostrando ${lista.length} de ${d.qtd_periodicos}.</p>` : ""}`);
            $("#lista_vinculos").on("click", ".linha-link", function () { location.href = $(this).data("href"); });
        },
    });
}
