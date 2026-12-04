import { escapar, janela, consultar, falhou } from "../../../helpers/acoes_registro.js";
import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { avisoPermissao } from "../../../helpers/permissao.js";
import { buscarColaborador, nomeColaborador } from "../../../helpers/buscas/colaborador.js";
import { buscarGrupoUsuario, nomeGrupoUsuario } from "../../../helpers/buscas/grupo_usuario.js";
import { seloEfeito } from "./listagem.js";
import { mensagemHtml } from "./acoes.js";

/*
 * Configurador dos códigos de ocorrência (GET /ocorrencias_entrega/codigos com 486.01, .02 ou .05; gravação com
 * Configurar ocorrências 486.05): para cada código PROCEDA, o efeito (marca a entrega, marca a coleta, problema ou só
 * informa) e quem é avisado pelo sino quando a ocorrência é aplicada (vendedor do pedido, colaboradores e grupos de
 * usuários). Códigos não configurados usam o padrão da API (problemas avisam o vendedor).
 */

const EFEITOS = { ENTREGUE: "Marca a entrega", COLETA: "Marca a coleta", PROBLEMA: "Problema (só informa)", INFORMA: "Só informa" };
const AJUDA_EFEITO = {
    ENTREGUE: "Preenche a data de entrega da nota (só se ainda estiver vazia) e avisa as integrações de marketplace.",
    COLETA: "Preenche a data de coleta da nota (só se ainda estiver vazia) e avisa as integrações de marketplace.",
    PROBLEMA: "Só registra no histórico do rastreio, mas aparece como problema nos filtros e nos avisos.",
    INFORMA: "Só registra no histórico do rastreio da nota.",
};

function resumoAvisos(c) {
    const partes = [];
    if (c.avisar_vendedor === "S") partes.push("vendedor do pedido");
    if ((c.avisar_usuarios_detalhe || []).length) partes.push(c.avisar_usuarios_detalhe.map((u) => u.nome).join(", "));
    if ((c.avisar_grupos_detalhe || []).length) partes.push(`grupo${c.avisar_grupos_detalhe.length > 1 ? "s" : ""} ${c.avisar_grupos_detalhe.map((g) => g.nome).join(", ")}`);
    return partes.length ? escapar(partes.join(" · ")) : '<span class="text-muted">ninguém</span>';
}

function linhaCodigo(c) {
    return `<tr>
        <td class="grid-numero">${escapar(c.codigo)}</td>
        <td><div>${escapar(c.descricao)}</div>${c.padrao ? '<div class="grid-subtitulo">padrão do sistema</div>' : ""}</td>
        <td class="text-nowrap">${seloEfeito(c.efeito, EFEITOS[c.efeito])}</td>
        <td class="small">${resumoAvisos(c)}</td>
        <td class="text-right"><button type="button" class="btn btn-sm btn-light border" data-editar-codigo="${escapar(c.codigo)}" ${avisoPermissao("configurar") ? `data-sem-permissao="${escapar(avisoPermissao("configurar"))}"` : ""}><i class="fas fa-pen mr-1"></i>Alterar</button></td>
    </tr>`;
}

function chips(lista, tipo) {
    if (!lista.length) return '<span class="text-muted small">Nenhum.</span>';
    return lista.map((x) => `<span class="badge badge-light border mr-1 mb-1 p-2">${escapar(x.nome)}<button type="button" class="btn btn-link btn-sm p-0 ml-2 text-danger" data-remover-${tipo}="${escapar(x.codigo)}" aria-label="Tirar ${escapar(x.nome)}"><i class="fas fa-times"></i></button></span>`).join("");
}

