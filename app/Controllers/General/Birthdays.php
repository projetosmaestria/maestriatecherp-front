<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Clientes > Aniversariantes (no desktop: Utilitários > Aniversariantes). Consulta dos aniversários de clientes
 * (pessoa jurídica: fundação), contatos e sócios num período; os dados vêm de GET /aniversariante da API.
 */
class Birthdays extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Utilitários > 070 - Aniversariantes
    private const PERMISSAO_ACESSAR = '070.01';
    private const PERMISSAO_VENDEDOR = '070.02';

    private const ORDENACOES = ['aniversario', 'nome', 'origem', 'idade', 'cidade', 'vendedor', 'data_nasc', 'cliente', 'ativo'];
    private const ORIGENS = ['C' => 'Cliente', 'T' => 'Contato', 'S' => 'Sócio'];

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/toastr/toastr.min.js'
        ];

        $this->context = [
            'pagetitle' => "Aniversariantes",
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
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/birthdays') === false ? $anterior : base_url('modulos'));
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_ACESSAR)) {
            return $negado;
        }

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado: escolha de campos e valores com busca (select2)
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js',
            '/plugins/select2/js/select2.full.min.js',
            '/plugins/select2/js/i18n/pt-BR.js'
        );
        $this->scripts_m[] = '/dist/js/general/birthdays/index.js';
        // Sem 070.02 (Alterar vendedor) nem 001.18 (Ver clientes de outros vendedores) só a própria carteira
        $this->context['ve_outros'] = has_permission(self::PERMISSAO_VENDEDOR) || has_permission('001.18');
        return $this->tela('general/birthdays/index');
    }

    /**
     * Exporta os aniversariantes com os mesmos filtros e ordem da listagem (o PDF faz o papel do Imprimir do desktop).
     * GET general/birthdays/exportar/{csv|xlsx|pdf}?de=&ate=&todos=&texto=&origem=&pessoa=&ativo=&vendedor_id=&ordem=&direcao=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao(self::PERMISSAO_ACESSAR)) {
            return $negado;
        }

        $g = fn($c) => trim((string) $this->request->getGet($c));
        $data = fn($c) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($c)) ? $g($c) : '';
        $origem = implode(',', array_intersect(explode(',', strtoupper($g('origem'))), array_keys(self::ORIGENS)));
        $pessoa = in_array($g('pessoa'), ['F', 'J', 'todas'], true) ? $g('pessoa') : 'F';
        $ativo = in_array($g('ativo'), ['S', 'N', ''], true) ? $g('ativo') : 'S';
        $vendedor = preg_match('/^\w+$/', $g('vendedor_id')) ? $g('vendedor_id') : '';
        $colunas = preg_match('/^[a-z_,]+$/', $g('colunas')) ? $g('colunas') : '';
        $ordem = in_array($g('ordem'), self::ORDENACOES, true) || in_array($g('ordem'), explode(',', $colunas), true) ? $g('ordem') : 'aniversario';
        $direcao = $g('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'aniversariante/', [
            'http_errors' => false,
            'query' => array_filter([
                'de' => $data('de'), 'ate' => $data('ate'), 'todos' => $g('todos') === '1' ? '1' : '', 'texto' => $g('texto'),
                'origem' => $origem, 'vendedor_id' => $vendedor, 'avancado' => $g('avancado'), 'colunas' => $colunas,
            ], fn($v) => $v !== '') + [
                'pessoa' => $pessoa, 'ativo' => $ativo, 'offset' => 0, 'limit' => -1,
                'ordem' => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace(['<br>', '&gt;'], [' ', '>'], $dados->message ?? 'Filtro inválido.')) . ' Volte e ajuste os filtros.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de aniversariantes agora. Volte e tente novamente.');
        }

        // Filtros aplicados (cabeçalho do relatório e da planilha)
        $br = fn($d) => $d ? implode('/', array_reverse(explode('-', $d))) : '';
        $periodo = $dados->periodo ?? null;
        $partes = [!empty($periodo->ate) ? 'Aniversários de ' . substr($br($periodo->de), 0, 5) . ' a ' . substr($br($periodo->ate), 0, 5) : 'Aniversários do ano inteiro'];
        $partes[] = $origem !== '' ? implode(', ', array_map(fn($o) => self::ORIGENS[$o], explode(',', $origem))) : 'Clientes, contatos e sócios';
        $partes[] = ['F' => 'Pessoas físicas', 'J' => 'Pessoas jurídicas (fundação)', 'todas' => 'Pessoas físicas e jurídicas'][$pessoa];
        $partes[] = ['S' => 'Clientes ativos', 'N' => 'Clientes inativos', '' => 'Clientes ativos e inativos'][$ativo];
        if (!empty($dados->carteira)) {
            $partes[] = 'Minha carteira';
        } elseif ($vendedor !== '') {
            $partes[] = 'Vendedor: ' . ($g('vendedor') !== '' ? $g('vendedor') : $vendedor);
        }
        if ($g('texto') !== '') {
            $partes[] = 'Busca: "' . $g('texto') . '"';
        }
        if ($g('avancado') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($g('avancado_texto') !== '' ? $g('avancado_texto') : 'sim', 0, 400, '…');
        }
        $descricaoFiltros = implode(' · ', $partes);
        $arquivo = 'aniversariantes-' . date('Ymd-Hi');

        $telefone = function ($t) {
            $d = preg_replace('/\D/', '', (string) $t);
            return strlen($d) >= 10 && preg_match('/[1-9]/', substr($d, 2)) ? trim((string) $t) : '';
        };
        $aniversario = fn($r) => ($r->dia_mes ?? '') . (($r->fundacao ?? 'N') === 'S' ? ' (fundação)' : '');
        $empresa = function ($r) {
            if (($r->origem ?? 'C') === 'C') {
                return trim((string) ($r->cliente_apelido ?? '')) !== '' && $r->cliente_apelido !== $r->nome ? $r->cliente_apelido : '';
            }
            return trim((string) ($r->cliente_apelido ?? '')) !== '' ? $r->cliente_apelido : ($r->cliente_nome ?? '');
        };
        $idade = fn($r) => $r->idade === null ? '' : (int) $r->idade;
        $cidade = fn($r) => implode(' - ', array_filter([$r->cidade ?? '', $r->estado ?? '']));
        $fones = fn($r) => implode(' / ', array_filter([$telefone($r->telefone ?? ''), $telefone($r->telefone2 ?? '')]));

        $exportacao = new Exportacao($this->curl);
        if ($formato === 'pdf') {
            $colunasPdf = [
                ['titulo' => 'Aniv.', 'largura' => '7%'],
                ['titulo' => 'Nome', 'largura' => '25%'],
                ['titulo' => 'Origem', 'largura' => '8%'],
                ['titulo' => 'Idade', 'largura' => '6%', 'classe' => 'num'],
                ['titulo' => 'Celular', 'largura' => '12%'],
                ['titulo' => 'Telefones', 'largura' => '14%'],
                ['titulo' => 'Cidade/UF', 'largura' => '15%'],
                ['titulo' => 'Vendedor', 'largura' => '13%'],
            ];
            $linhas = array_map(fn($r) => [
                ['texto' => $r->dia_mes, 'sub' => ($r->fundacao ?? 'N') === 'S' ? 'Fundação' : (($r->hoje ?? 'N') === 'S' ? 'Hoje' : '')],
                ['texto' => $r->nome, 'sub' => trim(implode(' · ', array_filter([$empresa($r), $r->email ?? ''])))],
                self::ORIGENS[$r->origem] ?? '',
                $idade($r),
                $telefone($r->celular ?? ''),
                $fones($r),
                $cidade($r),
                $r->vendedor_nome ?? '',
            ], $dados->data);
            return $exportacao->pdf($arquivo, 'Relação de aniversariantes', $colunasPdf, $linhas, $descricaoFiltros, 'landscape');
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $linhas = $exportacao->linhasDasColunas('aniversariantes', explode(',', $colunas), $dados->data, $colunasTexto, [
                'aniversario'   => fn($c) => [['Aniversário', $aniversario, true]],
                'pessoa'        => fn($c) => [['Nome', fn($r) => $r->nome, false], ['Empresa / cliente', $empresa, false]],
                'origem'        => fn($c) => [['Origem', fn($r) => self::ORIGENS[$r->origem] ?? '', false]],
                'idade'         => fn($c) => [['Idade', $idade, false]],
                'telefone'      => fn($c) => [[$c->rotulo, $c->coluna === 'telefone' ? $fones : fn($r) => $telefone($r->{$c->dado} ?? ''), true]],
                'cidade'        => fn($c) => [['Cidade/UF', $cidade, false]],
                'ultima_compra' => fn($c) => [['Última compra', fn($r) => ($r->col_ultima_compra ?? '') === '-' ? 'Sem permissão' : $br($r->col_ultima_compra ?? ''), false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Aniversariantes', $linhas, $descricaoFiltros, $colunasTexto, 'C2');
            }
        }

        $linhas = [['Aniversário', 'Nome', 'Empresa / cliente', 'Origem', 'Idade', 'Celular', 'Telefones', 'E-mail', 'Cidade/UF', 'Vendedor', 'Situação']];
        foreach ($dados->data as $r) {
            $linhas[] = [$aniversario($r), $r->nome, $empresa($r), self::ORIGENS[$r->origem] ?? '', $idade($r), $telefone($r->celular ?? ''),
                $fones($r), $r->email ?? '', $cidade($r), $r->vendedor_nome ?? '', ($r->ativo ?? 'S') === 'N' ? 'Inativo' : 'Ativo'];
        }

        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Aniversariantes', $linhas, $descricaoFiltros, [1, 6, 7], 'C2');
    }

    private function tela(string $view) {
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view($view, $this->context);
    }

}
