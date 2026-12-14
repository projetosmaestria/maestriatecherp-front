<?php

namespace App\Controllers\Accounting;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * Contábil > Relatório diário (SAX desktop: CONTABIL/forms_relatorio/u_relDiarioContabil.pas e relatorioLivroDiario.fr3):
 * o livro diário, com todos os lançamentos do período em ordem de data (conta a débito, conta a crédito, histórico e
 * valor). Só leitura: a tela consulta a API (/contabil_diario) pelo JS, uma página por vez, e a exportação sai daqui com
 * todos os lançamentos dos filtros: o PDF no formato do livro do desktop ("Diário geral", com o número do livro, o
 * período e o transporte de uma folha para a outra), o XLSX e o CSV.
 *
 * Permissão: 165.01 (165 - Relatório Diário > Visualizar), a única do item no desktop; a API confere de novo.
 */
class Journal extends BaseController
{
    protected $curl;

    // Parâmetros > Colaboradores > Configurar Permissões > Contábil e Escrita > Contábil > 165 - Relatório Diário > Visualizar
    private const PERMISSAO = '165.01';
    private const TELA = 'accounting/journal';
    // Lançamentos por arquivo: o PDF fica pesado acima disso; planilha e CSV vão até o limite da API
    private const LIMITE_PDF = 20000;
    private const LIMITE_PLANILHA = 100000;

    /*
     * Paginação do PDF: o Dompdf não diz em que folha cai cada linha, e o transporte ("a transportar" no pé da folha e
     * "de transporte" no alto da seguinte, como o livro do desktop) precisa disso. Por isso as folhas são montadas aqui:
     * o histórico sai quebrado em linhas de até HISTORICO_LARGURA caracteres (cabe na coluna de 147pt mesmo em
     * maiúsculas; palavra sem espaço é cortada em PALAVRA_MAXIMA, senão a tabela passaria da margem), o nome das contas
     * numa linha só, e cada folha recebe lançamentos até a altura disponível, em pontos (A4 retrato com as margens e o
     * cabeçalho do livro, com folga). Medido no PDF gerado (DejaVu Sans 7pt): o Dompdf não deixa a linha menor que a
     * altura da fonte (10,75pt por linha do histórico, qualquer que seja o line-height) e cada lançamento tem 4,6pt de
     * espaçamento e no mínimo duas linhas (código e nome da conta).
     */
    private const HISTORICO_LARGURA = 30;
    private const PALAVRA_MAXIMA = 22;
    private const NOME_CONTA_LARGURA = 23;
    private const ALTURA_LINHA = 10.75;
    private const ALTURA_RESPIRO = 4.6;
    private const ALTURA_DISPONIVEL = 640.0;
    private const ALTURA_AVISO = 11.0;

    public function __construct()
    {
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    public function index()
    {
        if (!has_permission(self::PERMISSAO)) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            $anterior = url_anterior();
            return redirect()->to($anterior && strpos($anterior, self::TELA) === false ? $anterior : base_url('modulos'));
        }
        return view('accounting/journal/index', [
            'pagetitle' => 'Relatório diário',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => ['/plugins/toastr/toastr.min.css'],
            'scripts' => [
                '/plugins/datatables/jquery.dataTables.min.js',
                '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
                '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
                '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
                '/plugins/toastr/toastr.min.js',
            ],
            'scripts_m' => ['/dist/js/accounting/journal/index.js'],
        ]);
    }

