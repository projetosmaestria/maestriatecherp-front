import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { escapar, moeda } from "../../../helpers/acoes_registro.js";
import { ligarBuscas } from "./buscas.js";

/*
 * Aba Simular: nível exigido e cadeia de aprovação de um título hipotético (GET /alcadas/simular), com os
 * aprovadores vigentes hoje (inclusive substitutos).
 */

const SITUACOES = {
    aguarda: ["Aguarda decisão", "primary"],
    dispensado: ["Sem aprovador: passo dispensado", "secondary"],
    sem_aprovador: ["Sem aprovador: o título fica parado", "danger"],
};

function desenhar(d, valor) {
    if (!d.nivel_exigido) {
        return `<div class="alert alert-warning mb-0">${escapar(d.mensagem || "Nenhum nível de alçada ativo cadastrado.")}</div>`;
    }
    const nomes = new Map();
    (d.cadeia || []).forEach((p) => (p.aprovadores || []).forEach((a) => nomes.set(String(a.usuario), a.nome)));
    const subiu = d.nivel_exigido !== d.nivel_pelo_valor;
    const regras = (d.regras || []).map((r) => `<li>${escapar(r.descricao)} <small class="text-muted">(regra ${escapar(r.id)})</small></li>`).join("");
    const passos = (d.cadeia || []).map((p, i) => {
        const [texto, cor] = SITUACOES[p.situacao] || [p.situacao, "secondary"];
        const aprovadores = (p.aprovadores || []).map((a) => `<li>
            <strong>${escapar(a.nome)}</strong>
            ${a.plena ? '<span class="badge badge-primary ml-1">Plena</span>' : '<span class="badge badge-light border ml-1">Compartilhada</span>'}
            ${a.substituto_de ? `<span class="badge badge-info ml-1">Substituto de ${escapar(nomes.get(String(a.substituto_de)) || `usuário ${a.substituto_de}`)}</span>` : ""}
        </li>`).join("");
        return `<li class="list-group-item">
            <div class="d-flex flex-wrap justify-content-between" style="gap:.5rem">
                <div><span class="text-muted mr-1">${i + 1}º passo</span><strong>${escapar(p.nivel)} · ${escapar(p.nome)}</strong></div>
                <span class="badge badge-${cor} align-self-start">${escapar(texto)}</span>
            </div>
            ${aprovadores ? `<ul class="mb-0 mt-1 pl-3">${aprovadores}</ul>` : ""}
        </li>`;
    }).join("");
    return `
        <div class="d-flex flex-wrap align-items-baseline mb-3" style="gap:.25rem 1.5rem">
            <div><span class="text-muted">Título de</span> <strong class="grid-numero">${escapar(moeda(valor))}</strong></div>
            <div><span class="text-muted">Nível exigido</span> <strong style="font-size:1.15rem">${escapar(d.nivel_exigido)}</strong></div>
            <div><span class="text-muted">Pelo valor</span> <strong>${escapar(d.nivel_pelo_valor || "—")}</strong>${subiu ? ' <span class="badge badge-warning">subiu pelas regras</span>' : ""}</div>
        </div>
        ${regras ? `<p class="mb-1"><strong>Regras que se aplicam</strong></p><ul class="mb-3">${regras}</ul>` : '<p class="ajuda mb-3">Nenhuma regra se aplica: vale só a faixa de valor.</p>'}
        <p class="mb-1"><strong>Cadeia de aprovação</strong> <small class="text-muted">— aprovador com alçada plena decide sozinho até o nível dele</small></p>
        <ol class="list-group mb-0">${passos}</ol>`;
}

export function iniciarSimulacao() {
    const $form = $("#form_simular");
    const $resultado = $("#resultado_simulacao");

    async function simular() {
        const valor = $("#sim_valor").val();
        if (valor === "" || !(Number(valor) >= 0)) {
            Swal.fire({ icon: "warning", title: "Informe o valor", text: "Digite o valor do título para simular." }).then(() => $("#sim_valor").trigger("focus"));
            return;
        }
        const params = new URLSearchParams({
            valor,
            filial: $("#sim_filial").val() || 0,
            plano_id: $("#sim_plano_id").val() || 0,
            centro_custo_id: $("#sim_centro_custo_id").val() || 0,
            projeto_id: $("#sim_projeto_id").val() || 0,
        });
        const r = await api_requisicao("GET", `/alcadas/simular?${params}`);
        if (!r.ok) { avisarErroApi(r, "Não foi possível simular"); return; }
        $resultado.html(desenhar(r.dados, Number(valor)));
    }

    ligarBuscas($form, () => { if ($("#sim_valor").val() !== "") simular(); });
    $("#btnSimular").on("click", simular);
    $("#sim_valor").on("keydown", (e) => { if (e.key === "Enter") simular(); });
    $("#btnLimparSimulacao").on("click", () => {
        $form.find("input[type=hidden]").val(0);
        $form.find("input[type=text], input[type=number]").val("");
        $resultado.html('<p class="text-muted mb-0">Informe o valor e clique em Simular.</p>');
        $("#sim_valor").trigger("focus");
    });
}
