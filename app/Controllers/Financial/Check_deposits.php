<?php

namespace App\Controllers\Financial;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Financeiro > Recebimentos > Depósitos de cheques (TForm_DepositoCheques do desktop, permissão 126): listagem com os
 * filtros do desktop, cadastro (Novo/Alterar com a escolha dos cheques em carteira), efetuar, estornar, excluir e o
 * relatório (simples ou com os cheques). Os dados e as regras ficam na API /deposito_cheque.
 */
class Check_deposits extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Colaboradores > Permissões de Acesso > Aba Financeiro > Cheques recebidos > 126 - Depósitos
    private const PERMISSAO_CONSULTAR = '126.01';
    private const PERMISSAO_NOVO = '126.02';
    private const PERMISSAO_ALTERAR = '126.03';
    private const PERMISSAO_RELATORIOS = '126.07';
    // PDF (Dompdf) com muitas linhas estoura a memória: até este tanto; a planilha leva todas
    private const LIMITE_PDF = 500;
    private const LIMITE_PDF_DETALHADO = 150;

    public const SITUACOES = ['A' => 'A efetuar', 'D' => 'Efetuado'];
    private const ORDENACOES = ['situacao', 'codigo', 'data_deposito', 'data_cadastro', 'conta', 'valor_total', 'plano', 'empresa', 'cheques'];
    // Ordem do relatório (como o desktop: por código, data de cadastro ou data do depósito)
    public const ORDENS_RELATORIO = ['codigo' => 'Código', 'data_deposito' => 'Data do depósito', 'data_cadastro' => 'Data de cadastro', 'conta' => 'Conta'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/inputmask/jquery.inputmask.min.js', '/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Depósitos de cheques',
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
            return redirect()->to(base_url('financial/check_deposits'));
        }
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'financial/check_deposits') === false ? $anterior : base_url('modulos'));
    }

    private function scriptsDaGrid(): void
    {
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js'
        );
    }

    public function index()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scriptsDaGrid();
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
        $this->scripts_m[] = '/dist/js/financial/check_deposits/index.js';
        $this->context['situacoes'] = self::SITUACOES;
        $this->context['ordens'] = self::ORDENS_RELATORIO;
        return $this->tela('financial/check_deposits/index');
    }

    public function create()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/check_deposits/create.js';
        return $this->tela('financial/check_deposits/form');
    }

    public function edit($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/check_deposits/edit.js';
        $this->context['id'] = $id;
        return $this->tela('financial/check_deposits/form');
    }

    public function view($id)
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }
        $this->scripts_m[] = '/dist/js/financial/check_deposits/view.js';
        $this->context['id'] = $id;
        return $this->tela('financial/check_deposits/form');
    }

    /** Filtros da listagem lidos do GET (os mesmos nomes da API), só com valores válidos. */
    private function filtros(): array
    {
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $valor = fn($c) => preg_match('/^\d+(\.\d{1,2})?$/', $g($c)) ? $g($c) : '';
        return array_filter([
            'situacao' => array_key_exists($g('situacao'), self::SITUACOES) ? $g('situacao') : '',
            'texto' => $g('texto'),
            'conta' => ctype_digit($g('conta')) ? $g('conta') : '',
            'filial' => ctype_digit($g('filial')) ? $g('filial') : '',
            'deposito_inicial' => $data('deposito_inicial'),
            'deposito_final' => $data('deposito_final'),
            'cadastro_inicial' => $data('cadastro_inicial'),
            'cadastro_final' => $data('cadastro_final'),
            'valor_inicial' => $valor('valor_inicial'),
            'valor_final' => $valor('valor_final'),
            'avancado' => $g('avancado'),
        ], fn($v) => $v !== '');
    }

    /**
     * Exporta os depósitos com os filtros, o filtro avançado e a ordem da grid.
     * GET financial/check_deposits/exportar/{csv|xlsx|pdf}?<filtros>&colunas=&ordem=&direcao=&conta_texto=&avancado_texto=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'codigo';
        $direcao = $g('direcao') === 'asc' ? 'asc' : 'desc';
        $filtros = $this->filtros();
        $dados = $this->consultarApi('deposito_cheque/', array_merge($filtros, array_filter(['colunas' => $colunas]), [
            'offset' => 0, 'limit' => -1, 'sem_resumo' => 1, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
        ]));
        if (!is_object($dados)) {
            return $dados;
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'depositos-de-cheques-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $g('conta_texto'), $g('avancado_texto'));

        if ($formato === 'pdf') {
            ini_set('memory_limit', '512M');
            if (count($dados->data) > self::LIMITE_PDF) {
                $descricao .= ' · PDF com os primeiros ' . number_format(self::LIMITE_PDF, 0, ',', '.') . ' de ' . number_format(count($dados->data), 0, ',', '.') . ' depósitos (use a planilha para todos)';
                $dados->data = array_slice($dados->data, 0, self::LIMITE_PDF);
            }
            $colunasPdf = [
                ['titulo' => 'Cód.', 'largura' => '6%'], ['titulo' => 'Depósito', 'largura' => '9%'], ['titulo' => 'Situação', 'largura' => '9%'],
                ['titulo' => 'Conta', 'largura' => '24%'], ['titulo' => 'Plano financeiro / histórico', 'largura' => '30%'], ['titulo' => 'Cheques', 'largura' => '8%', 'classe' => 'num'],
                ['titulo' => 'Valor', 'largura' => '14%', 'classe' => 'num'],
            ];
            $total = 0.0;
            $cheques = 0;
            $linhas = array_map(function ($r) use (&$total, &$cheques) {
                $total += (float) $r->valor_total;
                $cheques += (int) $r->cheques;
                return [
                    (string) $r->codigo, self::data($r->data_deposito ?? null), self::SITUACOES[$r->situacao] ?? $r->situacao,
                    ['texto' => (string) ($r->conta_nome ?? ''), 'sub' => (string) ($r->empresa ?? '')],
                    ['texto' => (string) ($r->plano_texto ?? ''), 'sub' => mb_strimwidth((string) ($r->historico ?? ''), 0, 120, '…')],
                    (string) $r->cheques, self::moeda($r->valor_total),
                ];
            }, $dados->data);
            $linhas[] = ['', '', '', ['texto' => 'Total', 'sub' => count($dados->data) . ' depósito(s)'], '', (string) $cheques, self::moeda($total)];
            return $exportacao->pdf($arquivo, 'Depósitos de cheques', $colunasPdf, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('depositos_cheques', explode(',', $colunas), $dados->data, $colunasTexto, [
                'situacao' => fn($c) => [[$c->rotulo, fn($r) => self::SITUACOES[$r->situacao] ?? $r->situacao, false]],
                'conta' => fn($c) => [['Cód. conta', fn($r) => (int) $r->conta, false], [$c->rotulo, fn($r) => (string) ($r->conta_nome ?? ''), false]],
                'historico' => fn($c) => [[$c->rotulo, fn($r) => (string) ($r->historico ?? ''), false]],
                'moeda' => fn($c) => [[$c->rotulo, fn($r) => isset($r->{$c->dado ?? ''}) ? (float) $r->{$c->dado} : (isset($r->{'col_' . $c->coluna}) ? (float) $r->{'col_' . $c->coluna} : ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Depósitos de cheques', $linhas, $descricao, $colunasTexto, 'C2');
            }
        }
        // Colunas da grid do desktop
        $linhas = [['Código', 'Data do depósito', 'Situação', 'Empresa', 'Conta', 'Valor', 'Plano financeiro', 'Centro de custo', 'Cheques', 'Histórico']];
        foreach ($dados->data as $r) {
            $linhas[] = [(int) $r->codigo, self::data($r->data_deposito ?? null), self::SITUACOES[$r->situacao] ?? $r->situacao, (string) ($r->empresa ?? ''),
                trim($r->conta . ' - ' . ($r->conta_nome ?? '')), (float) $r->valor_total, (string) ($r->plano_texto ?? ''), (string) ($r->centro_texto ?? ''),
                (int) $r->cheques, (string) ($r->historico ?? '')];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Depósitos de cheques', $linhas, $descricao, [], 'C2');
    }

    /**
     * Relatório de depósitos de cheques (Rel_DepositoCheque do desktop): simples ou com os cheques de cada depósito,
     * na ordem escolhida (código, data do depósito, data de cadastro ou conta), com o total geral.
     * GET financial/check_deposits/relatorio?<filtros>&ordem_relatorio=&tipo=simples|detalhado&conta_texto=&avancado_texto=
     */
    public function relatorio()
    {
        if ($negado = $this->semPermissao(self::PERMISSAO_RELATORIOS)) {
            return $negado;
        }
        $g = fn($c) => trim((string) $this->request->getGet($c));
        $ordem = array_key_exists($g('ordem_relatorio'), self::ORDENS_RELATORIO) ? $g('ordem_relatorio') : 'codigo';
        $detalhado = $g('tipo') === 'detalhado';
        $filtros = $this->filtros();
        ini_set('memory_limit', '512M');
        $dados = $this->consultarApi('deposito_cheque/relatorio', array_merge($filtros, [
            'detalhado' => $detalhado ? 1 : 0, 'ordem' => json_encode([['campo' => $ordem, 'ordem' => 'asc']]),
            // Só o que cabe no PDF (+1 para saber se passou do limite)
            'limit' => ($detalhado ? self::LIMITE_PDF_DETALHADO : self::LIMITE_PDF) + 1,
        ]));
        if (!is_object($dados)) {
            return $dados;
        }
        $total = (int) $dados->total;
        $limite = $detalhado ? self::LIMITE_PDF_DETALHADO : self::LIMITE_PDF;
        $lista = array_slice($dados->data, 0, $limite);
        $descricao = $this->descreverFiltros($filtros, $g('conta_texto'), $g('avancado_texto'))
            . ' · Ordem: ' . mb_strtolower(self::ORDENS_RELATORIO[$ordem]) . ($detalhado ? ' · com os cheques' : '');
        if ($total > count($lista)) {
            $descricao .= ' · Mostrando os primeiros ' . number_format(count($lista), 0, ',', '.') . ' de ' . number_format($total, 0, ',', '.') . ' depósitos: refine os filtros';
        }
        $corpo = view('financial/check_deposits/relatorio', ['depositos' => $lista, 'detalhado' => $detalhado]);
        return (new Exportacao($this->curl))->pdf('relatorio-depositos-cheques-' . date('Ymd-Hi'), 'Relatório de depósitos de cheques', [], [], $descricao, 'landscape', [
            'corpo' => $corpo, 'estilos' => Cash_summary::ESTILOS_RELATORIO, 'total' => count($lista),
        ]);
    }

    /** GET na API; devolve os dados ou a resposta de erro pronta para o navegador. */
    private function consultarApi(string $rota, array $query)
    {
        $resposta = $this->curl->request('GET', $rota, ['http_errors' => false, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())->setBody(strip_tags($dados->message ?? 'Filtro inválido.') . ' Volte, ajuste e tente de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o arquivo dos depósitos de cheques agora. Volte e tente novamente.');
        }
        return $dados;
    }

    private function descreverFiltros(array $f, string $contaTexto, string $avancadoTexto): string
    {
        $partes = ['Situação: ' . (isset($f['situacao']) ? self::SITUACOES[$f['situacao']] : 'todas')];
        if (isset($f['conta'])) $partes[] = 'Conta: ' . ($contaTexto !== '' ? $contaTexto : $f['conta']);
        if (isset($f['filial'])) $partes[] = 'Empresa: ' . $f['filial'];
        foreach (['deposito' => 'Depósito', 'cadastro' => 'Cadastro'] as $campo => $rotulo) {
            if (isset($f["{$campo}_inicial"]) || isset($f["{$campo}_final"])) {
                $partes[] = $rotulo . ': ' . (isset($f["{$campo}_inicial"]) ? self::data($f["{$campo}_inicial"]) : 'início') . ' a ' . (isset($f["{$campo}_final"]) ? self::data($f["{$campo}_final"]) : 'hoje');
            }
        }
        if (isset($f['valor_inicial']) || isset($f['valor_final'])) {
            $partes[] = 'Valor' . (isset($f['valor_inicial']) ? ' de ' . self::moeda($f['valor_inicial']) : '') . (isset($f['valor_final']) ? ' até ' . self::moeda($f['valor_final']) : '');
        }
        if (isset($f['texto'])) $partes[] = 'Busca: "' . $f['texto'] . '"';
        if (isset($f['avancado'])) $partes[] = 'Filtro avançado: ' . mb_strimwidth($avancadoTexto !== '' ? $avancadoTexto : 'sim', 0, 400, '…');
        return implode(' · ', $partes);
    }

    // Datas "0000-00-00" do desktop ficam em branco
    public static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }

    public static function moeda($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }

    private function tela(string $view)
    {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }
}
