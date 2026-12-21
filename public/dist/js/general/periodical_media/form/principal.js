import { iniciarFormularioEditora, escapar } from "../../editora/formulario.js";

/* Editora > Cadastro > Mídias: criar, editar e visualizar (GET/POST/PUT /editora/midia). */

export function iniciarFormulario(modo) {
    iniciarFormularioEditora(modo, {
        rota: "periodical_media", endpoint: "/editora/midia", tabela: "editora_midias", nome: "mídia", feminino: true,
        obrigatorios: [["#nome", "Mídia"]],
        preencher: (d) => $("#nome").val(d.nome || ""),
        coletar: () => ({ nome: $("#nome").val().trim() }),
        // Periódicos que usam a mídia nos planos de assinatura (somente consulta)
        aoCarregar: (d) => {
            const lista = d.periodicos || [];
            const resumo = [];
            if (d.qtd_planos) resumo.push(`${d.qtd_planos} plano${d.qtd_planos > 1 ? "s" : ""} de assinatura`);
            if (d.qtd_edicoes) resumo.push(`${d.qtd_edicoes} ${d.qtd_edicoes > 1 ? "edições" : "edição"}`);
            $("#resumo_lista").text(resumo.length ? `(${resumo.join(", ")})` : "");
            if (!lista.length) {
                return $("#lista_status").text(d.qtd_edicoes ? "Usada só em edições (cadastradas no SAX desktop)." : "Nenhum periódico ou edição usa esta mídia.");
            }
            $("#lista_status").addClass("d-none");
            $("#lista_vinculos").html(`
                <table class="table grid-padrao mb-0">
                    <thead><tr><th>Cód.</th><th>Periódico</th><th>Planos</th><th>Situação</th></tr></thead>
                    <tbody>${lista.map((p) => `
                        <tr class="linha-link" data-href="${window.base_url || ""}/general/periodicals/view/${p.codigo}" style="cursor:pointer">
                            <td class="grid-numero">${p.codigo}</td>
                            <td><div class="grid-titulo">${escapar(p.nome)}</div></td>
                            <td class="grid-numero">${p.planos}</td>
                            <td>${p.ativo ? '<span class="badge badge-success">Ativo</span>' : '<span class="badge badge-secondary">Inativo</span>'}</td>
                        </tr>`).join("")}</tbody>
                </table>${d.qtd_periodicos > lista.length ? `<p class="ajuda mt-2 mb-0">Mostrando ${lista.length} de ${d.qtd_periodicos}.</p>` : ""}
                ${d.qtd_edicoes ? `<p class="ajuda mt-2 mb-0">Também usada em ${d.qtd_edicoes} ${d.qtd_edicoes > 1 ? "edições" : "edição"} (cadastradas no SAX desktop).</p>` : ""}`);
            $("#lista_vinculos").on("click", ".linha-link", function () { location.href = $(this).data("href"); });
        },
    });
}
