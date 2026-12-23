import { escapar, janela, falhou, consultar } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";

/*
 * Ações entre tabelas de preços (menu de contexto da consulta do SAX desktop, TabPrecos.pas): copiar para outras tabelas,
 * atualizar pela tabela base e atualizar as dependentes. Exigem 024.03 (Alterar). Com muitos produtos a API responde na
 * hora e termina em segundo plano; o sino avisa. `aoTerminar(codigo)` recarrega a tela.
 */

const rota = (t, acao) => `/tabela_preco_cadastro/${encodeURIComponent(t.codigo)}/${acao}`;

/** Chama a ação com a espera na tela e mostra o resultado; true quando deu certo. */
async function enviar(t, acao, corpo, { espera, erro, aoTerminar }) {
    Swal.fire({ title: espera, allowOutsideClick: false, didOpen: () => Swal.showLoading() });
    const r = await api_requisicao("POST", rota(t, acao), corpo);
    Swal.close();
    if (!r.ok) {
        avisarErroApi(r, erro);
        return false;
    }
    Swal.fire({ icon: r.dados.segundo_plano ? "info" : "success", title: r.dados.segundo_plano ? "Em andamento" : "Pronto", text: r.dados.message, confirmButtonText: "Fechar" });
    aoTerminar(t.codigo);
    return true;
}

const confirmar = async (title, html, confirmButtonText) => (await Swal.fire({ icon: "question", title, html, showCancelButton: true, confirmButtonText, cancelButtonText: "Cancelar" })).isConfirmed;

export async function atualizarPelaBase(t, aoTerminar) {
    const base = t.tabela_base ? `<b>${escapar(t.tabela_base)}</b>` : "tabela base";
    if (!await confirmar("Atualizar pela tabela base?", `Os preços de <b>${escapar(t.descricao)}</b> serão refeitos a partir de ${base}, com o reajuste informado no cadastro. Preços digitados à mão nesta tabela podem mudar.`, "Atualizar")) return;
    await enviar(t, "atualizar_base", {}, { espera: "Atualizando os preços…", erro: "Não foi possível atualizar a tabela", aoTerminar });
}

export async function atualizarDependentes(t, aoTerminar) {
    const quais = Number(t.dependentes) === 1 ? "A tabela que usa" : "As tabelas que usam";
    if (!await confirmar("Atualizar as tabelas dependentes?", `${quais} <b>${escapar(t.descricao)}</b> como base ${Number(t.dependentes) === 1 ? "terá" : "terão"} os preços refeitos, cada uma com o próprio reajuste. Preços digitados à mão nelas podem mudar.`, "Atualizar")) return;
    await enviar(t, "atualizar_dependentes", {}, { espera: "Atualizando as dependentes…", erro: "Não foi possível atualizar as dependentes", aoTerminar });
}

/** Linha de uma tabela que pode receber a cópia. */
function linhaDestino(d) {
    const marcas = [[d.padrao, "Padrão"], [d.consulta1, "Consulta 1"], [d.consulta2, "Consulta 2"]].filter(([v]) => v === "S").map(([, x]) => ` <span class="badge badge-info">${x}</span>`).join("");
    const inativa = d.ativo === "S" ? "" : ' <span class="badge badge-secondary">Inativa</span>';
    return `<div class="custom-control custom-checkbox py-1 destino-copia" data-texto="${escapar(`${d.codigo} ${d.descricao}`.toLowerCase())}">
        <input type="checkbox" class="custom-control-input" id="destino_${escapar(d.codigo)}" value="${escapar(d.codigo)}">
        <label class="custom-control-label" for="destino_${escapar(d.codigo)}">${escapar(d.descricao)}${marcas}${inativa} <span class="grid-subtitulo">Cód. ${escapar(d.codigo)}</span></label>
    </div>`;
}

const corpoCopia = (t, destinos) => `
    <div class="alert alert-warning">Os preços atuais das tabelas escolhidas serão trocados pelos de <b>${escapar(t.descricao)}</b>, junto com as regras de ajuste, a tabela base e os níveis. A descrição, a situação e as marcas de padrão e de consulta de cada uma continuam como estão.</div>
    <input type="search" class="form-control mb-2" id="busca_destino" placeholder="Buscar pela descrição ou código" aria-label="Buscar tabela" autocomplete="off">
    <div style="max-height:320px;overflow:auto">${destinos.map(linhaDestino).join("")}</div>
    <div class="custom-control custom-checkbox mt-3 pt-3 border-top">
        <input type="checkbox" class="custom-control-input" id="copiar_descontos">
        <label class="custom-control-label" for="copiar_descontos">Copiar também os descontos máximos dos produtos</label>
    </div>`;

export async function copiarPara(t, aoTerminar) {
    const $m = janela("Copiar para outras tabelas", escapar(t.descricao), "modal-lg");
    let destinos;
    try {
        destinos = (await consultar(`/tabela_preco_cadastro?limit=0&excluir=${encodeURIComponent(t.codigo)}`)).data;
    } catch (r) {
        return falhou($m, r);
    }
    if (!destinos.length) return $m.find(".modal-body").html('<p class="text-muted mb-0">Não há outra tabela de preços para receber a cópia.</p>');
    $m.find(".modal-body").html(corpoCopia(t, destinos));
    $m.find(".modal-footer").append('<button type="button" class="btn btn-primary" id="confirmar_copia" disabled>Copiar</button>');
    const $botao = $m.find("#confirmar_copia");
    const marcadas = () => $m.find(".destino-copia input:checked").map((i, x) => x.value).get();
    $m.on("change", ".destino-copia input", () => {
        const n = marcadas().length;
        $botao.prop("disabled", !n).text(n ? `Copiar para ${n} ${n === 1 ? "tabela" : "tabelas"}` : "Copiar");
    });
    $m.on("input", "#busca_destino", function () {
        const texto = this.value.trim().toLowerCase();
        $m.find(".destino-copia").each((i, x) => $(x).toggleClass("d-none", !x.dataset.texto.includes(texto)));
    });
    $botao.on("click", async () => {
        const corpo = { tabelas: marcadas(), descontos: $m.find("#copiar_descontos").is(":checked") ? "S" : "N" };
        $botao.prop("disabled", true);
        const ok = await enviar(t, "copiar", corpo, { espera: "Copiando os preços…", erro: "Não foi possível copiar a tabela", aoTerminar });
        if (ok) $m.modal("hide");
        else $botao.prop("disabled", false);
    });
    return undefined;
}
