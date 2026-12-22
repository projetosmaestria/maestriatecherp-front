import { CADASTROS, escapar } from "./definicoes.js";
import { api_requisicao, avisarErroApi } from "../../helpers/api/requisicao.js";
import { iniciarHistorico } from "../../helpers/historico.js";

/*
 * Formulário de Pedagogia > Cursos, Disciplinas, Salas e Turmas (app/Views/pedagogia/cadastros/form.php) nos modos create, edit e
 * view, para cursos, pacotes, sub-pacotes, disciplinas, salas e turmas. Os campos de cada cadastro estão em
 * app/Views/pedagogia/cadastros/campos/<cadastro>.php e a configuração em ./definicoes.js (as listas do curso em
 * ./curso.js e as aulas da disciplina em ./disciplina.js).
 */

const $tela = $("#tela_cadastro");
const chave = $tela.data("cadastro");
const modo = $tela.data("modo");
const def = CADASTROS[chave];
const rota = `${window.base_url || ""}/pedagogia/cadastros/${chave}`;
const inativas = {}; // campo -> { valor: texto } das opções inativas: só aparecem para o registro que já as usa
let opcoesApi = {};
let alterado = false;
const marcarAlterado = () => (alterado = true);

function coletar() {
    const dados = {};
    Object.entries(def.campos).forEach(([campo, tipo]) => {
        const $c = $("#" + campo);
        if (tipo === "sn") dados[campo] = $c.is(":checked") ? "S" : "N";
        else dados[campo] = String($c.val() ?? "").trim();
    });
    dados.ativo = $("#ativo").is(":checked") ? "S" : "N";
    if (def.extras) Object.assign(dados, def.extras.coletar());
    return dados;
}

function preencher(r) {
    Object.entries(def.campos).forEach(([campo, tipo]) => {
        const $c = $("#" + campo);
        const valor = r[campo];
        if (tipo === "sn") $c.prop("checked", valor === "S");
        else $c.val(valor === null || valor === undefined || (Number(valor) === 0 && $c.is("select")) ? "" : String(valor));
        // Opção inativa gravada no registro: aparece só para ele, marcada como inativa
        const inativa = (inativas[campo] || {})[String(valor ?? "")];
        if ($c.is("select") && $c.val() === null && inativa) $c.append(new Option(`${inativa} (inativo)`, valor)).val(String(valor));
        if ($c.is("select") && $c.val() === null) $c.val($c.find("option:first").val());
    });
    $("#ativo").prop("checked", r.ativo !== "N");
    if (def.extras) def.extras.preencher(r);
    if (def.aoCarregar) def.aoCarregar(r);
}

function validar() {
    $(".is-invalid").removeClass("is-invalid");
    const d = coletar();
    const pendentes = (def.obrigatorios || []).filter(([, , valido]) => !valido(d)).map(([campo, texto]) => ({ campo, texto }))
        .concat(def.extras && def.extras.validar ? def.extras.validar(d) : []);
    if (!pendentes.length) return true;
    pendentes.forEach((p) => $(p.campo).addClass("is-invalid"));
    Swal.fire({
        icon: "warning",
        title: "Revise os campos",
        html: `<ul class="text-left mb-0">${pendentes.map((p) => `<li>${escapar(p.texto)}</li>`).join("")}</ul>`,
    }).then(() => $(pendentes[0].campo).trigger("focus"));
    return false;
}