export async function abrirCodigos() {
    const $m = janela("Códigos de ocorrência", "O que cada ocorrência faz na nota e quem é avisado pelo sino", "modal-xl");
    let codigos = [];
    try { codigos = (await consultar("/ocorrencias_entrega/codigos")).data || []; } catch (r) { return falhou($m, r); }

    const filtro = () => {
        const texto = String($("#oe_cod_busca").val() || "").trim().toLowerCase();
        const efeito = $("#oe_cod_efeito").val();
        return codigos.filter((c) => (!efeito || c.efeito === efeito) && (!texto || `${c.codigo} ${c.descricao}`.toLowerCase().includes(texto)));
    };
    const desenharLista = () => {
        const lista = filtro();
        $m.find("#oe_cod_lista").html(lista.length
            ? `<div class="table-responsive"><table class="table table-sm grid-padrao mb-0"><thead><tr><th>Código</th><th>Ocorrência</th><th>Efeito</th><th>Quem é avisado</th><th></th></tr></thead><tbody>${lista.map(linhaCodigo).join("")}</tbody></table></div>`
            : '<p class="text-muted mb-0">Nenhum código com esse filtro.</p>');
        $m.find("#oe_cod_qtd").text(`${lista.length} de ${codigos.length} códigos`);
    };
    $m.find(".modal-body").html(`
        <div class="form-row align-items-end mb-2">
            <div class="col-12 col-md-6"><label class="small mb-0" for="oe_cod_busca">Buscar</label>
                <input type="search" id="oe_cod_busca" class="form-control form-control-sm" placeholder="Código ou descrição" autocomplete="off"></div>
            <div class="col-8 col-md-4"><label class="small mb-0" for="oe_cod_efeito">Efeito</label>
                <select id="oe_cod_efeito" class="form-control form-control-sm"><option value="">Todos</option>${Object.entries(EFEITOS).map(([v, t]) => `<option value="${v}">${t}</option>`).join("")}</select></div>
            <div class="col-4 col-md-2 text-right grid-subtitulo" id="oe_cod_qtd"></div>
        </div>
        <form id="oe_cod_form" class="border rounded p-3 mb-3 d-none" novalidate></form>
        <div id="oe_cod_lista"></div>`);
    desenharLista();
    $m.on("input change", "#oe_cod_busca, #oe_cod_efeito", desenharLista);

    let editando = null;
    const desenharForm = () => {
        const c = editando;
        $m.find("#oe_cod_form").removeClass("d-none").html(`
            <div class="d-flex justify-content-between align-items-start mb-2" style="gap:.5rem">
                <div><div class="grid-titulo">${escapar(c.codigo)} - ${escapar(c.descricao)}</div><div class="grid-subtitulo">${c.padrao ? "Hoje usa o padrão do sistema." : "Configurado nesta empresa."}</div></div>
            </div>
            <div class="form-row">
                <div class="form-group col-12 col-md-5">
                    <label for="oe_cod_efeito_form" class="obrigatorio">Efeito</label>
                    <select id="oe_cod_efeito_form" class="form-control">${Object.entries(EFEITOS).map(([v, t]) => `<option value="${v}" ${v === c.efeito ? "selected" : ""}>${t}</option>`).join("")}</select>
                    <small class="ajuda" id="oe_cod_ajuda_efeito">${AJUDA_EFEITO[c.efeito] || ""}</small>
                </div>
                <div class="form-group col-12 col-md-7">
                    <label>Avisar pelo sino</label>
                    <div class="custom-control custom-checkbox mb-2">
                        <input type="checkbox" class="custom-control-input" id="oe_cod_vendedor" ${c.avisar_vendedor === "S" ? "checked" : ""}>
                        <label class="custom-control-label" for="oe_cod_vendedor">Vendedor do pedido da nota</label>
                    </div>
                    <div class="small mb-1">Colaboradores <button type="button" class="btn btn-link btn-sm p-0 ml-1" id="oe_cod_add_usuario"><i class="fas fa-plus mr-1"></i>Adicionar</button></div>
                    <div id="oe_cod_usuarios">${chips(c.usuarios, "usuario")}</div>
                    <div class="small mb-1 mt-2">Grupos de usuários (todos os colaboradores ativos do grupo) <button type="button" class="btn btn-link btn-sm p-0 ml-1" id="oe_cod_add_grupo"><i class="fas fa-plus mr-1"></i>Adicionar</button></div>
                    <div id="oe_cod_grupos">${chips(c.grupos, "grupo")}</div>
                </div>
            </div>
            <div class="d-flex justify-content-end" style="gap:.5rem">
                <button type="button" class="btn btn-light border" id="oe_cod_cancelar">Cancelar</button>
                <button type="submit" class="btn btn-primary"><i class="fas fa-check mr-1"></i>Gravar</button>
            </div>`);
        $m.find("#oe_cod_efeito_form").trigger("focus");
    };
    const redesenharChips = () => {
        $m.find("#oe_cod_usuarios").html(chips(editando.usuarios, "usuario"));
        $m.find("#oe_cod_grupos").html(chips(editando.grupos, "grupo"));
    };

    $m.on("click", "[data-editar-codigo]:not([data-sem-permissao])", function () {
        const c = codigos.find((x) => x.codigo === String($(this).data("editar-codigo")));
        if (!c) return;
        editando = { ...c, usuarios: [...(c.avisar_usuarios_detalhe || [])], grupos: [...(c.avisar_grupos_detalhe || [])] };
        desenharForm();
        $m.find(".modal-body").scrollTop(0);
    });
    $m.on("change", "#oe_cod_efeito_form", function () { $m.find("#oe_cod_ajuda_efeito").text(AJUDA_EFEITO[$(this).val()] || ""); });
    $m.on("click", "#oe_cod_cancelar", () => { editando = null; $m.find("#oe_cod_form").addClass("d-none").empty(); });
    $m.on("click", "#oe_cod_add_usuario", () => buscarColaborador({
        titulo: "Colaborador a avisar",
        aoSelecionar: (r) => { if (!editando.usuarios.some((u) => String(u.codigo) === String(r.codigo))) editando.usuarios.push({ codigo: r.codigo, nome: nomeColaborador(r) }); redesenharChips(); },
    }));
    $m.on("click", "#oe_cod_add_grupo", () => buscarGrupoUsuario({
        titulo: "Grupo de usuários a avisar",
        aoSelecionar: (r) => { if (!editando.grupos.some((g) => String(g.codigo) === String(r.codigo))) editando.grupos.push({ codigo: r.codigo, nome: nomeGrupoUsuario(r) }); redesenharChips(); },
    }));
    $m.on("click", "[data-remover-usuario]", function () { editando.usuarios = editando.usuarios.filter((u) => String(u.codigo) !== String($(this).data("remover-usuario"))); redesenharChips(); });
    $m.on("click", "[data-remover-grupo]", function () { editando.grupos = editando.grupos.filter((g) => String(g.codigo) !== String($(this).data("remover-grupo"))); redesenharChips(); });

    $m.on("submit", "#oe_cod_form", async (e) => {
        e.preventDefault();
        const corpo = {
            efeito: $m.find("#oe_cod_efeito_form").val(),
            avisar_vendedor: $m.find("#oe_cod_vendedor").is(":checked") ? "S" : "N",
            avisar_usuarios: editando.usuarios.map((u) => u.codigo),
            avisar_grupos: editando.grupos.map((g) => g.codigo),
        };
        const r = await api_requisicao("PUT", `/ocorrencias_entrega/codigos/${encodeURIComponent(editando.codigo)}`, corpo);
        if (!r.ok) {
            if (r.status === 422) return Swal.fire({ icon: "warning", title: "Não foi possível gravar", html: mensagemHtml(r.mensagem), confirmButtonColor: "#1e1d3f" });
            return avisarErroApi(r, "Não foi possível gravar");
        }
        const i = codigos.findIndex((x) => x.codigo === editando.codigo);
        if (i >= 0) codigos[i] = r.dados.data;
        editando = null;
        $m.find("#oe_cod_form").addClass("d-none").empty();
        desenharLista();
        toastr.success(r.dados.message || "Código gravado.");
    });
}
