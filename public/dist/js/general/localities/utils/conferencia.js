import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { janela, escapar } from "../../../helpers/acoes_registro.js";

/*
 * "Conferir com o IBGE": compara o cadastro com a lista oficial e mostra, para marcar, os municípios que faltam, os
 * nomes diferentes do oficial e as capitais. Só aplica o que foi marcado.
 */

const marcar = (grupo, valor, marcado = true) => `<input type="checkbox" class="cf-item" data-grupo="${grupo}" value="${escapar(valor)}"${marcado ? " checked" : ""}>`;
const cabecalho = (grupo, titulo, qtd, ajuda) => `
    <div class="d-flex flex-wrap align-items-center justify-content-between mt-3" style="gap:.5rem">
        <h6 class="mb-0">${titulo} <span class="badge badge-light border">${qtd}</span></h6>
        ${qtd ? `<span class="cf-marcar small"><a href="#" data-todos="${grupo}">marcar todos</a> · <a href="#" data-nenhum="${grupo}">nenhum</a></span>` : ""}
    </div>
    <p class="small text-muted mb-1">${ajuda}</p>`;
const tabela = (cab, linhas) => `<div class="table-responsive" style="max-height:16rem"><table class="table table-sm grid-padrao mb-0"><thead><tr><th></th>${cab.map((c) => `<th>${c}</th>`).join("")}</tr></thead><tbody>${linhas.join("")}</tbody></table></div>`;

function desenhar(p) {
    const vazio = '<p class="small mb-0">Nada a fazer.</p>';
    return `<div class="conferencia-ibge">
        <p class="mb-0">Comparação com a lista oficial de municípios do IBGE. Marque o que deve ser aplicado; o resto fica como está.</p>
        ${cabecalho("incluir", "Municípios que faltam", p.faltam.length, "Municípios criados ou que não estavam na base: sem eles, clientes e fornecedores dessas cidades ficam sem localidade.")}
        ${p.faltam.length ? tabela(["Estado", "Município", "Código IBGE"], p.faltam.map((f) => `<tr><td>${marcar("incluir", f.ibge)}</td><td>${escapar(f.uf)}</td><td>${escapar(f.nome)}${f.capital ? ' <span class="badge badge-primary">Capital</span>' : ""}</td><td>${escapar(f.ibge)}</td></tr>`)) : vazio}
        ${cabecalho("nomes", "Nomes diferentes do oficial", p.nomes.length, "Municípios que mudaram de nome ou foram grafados de outro jeito. Vêm desmarcados: confira antes.")}
        ${p.nomes.length ? tabela(["Estado", "Como está", "Nome oficial", ""], p.nomes.map((n) => `<tr><td>${marcar("nomes", n.id, false)}</td><td>${escapar(n.uf)}</td><td>${escapar(n.atual)}</td><td>${escapar(n.oficial)}</td><td class="small text-muted">${n.so_grafia ? "acento/pontuação" : "nome"}</td></tr>`)) : vazio}
        ${cabecalho("capitais", "Capitais", p.capitais.length, "Capitais marcadas como interior (e o contrário). Entra nos prazos por estado dos fornecedores.")}
        ${p.capitais.length ? tabela(["Estado", "Município", "Passa a"], p.capitais.map((c) => `<tr><td>${marcar("capitais", c.id)}</td><td>${escapar(c.uf)}</td><td>${escapar(c.nome)}</td><td>${c.para === "CAPITAL" ? "Capital" : "Interior"}</td></tr>`)) : vazio}
        ${p.fora_ibge.length ? `<h6 class="text-warning">Códigos que o IBGE não conhece <span class="badge badge-light border">${p.fora_ibge.length}</span></h6>
            <p class="small text-muted mb-1">Confira e, se não forem usados, exclua.</p>
            <ul class="small mb-0">${p.fora_ibge.map((x) => `<li>${escapar(x.nome)}${x.uf ? `/${escapar(x.uf)}` : ""} (código ${escapar(x.ibge)}, nº ${x.id})</li>`).join("")}</ul>` : ""}
    </div>`;
}

/** Abre a conferência; aoConcluir() roda depois de aplicar. */
export async function abrirConferencia(aoConcluir) {
    const $m = janela("Conferir com o IBGE", "Municípios que faltam, nomes e capitais");
    const r = await api_requisicao("GET", "/localidade/conferencia");
    if (!r.ok) { $m.modal("hide"); return avisarErroApi(r, "Não foi possível conferir com o IBGE"); }
    $m.find(".modal-body").html(desenhar(r.dados));
    $m.find(".modal-footer").prepend('<button type="button" class="btn btn-primary" id="btn_aplicar_conferencia"><i class="fas fa-check mr-1"></i> Aplicar o que está marcado</button>');
    $m.on("click", "[data-todos]", function (e) { e.preventDefault(); $m.find(`.cf-item[data-grupo=${$(this).data("todos")}]`).prop("checked", true); });
    $m.on("click", "[data-nenhum]", function (e) { e.preventDefault(); $m.find(`.cf-item[data-grupo=${$(this).data("nenhum")}]`).prop("checked", false); });
    $m.on("click", "#btn_aplicar_conferencia", async function () {
        const escolha = { incluir: [], nomes: [], capitais: [] };
        $m.find(".cf-item:checked").each(function () { escolha[$(this).data("grupo")].push($(this).val()); });
        if (!escolha.incluir.length && !escolha.nomes.length && !escolha.capitais.length) { toastr["info"]("Nada marcado."); return; }
        $(this).prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Aplicando...');
        const a = await api_requisicao("POST", "/localidade/conferencia", escolha);
        $m.modal("hide");
        if (!a.ok) return avisarErroApi(a, "Não foi possível aplicar a conferência");
        if (a.dados.nao_incluidos.length) {
            await Swal.fire({ icon: "warning", title: a.dados.message, html: `<ul class="text-left small">${a.dados.nao_incluidos.map((x) => `<li>${escapar(x.nome)}/${escapar(x.uf)}: ${escapar(x.motivo)}</li>`).join("")}</ul>`, confirmButtonColor: "#06afa8" });
        } else toastr["success"](a.dados.message, "Sucesso");
        aoConcluir();
    });
}
