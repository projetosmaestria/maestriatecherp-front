<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Estoque > Corretor de lotes/séries (desktop _Shared/forms_cadastro/u_cadastroCorretorLotesSeries.pas).
 * Duas correções do produto que controla lote/série, sem sair da tela:
 *   - Saldo dos lotes por setor: compara o saldo de cada lote no setor com o saldo pelos movimentos de lote e corrige os marcados;
 *   - Movimentos sem lote: liga lotes já cadastrados a um movimento gravado sem lote (e ajusta o saldo do lote).
 * API: GET /corretor_lotes/opcoes, GET|POST /corretor_lotes/saldos, GET /corretor_lotes/movimentos e
 * POST /corretor_lotes/movimentos/:codigo (api/controllers/compra/corretor_lotes.js; gravação pela rotina única de estoque).
 */
class Lot_corrector extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Cadastros > Colaboradores > Configurar Permissões > Venda e Faturamento > Estoque > 379 - Corretor de estoque
    private const PERMISSAO_CONSULTAR = '379.01';
    private const PERMISSAO_RELATORIO = '379.03';

    private const SITUACOES = ['corrigir' => 'Corrigir', 'ok' => 'Certo', 'sem_movimento' => 'Sem movimento (fica como está)'];

    public function __construct() {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Corretor de lotes/séries',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao($codigo));
        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('purchase/lot_corrector'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/lot_corrector') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js'
        );
        $this->scripts_m[] = '/dist/js/purchase/lot_corrector/index.js';
        $this->context['produto_inicial'] = ctype_digit((string) $this->request->getGet('produto')) ? (int) $this->request->getGet('produto') : 0;
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/lot_corrector/index', $this->context);
    }

    /**
     * Exporta a prévia do saldo dos lotes (todas as linhas do produto, empresa e setor escolhidos).
     * GET purchase/lot_corrector/exportar/{csv|xlsx|pdf}?produto=&filial=&setor=&situacao=&empresa_texto=&setor_texto=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIO)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $filtros = array_filter([
            'produto' => ctype_digit($g('produto')) ? $g('produto') : '',
            'filial' => ctype_digit($g('filial')) ? $g('filial') : '',
            'setor' => ctype_digit($g('setor')) ? $g('setor') : '',
        ], fn($v) => $v !== '');
        $situacao = array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '';

        $resposta = $this->curl->request('GET', 'corretor_lotes/saldos', ['http_errors' => false, 'query' => $filtros]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags(str_replace('&gt;', '>', $dados->message ?? 'Filtro inválido.')) . ' Volte, ajuste e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->linhas)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação do corretor de lotes/séries agora. Volte e tente novamente.');
        }
        $linhasApi = array_values(array_filter($dados->linhas, fn($l) => $situacao === '' || ($l->situacao ?? '') === $situacao));

        $produto = $dados->produto->codigo . ' - ' . ($dados->produto->descricao ?? '');
        $partes = ['Produto: ' . $produto];
        if (isset($filtros['filial'])) $partes[] = 'Empresa: ' . ($g('empresa_texto') !== '' ? $g('empresa_texto') : $filtros['filial']);
        if (isset($filtros['setor'])) $partes[] = 'Setor: ' . ($g('setor_texto') !== '' ? $g('setor_texto') : $filtros['setor']);
        $partes[] = $situacao !== '' ? 'Situação: ' . self::SITUACOES[$situacao] : 'Todas as situações';
        $descricaoFiltros = implode(' · ', $partes);

        $nomeLote = fn($r) => implode(' / ', array_filter([($r->lote ?? '') !== '' ? 'Lote ' . $r->lote : '', ($r->serie ?? '') !== '' ? 'Série ' . $r->serie : ''])) ?: 'Lote/série ' . $r->lote_serie;
        $setor = fn($r) => $r->setor . ' - ' . ($r->setor_nome ?? '');
        $situacaoTexto = fn($r) => self::SITUACOES[$r->situacao ?? ''] ?? '';
        $exportacao = new Exportacao($this->curl);
        $arquivo = 'corretor-lotes-series-' . ($filtros['produto'] ?? '') . '-' . date('Ymd-Hi');

        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Setor', 'largura' => '22%'],
                ['titulo' => 'Lote / série', 'largura' => '24%'],
                ['titulo' => 'Saldo atual', 'largura' => '12%', 'classe' => 'num direita'],
                ['titulo' => 'Pelos movimentos', 'largura' => '13%', 'classe' => 'num direita'],
                ['titulo' => 'Diferença', 'largura' => '12%', 'classe' => 'num direita'],
                ['titulo' => 'Situação', 'largura' => '17%'],
            ];
            $linhas = array_map(fn($r) => [
                $setor($r), ['texto' => $nomeLote($r), 'sub' => self::data($r->validade ?? null) ? 'Validade ' . self::data($r->validade) : ''],
                self::qtd($r->atual ?? 0), self::qtd($r->calculado ?? 0), self::qtd($r->diferenca ?? 0), $situacaoTexto($r),
            ], $linhasApi);
            return $exportacao->pdf($arquivo, 'Corretor de lotes/séries', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        $linhas = [['Cód. setor', 'Setor', 'Cód. lote/série', 'Lote', 'Série', 'Validade', 'Saldo atual', 'Saldo pelos movimentos', 'Diferença', 'Situação']];
        foreach ($linhasApi as $r) {
            $linhas[] = [(int) $r->setor, (string) ($r->setor_nome ?? ''), (int) $r->lote_serie, (string) ($r->lote ?? ''), (string) ($r->serie ?? ''),
                self::data($r->validade ?? null), (float) ($r->atual ?? 0), (float) ($r->calculado ?? 0), (float) ($r->diferenca ?? 0), $situacaoTexto($r)];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Corretor de lotes e séries', $linhas, $descricaoFiltros, [3, 4], 'C2');
    }

    private static function qtd($v): string
    {
        $t = number_format((float) $v, 4, ',', '.');
        return rtrim(rtrim($t, '0'), ',');
    }

    // Datas "0000-00-00" do desktop ficam em branco
    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }
}
