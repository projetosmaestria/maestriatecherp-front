<?php

namespace App\Controllers\Ppcp;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;

/**
 * PPCP > Ajuste de empenho (desktop PCP/AjustesEmpenho.pas): tela de operação por ordem de produção, sem listagem
 * própria. Por componente da OP informa o utilizado, o perdido, o setor de onde sai e os lotes/séries; inclui, troca e
 * exclui componentes e registra as perdas com motivo. Não movimenta estoque: quem baixa é o encerramento da OP.
 *
 * Abre pelo menu (ppcp/production_orders/empenho: busca de OP), pelo "Mais ações" da OP e pela janela Encerrar
 * (ppcp/production_orders/:id/empenho). Os dados vêm de GET /ordens_producao/:id/empenho (API
 * controllers/ppcp/ajuste_empenho.js, serviço único services/ppcp/ajuste_empenho.js), que confere a visibilidade da OP.
 *
 * Permissões (Aba PPCP > Cadastro > 1038 - Ajuste de empenho): .01 Consultar, .02 Gravar o ajuste, .03 Incluir/trocar/
 * excluir componente, .04 Registrar perdas, .05 Relatórios. Sem a permissão nada some: o clique mostra o aviso.
 */
class AllocationAdjustment extends BaseController
{
    private const CONSULTAR = '1038.01';
    private const RELATORIOS = '1038.05';

    protected $context = [];

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Ajuste de empenho',
            'controller' => '\App\Controllers\Ppcp\AllocationAdjustment',
            'method' => service('router')->methodName(),
        ];
        helper(['url']);
    }

    /** Menu PPCP > Ajuste de empenho: escolhe a ordem de produção (busca compartilhada de OP) e abre o empenho dela. */
    public function buscar()
    {
        if ($negado = sem_permissao(self::CONSULTAR, 'ppcp/home')) {
            return $negado;
        }
        return $this->tela(0);
    }

    /** Empenho da ordem de produção :id. */
    public function index($id = 0)
    {
        if ($negado = sem_permissao(self::CONSULTAR, 'ppcp/home')) {
            return $negado;
        }
        return $this->tela((int) $id);
    }

    /**
     * Relatório em PDF do empenho da OP (decisão 18; 1038.05): dados da ordem, componentes com previsto, utilizado,
     * perdido, setor, lotes e custos, perdas e totais, no modelo includes/relatorio_pdf.php. Os dados são os do
     * GET /ordens_producao/:id/empenho (1038.01 e a visibilidade da OP na API); a 1038.05 é conferida aqui.
     * GET ppcp/production_orders/empenho/relatorio/:id
     */
    public function relatorio($id)
    {
        if ($negado = sem_permissao(self::RELATORIOS, 'ppcp/production_orders/' . (int) $id . '/empenho')) {
            return $negado;
        }
        $curl = \Config\Services::curlrequest(curl_opts());
        $resposta = $curl->request('GET', 'ordens_producao/' . (int) $id . '/empenho', ['http_errors' => false, 'timeout' => 60]);
        $empenho = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 403) {
            return $this->paginaAviso('Acesso negado', $empenho->message ?? 'Você não tem permissão para consultar o ajuste de empenho.', (int) $id);
        }
        if ($resposta->getStatusCode() !== 200 || empty($empenho->codigo)) {
            return $this->paginaAviso('Relatório indisponível', $empenho->message ?? 'Não foi possível montar o relatório do ajuste de empenho agora.', (int) $id);
        }

        $corpo = view('ppcp/production_orders/empenho_relatorio', ['e' => $empenho, 'decimais' => $empenho->parametros->decimais ?? 4]);
        $situacao = ($empenho->situacao ?? 'A') === 'E' ? 'encerrada' : 'aberta';
        return (new Exportacao($curl))->pdf('ajuste-de-empenho-op-' . $empenho->codigo, 'Ajuste de empenho · OP ' . $empenho->codigo, [], [],
            'Ordem de produção ' . $empenho->codigo . ' (' . $situacao . ') · ' . count($empenho->componentes ?? []) . ' componente(s) · '
            . count($empenho->perdas ?? []) . ' perda(s)', 'landscape',
            ['corpo' => $corpo, 'estilos' => self::ESTILOS_RELATORIO, 'total' => count($empenho->componentes ?? [])]);
    }

    private function paginaAviso(string $titulo, string $mensagem, int $id)
    {
        $voltar = base_url($id ? 'ppcp/production_orders/' . $id . '/empenho' : 'ppcp/production_orders/empenho');
        return $this->response->setStatusCode(200)->setBody('<!doctype html><html lang="pt-br"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>' . esc($titulo) . '</title>'
            . '<style>body{font-family:system-ui,Arial,sans-serif;background:#f4f6f9;color:#343a40;margin:0;padding:24px}.c{max-width:640px;margin:40px auto;background:#fff;border-radius:8px;padding:24px;box-shadow:0 1px 3px rgba(0,0,0,.12)}h1{font-size:1.25rem;margin-top:0}a{color:#3d5170}</style></head>'
            . '<body><div class="c"><h1>' . esc($titulo) . '</h1><p>' . strip_tags($mensagem, '<br><b><small><strong>') . '</p><p><a href="' . $voltar . '">Voltar para o ajuste de empenho</a></p></div></body></html>');
    }

    private const ESTILOS_RELATORIO = '
        .op-bloco { margin-bottom: 10px; }
        .op-bloco h3 { font-size: 9pt; text-transform: uppercase; color: #3d5170; border-bottom: 1px solid #3d5170; margin: 8px 0 4px; padding-bottom: 2px; }
        .op-dados td { padding: 2px 6px 2px 0; vertical-align: top; font-size: 8pt; }
        .op-dados .rot { color: #6c757d; width: 26%; }
        .op-tabela { width: 100%; border-collapse: collapse; font-size: 7.5pt; }
        .op-tabela thead { display: table-header-group; }
        .op-tabela tr { page-break-inside: avoid; }
        .op-tabela th { background: #eef1f5; text-align: left; padding: 3px 4px; border-bottom: 1px solid #c9d1db; }
        .op-tabela td { padding: 3px 4px; border-bottom: 1px solid #e3e7ec; vertical-align: top; }
        .op-tabela .num, .op-tabela th.num { text-align: right; white-space: nowrap; }
        .op-tabela tr.total td { font-weight: bold; border-top: 1px solid #3d5170; background: #f3f6fa; }
        .op-tabela.resumo { width: 60%; }
        .nota { font-size: 7pt; color: #6c757d; margin: 4px 0 0; }
    ';

    private function tela(int $id)
    {
        $this->context['id'] = $id;
        $this->context['styles'] = ['/plugins/toastr/toastr.min.css'];
        $this->context['scripts'] = ['/plugins/toastr/toastr.min.js'];
        $this->context['scripts_m'] = ['/dist/js/ppcp/production_orders/empenho/principal.js'];
        return view('ppcp/production_orders/empenho', $this->context);
    }
}