    /** Filtros da tela, já conferidos no formato; a API confere de novo (e responde 422 com a lista). */
    private function lerFiltros(): array
    {
        $g = fn($nome) => trim((string) $this->request->getGet($nome));
        $data = fn($nome) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $g($nome)) ? $g($nome) : '';
        return [
            'filial'       => preg_match('/^\d+$/', $g('filial')) ? $g('filial') : '',
            'competencia'  => preg_match('/^\d{4}-\d{2}$/', $g('competencia')) ? $g('competencia') : '',
            'data_inicial' => $data('data_inicial'),
            'data_final'   => $data('data_final'),
            'conta'        => preg_match('/^\d+$/', $g('conta')) ? $g('conta') : '',
            'conta_texto'  => mb_substr($g('conta_texto'), 0, 200),
            'texto'        => mb_substr($g('texto'), 0, 100),
            'livro'        => preg_match('/^\d{1,6}$/', $g('livro')) && (int) $g('livro') > 0 ? (string) (int) $g('livro') : '',
        ];
    }

    private static function data($iso): string
    {
        return $iso ? implode('/', array_reverse(explode('-', substr((string) $iso, 0, 10)))) : '';
    }

    private static function valor($v): string
    {
        return number_format((float) $v, 2, ',', '.');
    }

    private static function cnpj(string $cnpj): string
    {
        $d = preg_replace('/\D/', '', $cnpj);
        return strlen($d) === 14 ? vsprintf('%s.%s.%s/%s-%s', [substr($d, 0, 2), substr($d, 2, 3), substr($d, 5, 3), substr($d, 8, 4), substr($d, 12, 2)]) : $cnpj;
    }

    /**
     * Exporta o diário com os filtros da tela: todos os lançamentos.
     * GET accounting/journal/exportar/{csv|xlsx|pdf}?filial=&competencia=&data_inicial=&data_final=&conta=&texto=&livro=
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = sem_permissao(self::PERMISSAO)) {
            return $negado;
        }

        $f = $this->lerFiltros();
        $resposta = $this->curl->request('GET', 'contabil_diario/completo', [
            'http_errors' => false,
            'timeout' => 600,
            'query' => array_filter([
                'filial' => $f['filial'], 'competencia' => $f['competencia'], 'data_inicial' => $f['data_inicial'], 'data_final' => $f['data_final'],
                'conta' => $f['conta'], 'texto' => $f['texto'],
            ], fn($v) => $v !== '') + ['limite' => $formato === 'pdf' ? self::LIMITE_PDF : self::LIMITE_PLANILHA],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        if (in_array($resposta->getStatusCode(), [403, 422], true)) {
            return $this->response->setStatusCode($resposta->getStatusCode())
                ->setBody(strip_tags(str_replace('<br>', ' ', $dados->message ?? 'Filtros inválidos.')) . ' Volte, ajuste os filtros e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar o relatório diário agora. Volte e tente novamente.');
        }

        $arquivo = 'diario-contabil-' . date('Ymd-Hi');
        $exportacao = new Exportacao($this->curl);

        if ($formato === 'pdf') {
            // Muitos lançamentos: o dompdf precisa de mais memória e tempo que o padrão
            ini_set('memory_limit', '1024M');
            set_time_limit(600);
            $html = view('accounting/journal/livro_pdf', [
                'folhas' => $this->folhas($dados, $f),
                'titulo' => 'Diário geral',
            ]);
            $usuario = session()->get('user_data')['nome'] ?? '';
            $rodape = 'Maestria ERP · Diário geral · emitido em ' . date('d/m/Y H:i') . ($usuario !== '' ? ' por ' . $usuario : '');
            return $exportacao->pdfHtml($arquivo, $html, 'portrait', mb_strimwidth($rodape, 0, 110, '…'));
        }

        $linhas = [['Empresa', 'Data', 'Competência', 'Lote', 'Lançamento', 'Débito (reduzido)', 'Débito (código contábil)', 'Débito',
            'Crédito (reduzido)', 'Crédito (código contábil)', 'Crédito', 'Histórico', 'Documento', 'Valor', 'Competência encerrada']];
        foreach ($dados->data as $l) {
            $linhas[] = [
                $l->filial . ($l->empresa_nome !== '' ? ' - ' . $l->empresa_nome : ''), self::data($l->data_lancamento), (string) $l->competencia,
                (int) $l->lote, (int) $l->numero,
                (int) $l->debito->codigo, (string) $l->debito->cod_contabil, (string) $l->debito->nome,
                (int) $l->credito->codigo, (string) $l->credito->cod_contabil, (string) $l->credito->nome,
                (string) $l->historico, (string) $l->documento, (float) $l->valor, $l->aberta ? 'Não' : 'Sim',
            ];
        }
        return $formato === 'csv'
            ? $exportacao->csv($arquivo, $linhas)
            : $exportacao->xlsx($arquivo, 'Diário contábil', $linhas, $this->descreverFiltros($f, $dados), [3, 7, 10, 13], 'C2');
    }

    /** Linhas do histórico quebradas como no PDF (mais o documento, quando houver). */
    private static function linhasHistorico($l): array
    {
        $texto = preg_replace('/\s+/u', ' ', trim((string) $l->historico));
        $linhas = $texto === '' ? ['—'] : explode("\n", self::quebrar($texto, self::HISTORICO_LARGURA, self::PALAVRA_MAXIMA));
        if (trim((string) $l->documento) !== '') {
            $linhas[] = 'Doc. ' . mb_strimwidth(trim((string) $l->documento), 0, self::HISTORICO_LARGURA - 5, '…');
        }
        return $linhas;
    }

    /** wordwrap com caracteres multibyte (acentos), cortando as palavras maiores que $palavraMaxima. */
    private static function quebrar(string $texto, int $largura, int $palavraMaxima): string
    {
        $saida = [];
        $atual = '';
        foreach (explode(' ', $texto) as $palavra) {
            while (mb_strlen($palavra) > $palavraMaxima) {
                if ($atual !== '') {
                    $saida[] = $atual;
                    $atual = '';
                }
                $saida[] = mb_substr($palavra, 0, $palavraMaxima);
                $palavra = mb_substr($palavra, $palavraMaxima);
            }
            if ($atual === '') {
                $atual = $palavra;
            } elseif (mb_strlen($atual) + 1 + mb_strlen($palavra) <= $largura) {
                $atual .= ' ' . $palavra;
            } else {
                $saida[] = $atual;
                $atual = $palavra;
            }
        }
        if ($atual !== '') {
            $saida[] = $atual;
        }
        return implode("\n", $saida);
    }

    /**
     * Folhas do livro: cada empresa começa numa folha nova, com o cabeçalho dela; cada folha recebe os lançamentos que
     * cabem nela, com "de transporte" (a soma até a folha anterior) no alto e "a transportar" (a soma até ela) no pé, e
     * a última folha da empresa termina com o total do período.
     */
    private function folhas(object $dados, array $f): array
    {
        $empresas = [];
        foreach ($dados->empresas ?? [] as $e) {
            $empresas[(int) $e->filial] = $e;
        }
        $porEmpresa = [];
        foreach ($dados->data as $l) {
            $porEmpresa[(int) $l->filial][] = $l;
        }

        $restricoes = [];
        if ($f['conta'] !== '') {
            $conta = $dados->conta ?? null;
            $restricoes[] = 'com a conta ' . ($conta ? trim($conta->cod_contabil . ' ' . $conta->nome) : ($f['conta_texto'] !== '' ? $f['conta_texto'] : $f['conta']));
        }
        if ($f['texto'] !== '') {
            $restricoes[] = 'da busca "' . $f['texto'] . '"';
        }
        $filtro = $restricoes ? 'Somente os lançamentos ' . implode(' e ', $restricoes) . '.' : '';

        $folhas = [];
        if (!$porEmpresa) {
            $filial = (int) ($f['filial'] !== '' ? $f['filial'] : 0);
            $folhas[] = $this->folha($empresas[$filial] ?? null, $filial, $dados, $f, $filtro, 0, [], null, null, ['quantidade' => 0, 'soma' => 0.0], 0);
            return $folhas;
        }
        foreach ($porEmpresa as $filial => $lancamentos) {
            $abertos = count(array_filter($lancamentos, fn($l) => !empty($l->aberta)));
            $somaEmpresa = 0;
            foreach ($lancamentos as $l) {
                $somaEmpresa += (int) round((float) $l->valor * 100);
            }
            $avisos = ($filtro !== '' ? 1 : 0) + ($abertos ? 1 : 0);
            $disponivel = self::ALTURA_DISPONIVEL - $avisos * self::ALTURA_AVISO;

            $acumulado = 0;
            $grupo = [];
            $altura = 0.0;
            $paginas = [];
            foreach ($lancamentos as $l) {
                $historico = self::linhasHistorico($l);
                $h = self::ALTURA_RESPIRO + max(2, count($historico)) * self::ALTURA_LINHA;
                if ($grupo && $altura + $h > $disponivel) {
                    $paginas[] = $grupo;
                    $grupo = [];
                    $altura = 0.0;
                }
                $grupo[] = ['l' => $l, 'historico' => $historico];
                $altura += $h;
            }
            $paginas[] = $grupo;

            $ultima = count($paginas) - 1;
            foreach ($paginas as $i => $grupo) {
                $deTransporte = $i > 0 ? $acumulado : null;
                foreach ($grupo as $item) {
                    $acumulado += (int) round((float) $item['l']->valor * 100);
                }
                $folhas[] = $this->folha($empresas[$filial] ?? null, $filial, $dados, $f, $filtro, $abertos, $grupo,
                    $deTransporte === null ? null : $deTransporte / 100,
                    $i < $ultima ? $acumulado / 100 : null,
                    $i === $ultima ? ['quantidade' => count($lancamentos), 'soma' => $somaEmpresa / 100] : null,
                    $i + 1);
            }
        }
        return $folhas;
    }

    private function folha($empresa, int $filial, object $dados, array $f, string $filtro, int $abertos, array $itens, ?float $deTransporte,
        ?float $aTransportar, ?array $total, int $numero): array
    {
        $nome = $empresa ? ($empresa->razao_social !== '' ? $empresa->razao_social : $empresa->nome) : ($filial ? 'Empresa ' . $filial : 'Empresa');
        return [
            'empresa' => $nome,
            'cnpj' => $empresa && $empresa->cnpj !== '' ? self::cnpj($empresa->cnpj) : '',
            'filial' => $filial,
            'livro' => $f['livro'],
            'periodo' => (string) ($dados->periodo_texto ?? ''),
            'filtro' => $filtro,
            'abertos' => $abertos,
            'nova_empresa' => $numero <= 1,
            'linhas' => array_map(fn($item) => [
                'data' => self::data($item['l']->data_lancamento),
                'lote' => (int) $item['l']->lote,
                'numero' => (int) $item['l']->numero,
                'debito' => $item['l']->debito,
                'credito' => $item['l']->credito,
                'historico' => $item['historico'],
                'valor' => self::valor($item['l']->valor),
            ], $itens),
            'de_transporte' => $deTransporte === null ? null : self::valor($deTransporte),
            'a_transportar' => $aTransportar === null ? null : self::valor($aTransportar),
            'total' => $total ? ['quantidade' => $total['quantidade'], 'soma' => self::valor($total['soma'])] : null,
            'largura_nome' => self::NOME_CONTA_LARGURA,
        ];
    }

    private function descreverFiltros(array $f, object $dados): string
    {
        $empresa = $dados->empresa ?? null;
        $partes = ['Empresa: ' . ($empresa ? $empresa->filial . ($empresa->nome !== '' ? ' - ' . $empresa->nome : '') : 'todas as liberadas')];
        $partes[] = $dados->periodo_texto ?? '';
        if ($f['conta'] !== '') {
            $conta = $dados->conta ?? null;
            $partes[] = 'Conta: ' . ($conta ? trim($conta->cod_contabil . ' ' . $conta->nome) : ($f['conta_texto'] !== '' ? $f['conta_texto'] : $f['conta']));
        }
        if ($f['texto'] !== '') {
            $partes[] = 'Busca: "' . $f['texto'] . '"';
        }
        $partes[] = number_format((int) $dados->total, 0, ',', '.') . ((int) $dados->total === 1 ? ' lançamento' : ' lançamentos');
        $partes[] = 'Total ' . self::valor($dados->soma);
        if ((int) ($dados->abertos ?? 0) > 0) {
            $partes[] = number_format((int) $dados->abertos, 0, ',', '.') . ' de competência ainda não encerrada';
        }
        return implode(' · ', $partes);
    }
}