async function salvar() {
    if (!validar()) return;
    const $botao = $("#btn_salvar").prop("disabled", true).html('<span class="spinner-border spinner-border-sm mr-1"></span> Salvando...');
    const gravar = (extra = {}) => (modo === "edit"
        ? api_requisicao("PUT", `${def.api}/${$("#id").val()}`, { ...coletar(), ...extra })
        : api_requisicao("POST", `${def.api}/`, { ...coletar(), ...extra }));
    let resultado = await gravar();
    // A API pede confirmação (Transferências: turma de destino lotada): pergunta e grava de novo com confirmar
    if (!resultado.ok && resultado.status === 409 && resultado.dados && resultado.dados.precisa_confirmar) {
        const r = await Swal.fire({
            icon: "question", title: "Confirme", text: resultado.mensagem,
            showCancelButton: true, confirmButtonText: "Sim, continuar", cancelButtonText: "Voltar", focusCancel: true,
        });
        resultado = r.isConfirmed ? await gravar({ confirmar: true }) : { ok: false, cancelado: true };
    }
    $botao.prop("disabled", false).html('<i class="fas fa-save mr-1"></i> Salvar');
    if (resultado.cancelado) return;
    // Erro: os dados continuam na tela (422 lista todos os problemas)
    if (!resultado.ok) {
        avisarErroApi(resultado, "Não foi possível salvar");
        return;
    }
    alterado = false;
    const id = resultado.dados.codigo;
    toastr["success"](modo === "edit" ? "Alterações salvas." : (def.mensagemDaApi && resultado.mensagem) || `Cadastro nº ${id} incluído.`, "Sucesso");
    // Turmas: mostra a pré-pauta gerada e os avisos antes de sair
    if (def.extras && def.extras.aposSalvar) {
        await def.extras.aposSalvar(resultado.dados);
        location.href = `${rota}/view/${id}`;
        return;
    }
    setTimeout(() => (location.href = `${rota}/view/${id}`), 600);
}

async function carregarOpcoes() {
    if (!def.opcoes && !def.extras) return;
    const resultado = await api_requisicao("GET", `${def.api}/opcoes`);
    opcoesApi = resultado.ok && resultado.dados ? resultado.dados : {};
    Object.entries(def.opcoes || {}).forEach(([campo, lista]) => {
        (opcoesApi[lista] || []).forEach((o) => {
            if (o.ativo === "N" && (def.inativos || {})[campo]) (inativas[campo] = inativas[campo] || {})[String(o.valor)] = o.texto;
            else $("#" + campo).append(new Option(o.texto, o.valor));
        });
    });
}

async function carregar(codigo = $("#id").val()) {
    const resultado = await api_requisicao("GET", `${def.api}/${codigo}`);
    if (!resultado.ok || !resultado.dados) {
        await avisarErroApi(resultado.status ? resultado : { status: 404, mensagem: "Registro não encontrado." }, "Cadastro não disponível");
        location.href = rota;
        return false;
    }
    preencher(resultado.dados);
    return true;
}

$(async function () {
    await carregarOpcoes();
    if (def.extras && def.extras.iniciar) await def.extras.iniciar({ modo, marcarAlterado, opcoes: opcoesApi });
    if (modo === "create" && $tela.data("duplicar")) {
        // Duplicar (menu Mais ações da listagem): começa com os dados do outro registro, como um cadastro novo
        if (!(await carregar($tela.data("duplicar")))) return;
        $("#descricao").val(`${$("#descricao").val()} (cópia)`.slice(0, 100));
        $("#sigla").val("");
        $("#ativo").prop("checked", true);
        if (def.extras && def.extras.aoDuplicar) def.extras.aoDuplicar();
        alterado = true;
    } else if (modo === "create") {
        preencher({ ...def.padrao, ...($tela.data("pacote") ? { pacote: $tela.data("pacote") } : {}) });
    } else {
        if (!(await carregar())) return;
        iniciarHistorico({ tabela: $tela.data("tabela"), registroId: $("#id").val() });
    }
    if (modo === "view") return;

    $("#btn_salvar").on("click", salvar);
    $("#form-cadastro").on("keydown", "input:not(.form-control-sm)", (e) => {
        if (e.key === "Enter") {
            e.preventDefault();
            salvar();
        }
    });
    $("#form-cadastro").on("input change", "input, select, textarea", marcarAlterado);
    // Campo corrigido deixa de aparecer como pendente
    $("#form-cadastro").on("input change", ".is-invalid", function () { $(this).removeClass("is-invalid"); });
    $("#ativo").on("change", marcarAlterado);
    window.addEventListener("beforeunload", (e) => {
        if (!alterado) return;
        e.preventDefault();
        e.returnValue = "";
    });
    $("#" + (modo === "create" && $tela.data("pacote") ? "descricao" : def.foco)).trigger("focus");
});
