<?php

namespace App\Controllers\Purchase;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Compras > Arquivos transportadora > Relatório cruzamento de frete (desktop u_relatorioCruzamentoFrete.pas +
 * relatorioCruzamentoFrete.fr3; permissão 486.04, a de relatórios do Arquivo OCORREN, porque o desktop não pede nenhuma).
 * Compara, nota a nota, o frete da nota, o frete calculado pela API no pedido e o frete do CT-e que referenciou a nota.
 * Consulta na API (/cruzamento_frete); esta tela tem os filtros, a grid com seleção, a nota avulsa e a exportação
 * (PDF como o fr3, Excel e CSV) das notas selecionadas ou, sem seleção, de todas as notas do filtro.
 */
class Freight_crossing extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    // Aba Venda e Faturamento > Compra > Arquivos Transportadora > 486 - Arquivo OCORREN > Relatórios
    private const PERMISSAO = '486.04';
    private const FORMATOS = ['csv', 'xlsx', 'pdf'];

    public function __construct()
    {
        $this->styles = ['/plugins/toastr/toastr.min.css'];
        $this->scripts = ['/plugins/toastr/toastr.min.js'];
        $this->context = [
            'pagetitle' => 'Relatório cruzamento de frete',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'purchase/freight_crossing') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        array_unshift($this->scripts,
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js'
        );
        $this->scripts_m[] = '/dist/js/purchase/freight_crossing/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('purchase/freight_crossing/index', $this->context);
    }

    /**
     * Exporta as notas selecionadas (notas=) ou todas as do filtro (+ as incluídas).
     * GET purchase/freight_crossing/exportar/{csv|xlsx|pdf}?data_inicial=&data_final=&empresa=&transportadora=&vendedor=
     *     &incluir=&notas= (+ empresa_nome, transportadora_nome, vendedor_nome para descrever os filtros)
     */
    public function exportar($formato = 'pdf')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, self::FORMATOS, true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }

        $filtros = $this->filtrosDaRequisicao();
        $dados = $this->consultar($filtros);
        if (!isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody($dados->message ?? 'Não foi possível montar o relatório de cruzamento de frete agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'cruzamento-de-frete-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros);

        if ($formato === 'pdf') {
            return $this->pdf($exportacao, $arquivo, $dados, $descricao);
        }

        $linhas = [[
            'Emissão', 'Filial', 'Nota', 'Série', 'Pedido', 'Pedido externo', 'Vendedor', 'Nome do vendedor', 'Cliente/fornecedor',
            'Cidade', 'UF', 'Transportadora', 'Frete da nota', 'Frete do pedido', 'Frete da API', 'Frete do CT-e', 'Cancelada/rejeitada',
        ]];
        foreach ($dados->data as $n) {
            $linhas[] = [
                self::data($n->data_emissao ?? ''), (int) $n->filial, (int) $n->numero_nf, $n->serie_nome ?? '', (int) $n->pedido ?: '',
                $n->pedido_externo ?? '', (int) $n->vendedor ?: '', self::vendedor($n), $n->cli_for_nome ?? '', $n->cidade ?? '', $n->uf ?? '',
                $n->transportadora_nome ?? '', (float) $n->frete_nota, (float) $n->frete_pedido, (float) $n->frete_api, (float) $n->frete_cte,
                !empty($n->cancelada) ? 'Sim' : '',
            ];
        }
        $t = $dados->totais;
        $linhas[] = ['Total geral', '', (int) $t->notas . ' notas', '', '', '', '', '', '', '', '', '', (float) $t->frete_nota, '', (float) $t->frete_api, (float) $t->frete_cte, ''];

        // Série e pedido externo como texto no Excel (colunas a partir de 1)
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Cruzamento de frete', $linhas, $descricao, [4, 6], 'D2');
    }

    /** PDF com as colunas do relatorioCruzamentoFrete.fr3 e o total geral no fim. */
    private function pdf(Exportacao $exportacao, string $arquivo, $dados, string $descricao)
    {
        ini_set('memory_limit', '1024M');
        set_time_limit(300);
        $colunas = [
            ['titulo' => 'Emissão', 'largura' => '7%'],
            ['titulo' => 'Filial', 'largura' => '4%', 'classe' => 'num'],
            ['titulo' => 'Número NF', 'largura' => '8%'],
            ['titulo' => 'Pedido', 'largura' => '6%', 'classe' => 'num'],
            ['titulo' => 'Pedido externo', 'largura' => '11%'],
            ['titulo' => 'Vendedor', 'largura' => '13%'],
            ['titulo' => 'Localidade', 'largura' => '15%'],
            ['titulo' => 'Transportadora', 'largura' => '15%'],
            ['titulo' => 'R$ Frete nota', 'largura' => '7%', 'classe' => 'num'],
            ['titulo' => 'R$ Frete API', 'largura' => '7%', 'classe' => 'num'],
            ['titulo' => 'R$ Frete CT-e', 'largura' => '7%', 'classe' => 'num'],
        ];
        $linhas = [];
        foreach ($dados->data as $n) {
            $nota = (int) $n->numero_nf . (($n->serie_nome ?? '') !== '' ? '-' . $n->serie_nome : '');
            $linhas[] = [
                self::data($n->data_emissao ?? ''),
                (int) $n->filial,
                !empty($n->cancelada) ? ['texto' => $nota, 'sub' => 'Cancelada/rejeitada'] : $nota,
                (int) $n->pedido ?: '',
                $n->pedido_externo ?? '',
                (int) $n->vendedor ? (int) $n->vendedor . '-' . self::vendedor($n) : '',
                trim(($n->cidade ?? '') . (($n->uf ?? '') !== '' ? '-' . $n->uf : '')),
                $n->transportadora_nome ?? '',
                self::moeda($n->frete_nota),
                self::moeda($n->frete_api),
                self::moeda($n->frete_cte),
            ];
        }
        $t = $dados->totais;
        $linhas[] = ['Total geral', '', (int) $t->notas . ' ' . ((int) $t->notas === 1 ? 'nota' : 'notas'), '', '', '', '', '',
            self::moeda($t->frete_nota), self::moeda($t->frete_api), self::moeda($t->frete_cte)];
        return $exportacao->pdf($arquivo, 'Relatório cruzamento de frete', $colunas, $linhas, $descricao, 'landscape', ['total' => (int) $t->notas]);
    }

    private function filtrosDaRequisicao(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        // Códigos como as buscas devolvem (podem vir codificados): só letras, números e vírgulas
        $codigos = fn($nome) => preg_match('/^[0-9A-Za-z,]+$/', $g($nome)) ? $g($nome) : '';
        $codigo = fn($nome) => preg_match('/^[0-9A-Za-z]+$/', $g($nome)) ? $g($nome) : '';
        return [
            'data_inicial'   => $data('data_inicial'),
            'data_final'     => $data('data_final'),
            'empresa'        => ctype_digit($g('empresa')) ? $g('empresa') : '',
            'transportadora' => $codigo('transportadora'),
            'vendedor'       => $codigo('vendedor'),
            'incluir'        => $codigos('incluir'),
            'notas'          => $codigos('notas'),
        ];
    }

    private function consultar(array $filtros)
    {
        $resposta = $this->curl->request('GET', 'cruzamento_frete/', [
            'http_errors' => false,
            'timeout' => 300,
            'query' => array_merge(array_filter($filtros, fn($v) => $v !== ''), ['offset' => 0, 'limit' => -1]),
        ]);
        $corpo = json_decode((string) $resposta->getBody());
        return $resposta->getStatusCode() === 200 ? $corpo : (object) ['message' => $corpo->message ?? null];
    }

    private function descreverFiltros(array $f): string
    {
        $nome = fn($campo) => trim((string) $this->request->getGet($campo . '_nome'));
        if ($f['notas'] !== '') {
            $quantidade = count(array_filter(explode(',', $f['notas'])));
            return $quantidade . ' ' . ($quantidade === 1 ? 'nota selecionada' : 'notas selecionadas');
        }
        $partes = ['Emissão: ' . self::data($f['data_inicial']) . ' a ' . self::data($f['data_final'])];
        $partes[] = 'Empresa: ' . ($f['empresa'] !== '' ? ($nome('empresa') ?: $f['empresa']) : 'todas as liberadas');
        foreach (['transportadora' => 'Transportadora', 'vendedor' => 'Vendedor'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . ($nome($campo) ?: $f[$campo]);
        }
        if ($f['incluir'] !== '') {
            $quantidade = count(array_filter(explode(',', $f['incluir'])));
            $partes[] = '+ ' . $quantidade . ' ' . ($quantidade === 1 ? 'nota incluída' : 'notas incluídas');
        }
        return implode(' · ', $partes);
    }

    private static function vendedor($n): string
    {
        return trim((string) (($n->vendedor_apelido ?? '') !== '' ? $n->vendedor_apelido : ($n->vendedor_nome ?? '')));
    }

    private static function data(string $iso): string
    {
        return preg_match('/^(\d{4})-(\d{2})-(\d{2})/', $iso, $p) ? "{$p[3]}/{$p[2]}/{$p[1]}" : '';
    }

    private static function moeda($valor): string
    {
        return number_format((float) $valor, 2, ',', '.');
    }
}
