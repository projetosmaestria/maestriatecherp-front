import { api_requisicao, avisarErroApi } from "../../../helpers/api/requisicao.js";
import { itensMenu, base, escapar } from "../../../helpers/acoes_registro.js";
import { pdfEtiquetas, mostrarPdf, avisarErroEtiquetas } from "../../../helpers/etiquetas.js";
import { exportarConfiguracao } from "./transferencia.js";

/*
 * Ações dos modelos de etiqueta (menu "Mais ações" da linha e da prévia, e o editor): copiar, pré-visualizar o PDF
 * com os dados de exemplo, folha de calibração, exportar a configuração (.json para outra base), ativar/inativar,
 * tornar padrão e excluir. Sem a permissão o item
 * aparece e o clique mostra o aviso (data-aviso-<ação> da .tela); a API confere de novo (085.02/.03/.04).
 */

const modelos = new Map();
export const lembrar = (m) => m && modelos.set(String(m.id), m);

export function menuModelo(m) {
    lembrar(m);
    const grupos = [
        ["Modelo", [
            ["copiar", "fa-copy", m.sistema === "S" ? "Copiar para personalizar" : "Copiar"],
            ["previa", "fa-file-pdf", "Pré-visualizar PDF (dados de exemplo)"],
            ["calibracao", "fa-crosshairs", "Folha de calibração"],
            ["exportar", "fa-file-download", "Exportar configuração (.json)"],
        ]],
        ["Situação", [
            ...(m.padrao === "S" || m.ativo === "N" ? [] : [["padrao", "fa-star", "Tornar padrão"]]),
            ["situacao", m.ativo === "N" ? "fa-toggle-on" : "fa-toggle-off", m.ativo === "N" ? "Ativar" : "Inativar"],
            ...(m.sistema === "S" ? [] : [["excluir", "fa-trash-alt", "Excluir"]]),
        ]],
    ];
    return itensMenu(grupos, { atributo: "acao-modelo", codigo: m.id });
}

/** Copia o modelo (inclusive os prontos) e abre a cópia no editor. */
export async function copiarModelo(m) {
    const r = await Swal.fire({
        title: "Copiar modelo",
        html: `<p class="text-left small mb-2">A cópia sai com o mesmo layout e a mesma mídia, ativa e sem ser padrão. Depois você ajusta no editor.</p>`,
        input: "text", inputLabel: "Nome da cópia", inputValue: `${m.nome} (cópia)`, inputAttributes: { maxlength: 100 },
        showCancelButton: true, confirmButtonText: "Copiar", cancelButtonText: "Cancelar", confirmButtonColor: "#1e1d3f",
        inputValidator: (v) => (!String(v || "").trim() ? "Informe o nome" : undefined),
    });
    if (!r.isConfirmed) return;
    const res = await api_requisicao("POST", `/etiquetas/modelos/${m.id}/copiar`, { nome: r.value.trim() });
    if (!res.ok) return res.status === 422 ? avisarErroEtiquetas(res, "Não foi possível copiar") : avisarErroApi(res, "Não foi possível copiar");
    toastr["success"]("Cópia criada. Ajuste o layout e salve.", "Sucesso");
    location.href = `${base()}/param/label_models/edit/${res.dados.id}`;
}

export async function previaModelo(corpo, titulo, midia) {
    const r = await pdfEtiquetas("/etiquetas/previa", corpo);
    if (!r.ok) return avisarErroEtiquetas(r, "Não foi possível gerar a prévia");
    mostrarPdf({ blob: r.blob, titulo, avisos: r.avisos, total: r.total, paginas: r.paginas, midia });
}

export async function calibracaoModelo(corpo, midia) {
    const r = await pdfEtiquetas("/etiquetas/calibracao", corpo);
    if (!r.ok) return avisarErroEtiquetas(r, "Não foi possível gerar a folha de calibração");
    mostrarPdf({
        blob: r.blob, titulo: "Folha de calibração", total: r.total, paginas: r.paginas, midia,
        avisos: ["Imprima, meça a distância da borda do papel até a borda de cada etiqueta e, se a impressão sair deslocada, ajuste X (horizontal) e Y (vertical) no modelo: positivo leva para a direita/para baixo."],
    });
}

async function alterar(m, dados, sucesso) {
    const r = await api_requisicao("PUT", `/etiquetas/modelos/${m.id}`, dados);
    if (!r.ok) return r.status === 422 ? avisarErroEtiquetas(r, "Não foi possível alterar") : avisarErroApi(r, "Não foi possível alterar");
    toastr["success"](sucesso, "Sucesso");
    return true;
}

export async function excluirModelos(ids, rotulo) {
    const ok = await Swal.fire({
        icon: "warning", title: "Excluir", html: `Excluir definitivamente ${rotulo}?<p class="small text-muted mt-2 mb-0">Modelo já usado para gerar etiquetas não é excluído: inative.</p>`,
        showCancelButton: true, confirmButtonText: "Excluir", cancelButtonText: "Cancelar", confirmButtonColor: "#dc3545",
    });
    if (!ok.isConfirmed) return false;
    const r = await api_requisicao("DELETE", `/etiquetas/modelos/${ids.join(",")}`);
    if (!r.ok) {
        if (r.status === 409 || r.status === 422) {
            await Swal.fire({ icon: "warning", title: "Não foi possível excluir", text: r.mensagem, confirmButtonColor: "#1e1d3f" });
            return false;
        }
        avisarErroApi(r, "Não foi possível excluir");
        return false;
    }
    toastr["success"](ids.length > 1 ? `${ids.length} modelos excluídos.` : "Modelo excluído.", "Sucesso");
    return true;
}

/** Liga os itens data-acao-modelo (grid e prévia). aoConcluir() recarrega a grid. */
export function ligarAcoesModelo({ aoConcluir }) {
    $(document).on("click", "[data-acao-modelo]", async function (e) {
        e.preventDefault();
        const m = modelos.get(String($(this).data("codigo")));
        if (!m) return;
        switch ($(this).data("acao-modelo")) {
            case "copiar": copiarModelo(m); break;
            case "previa": previaModelo({ modelo_id: m.id, quantidade: m.midia ? Math.min(m.midia.colunas * m.midia.linhas, 3) : 1 }, `Prévia · ${m.nome}`, m.midia); break;
            case "calibracao": calibracaoModelo({ modelo_id: m.id }, m.midia); break;
            case "exportar": exportarConfiguracao({ ids: [m.id] }); break;
            case "padrao": if (await alterar(m, { padrao: "S" }, `"${m.nome}" agora é o padrão.`)) aoConcluir(); break;
            case "situacao": if (await alterar(m, m.ativo === "N" ? { ativo: "S" } : { ativo: "N", padrao: "N" }, m.ativo === "N" ? "Modelo ativado." : "Modelo inativado.")) aoConcluir(); break;
            case "excluir": if (await excluirModelos([m.id], `o modelo "${escapar(m.nome)}"`)) aoConcluir(); break;
            default: break;
        }
    });
}
