<?php

namespace App\Controllers\General;
use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;
use Dompdf\Dompdf;
use Dompdf\Options;
use PhpOffice\PhpSpreadsheet\Cell\DataType;
use PhpOffice\PhpSpreadsheet\Spreadsheet;
use PhpOffice\PhpSpreadsheet\Style\Fill;
use PhpOffice\PhpSpreadsheet\Writer\Xlsx;

class Providers extends BaseController
{
    protected $context = [];
    protected $styles = [];
    protected $scripts = [];
    protected $scripts_m = [];
    protected $curl;

    public function __construct() {
        $this->styles = [
            '/plugins/toastr/toastr.min.css'
        ];

        $this->scripts = [
            '/plugins/datatables/jquery.dataTables.min.js',
            '/plugins/datatables-bs4/js/dataTables.bootstrap4.min.js',
            '/plugins/datatables-responsive/js/dataTables.responsive.min.js',
            '/plugins/datatables-responsive/js/responsive.bootstrap4.min.js',
            '/plugins/datatables-buttons/js/dataTables.buttons.min.js',
            '/plugins/datatables-buttons/js/buttons.bootstrap4.min.js',
            '/plugins/jszip/jszip.min.js',
            '/plugins/pdfmake/vfs_fonts.js',
            '/plugins/datatables-buttons/js/buttons.html5.min.js',
            '/plugins/datatables-buttons/js/buttons.print.min.js',
            '/plugins/datatables-buttons/js/buttons.colVis.min.js',
            '/plugins/datatables-buttons/js/pdfmake.min.js',
            '/plugins/datatables-buttons/js/vfs_fonts.js',
            '/plugins/moment/moment.min.js',
            '/plugins/inputmask/jquery.inputmask.min.js',
            '/plugins/toastr/toastr.min.js'
        ];

        $this->scripts_m = [];

        $this->context = [
            'pagetitle' => "Fornecedores",
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'styles' => $this->styles,
            'scripts' => $this->scripts,
            'scripts_m' => $this->scripts_m
        ];

        helper(['url', 'Form', 'Curl', 'Params']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    // Parâmetros > Colaboradores > Configurar Permissões > Venda e Faturamento > Cadastros > 002 - Fornecedores
    private const PERMISSAO_CONSULTAR = '002.01';
    private const PERMISSAO_NOVO = '002.02';
    private const PERMISSAO_ALTERAR = '002.03';
    private const PERMISSAO_EXCLUIR = '002.04';
    private const PERMISSAO_RELATORIOS = '002.05';
    private const PERMISSAO_EXPORTACAO = '341.01'; // 341 - Exportação de dados - Fornecedores
    // "Visual. forn. tipo ...": a API também aplica esta regra na listagem e na consulta
    private const PERMISSOES_TIPO = [
        'D' => '002.12', 'I' => '002.13', 'O' => '002.14', 'M' => '002.15', 'E' => '002.15', 'F' => '002.15',
        'P' => '002.16', 'R' => '002.17', 'U' => '002.18',
    ];

    /**
     * Redireciona com a mensagem padrão de permissão quando o colaborador não tem o código informado.
     * Sem acesso à listagem, volta para a página anterior (ou para a escolha de módulos).
     */
    private function semPermissao(string $codigo)
    {
        if (has_permission($codigo)) {
            return null;
        }

        session()->setFlashdata('error_permissao', aviso_permissao($codigo));

        if ($codigo !== self::PERMISSAO_CONSULTAR && has_permission(self::PERMISSAO_CONSULTAR)) {
            return redirect()->to(base_url('general/providers'));
        }
        $anterior = previous_url();
        return redirect()->to($anterior && strpos($anterior, 'general/providers') === false ? $anterior : base_url('modulos'));
    }

    /** Ações e tipos de fornecedor liberados para o colaborador logado (usado pelas views). */
    private function permissoesTela(): array
    {
        $tipos = [];
        foreach (self::PERMISSOES_TIPO as $tipo => $codigo) {
            if (has_permission($codigo)) {
                $tipos[] = $tipo;
            }
        }

        return [
            'pode_excluir'    => has_permission(self::PERMISSAO_EXCLUIR),
            'tipos_visiveis'  => $tipos,
        ];
    }

    public function index() {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
        // Filtro avançado: escolha de campos e valores com busca (select2)
        $this->styles[] = '/plugins/select2/css/select2.min.css';
        $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
        $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
        $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
        $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
        $this->scripts_m[] ='/dist/js/general/providers/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['permissoes'] = $this->permissoesTela();
        return view('general/providers/index', $this->context);
    }

    public function create() {
        if ($negado = $this->semPermissao(self::PERMISSAO_NOVO)) {
            return $negado;
        }

        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/providers/create.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['estados'] = get_uf();
        return view('general/providers/form', $this->context);
    }

    public function edit($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_ALTERAR)) {
            return $negado;
        }

        $params = [];
        
        $client = $this->curl;
        $response = $client->request('GET', 'fornecedor/'.$id, ['form_params' => $params]);
        $code = $response->getStatusCode(); // 200
        $reason = $response->getReason(); // OK
        $body = $response->getBody();
        
        $body = json_decode($body);
        $this->context['fornecedor'] = $body;
        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/providers/edit.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        $this->context['estados'] = get_uf();
        return view('general/providers/form', $this->context);
    }

    public function view($id) {
        if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
            return $negado;
        }

        $this->scripts[] = '/plugins/bootstrap-switch/js/bootstrap-switch.min.js';
        $this->scripts_m[] = '/dist/js/general/providers/view.js';
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        $this->context['id'] = $id;
        $this->context['estados'] = get_uf();
        $this->context['permissoes'] = $this->permissoesTela();
        return view('general/providers/form', $this->context);
    }

    /**
     * Prévia do novo visual das telas, só para testes (pela rota automática):
     *   general/providers/nova, nova/create, nova/edit/:id e nova/view/:id.
     * Mesmos dados, JS, permissões e bloqueios da tela atual; muda só o CSS (dist/css/telas_nova.css, escopado em
     * body.tela-nova), a listagem usa a view index_nova.php (mesmos ids) e dist/js/general/providers/nova/previa.js
     * mantém a navegação dentro da prévia. A tela atual não muda.
     */
    public function nova($acao = null, $id = null)
    {
        $css = '/dist/css/telas_nova.css?' . @filemtime(FCPATH . 'dist/css/telas_nova.css');
        $js = '/dist/js/general/providers/nova/previa.js?' . @filemtime(FCPATH . 'dist/js/general/providers/nova/previa.js');

        if ($acao === null) {
            if ($negado = $this->semPermissao(self::PERMISSAO_CONSULTAR)) {
                return $negado;
            }
            $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
            $this->styles[] = '/plugins/select2/css/select2.min.css';
            $this->styles[] = '/plugins/select2-bootstrap4-theme/select2-bootstrap4.min.css';
            $this->styles[] = $css;
            $this->scripts[] = '/plugins/datatables-checkboxes/js/dataTables.checkboxes.min.js';
            $this->scripts[] = '/plugins/select2/js/select2.full.min.js';
            $this->scripts[] = '/plugins/select2/js/i18n/pt-BR.js';
            $this->scripts[] = $js;
            $this->scripts_m[] = '/dist/js/general/providers/index.js';
            $this->context['styles'] = $this->styles;
            $this->context['scripts'] = $this->scripts;
            $this->context['scripts_m'] = $this->scripts_m;
            $this->context['permissoes'] = $this->permissoesTela();
            return $this->decorarPrevia(view('general/providers/index_nova', $this->context), 'general/providers');
        }

        $acao = strtolower((string) $acao);
        if (!in_array($acao, ['create', 'edit', 'view'], true) || ($acao !== 'create' && !ctype_digit((string) $id))) {
            throw PageNotFoundException::forPageNotFound();
        }

        // O formulário (form.php) usa $method para o título e o modo de leitura
        $this->context['method'] = $acao;
        $this->styles[] = $css;
        $this->context['styles'] = $this->styles;
        $this->scripts[] = $js;
        $saida = $acao === 'create' ? $this->create() : $this->$acao($id);
        if (!is_string($saida)) {
            return $saida; // sem permissão: mesmo redirecionamento da tela atual
        }
        return $this->decorarPrevia($saida, 'general/providers' . ($acao === 'create' ? '/create' : "/{$acao}/{$id}"));
    }

    /** Marca a página com body.tela-nova e acrescenta a faixa "Prévia do novo visual" no topo do conteúdo. */
    private function decorarPrevia(string $html, string $voltar): string
    {
        $html = preg_replace('/<body class="/', '<body class="tela-nova ', $html, 1);
        $faixa = '<div class="tn-faixa-previa" role="note"><i class="fas fa-flask mr-1" aria-hidden="true"></i>'
            . 'Prévia do novo visual das telas · <a href="' . esc(base_url($voltar), 'attr') . '" data-sem-previa>Voltar para a tela atual</a></div>';
        return preg_replace_callback('/<div class="content-wrapper">/', fn($m) => $m[0] . $faixa, $html, 1);
    }

    private const ATIVIDADES = [
        'D' => 'Distribuidora', 'I' => 'Indústria', 'R' => 'Revendedora', 'P' => 'Prestadora de serviços', 'O' => 'O.N.G.',
        'M' => 'Órgão público municipal', 'E' => 'Órgão público estadual', 'F' => 'Órgão público federal', 'U' => 'Outro',
    ];
    private const REGIMES = ['N' => 'Normal', 'S' => 'Simples Nacional', 'SE' => 'Simples (excesso de sublimite)'];
    private const ORDENACOES = ['codigo', 'nome_exibicao', 'cnpj', 'cidade', 'telefone', 'ativ_empr', 'ativo'];

    /**
     * Exporta a lista de fornecedores com os mesmos filtros e ordem da listagem.
     * GET general/providers/exportar/{csv|xlsx|pdf}?texto=&ativo=&ativ_empr=&estado=&ordem=&direcao=
     *     &avancado=<JSON>&avancado_texto=&colunas=a,b,c (XLSX e CSV seguem as colunas da grid do usuário)
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        $negado = $formato === 'pdf'
            ? $this->semPermissao(self::PERMISSAO_RELATORIOS)
            : $this->semPermissao(self::PERMISSAO_EXPORTACAO);
        if ($negado) {
            return $negado;
        }

        $filtros = [
            'texto'     => trim((string) $this->request->getGet('texto')),
            'ativo'     => (string) ($this->request->getGet('ativo') ?? 'S'),
            'ativ_empr' => (string) $this->request->getGet('ativ_empr'),
            'estado'    => (string) $this->request->getGet('estado'),
            'avancado'  => trim((string) $this->request->getGet('avancado')),
            'avancado_texto' => trim((string) $this->request->getGet('avancado_texto')),
        ];
        // Ordem: os campos fixos ou uma das colunas escolhidas na grid (a API confere pelo catálogo)
        $colunas = preg_match('/^[a-z_,]+$/', (string) $this->request->getGet('colunas')) ? (string) $this->request->getGet('colunas') : '';
        $ordem = (string) $this->request->getGet('ordem');
        $ordem = in_array($ordem, self::ORDENACOES, true) || in_array($ordem, explode(',', $colunas), true) ? $ordem : 'nome_exibicao';
        $direcao = $this->request->getGet('direcao') === 'desc' ? 'desc' : 'asc';

        $resposta = $this->curl->request('GET', 'fornecedor/', [
            'http_errors' => false,
            'timeout' => 120,
            'query' => array_merge(array_filter(array_diff_key($filtros, ['avancado_texto' => 1]), fn($v) => $v !== ''), $colunas !== '' ? ['colunas' => $colunas] : [], [
                'ativo'  => $filtros['ativo'],
                'offset' => 0,
                'limit'  => -1,
                'ordem'  => json_encode([['campo' => $ordem, 'ordem' => $direcao]]),
            ]),
        ]);
        $dados = json_decode((string) $resposta->getBody());
        // Filtro avançado inválido: a API explica o problema
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)
                ->setBody('Não foi possível gerar a exportação de fornecedores agora. Volte e tente novamente.');
        }

        $fornecedores = $dados->data;
        $arquivo = 'fornecedores-' . date('Ymd-Hi');

        if ($formato === 'pdf') {
            return $this->exportarPdf($fornecedores, $filtros, $arquivo);
        }

        // Planilha e CSV com as colunas e a ordem que o usuário escolheu na grid
        if ($colunas !== '') {
            $exportacao = new Exportacao($this->curl);
            $linhas = $exportacao->linhasDasColunas('fornecedores', explode(',', $colunas), $fornecedores, $colunasTexto, [
                'fornecedor' => fn($c) => [
                    ['Nome fantasia', fn($f) => $this->textoValido($f->nome_fantasia ?? ''), false],
                    ['Razão social', fn($f) => trim((string) ($f->razao_social ?? '')), false],
                ],
                'cidade'     => fn($c) => [['Cidade', fn($f) => trim((string) ($f->cidade ?? '')), false], ['UF', fn($f) => trim((string) ($f->estado ?? '')), false]],
                'telefone'   => fn($c) => [[$c->rotulo, fn($f) => $this->telefoneValido($f->{$c->dado} ?? ''), true]],
                'atividade'  => fn($c) => [[$c->rotulo, fn($f) => self::ATIVIDADES[$f->ativ_empr ?? ''] ?? '', false]],
            ]);
            if ($linhas) {
                return $formato === 'csv'
                    ? $exportacao->csv($arquivo, $linhas)
                    : $exportacao->xlsx($arquivo, 'Fornecedores', $linhas, $this->descreverFiltros($filtros), $colunasTexto, 'C2');
            }
        }
        return $formato === 'csv'
            ? $this->exportarCsv($fornecedores, $arquivo)
            : $this->exportarXlsx($fornecedores, $filtros, $arquivo);
    }

    private function linhasExportacao(array $fornecedores): array
    {
        $linhas = [[
            'Código', 'Nome fantasia', 'Razão social', 'Pessoa', 'CNPJ/CPF', 'Inscrição estadual', 'Atividade', 'Regime tributário',
            'Telefone', 'Celular', 'E-mail', 'Logradouro', 'Número', 'Complemento', 'Bairro', 'Cidade', 'UF', 'CEP',
            'Situação', 'Data de cadastro',
        ]];

        foreach ($fornecedores as $f) {
            $linhas[] = [
                $f->codigo,
                $this->textoValido($f->nome_fantasia ?? ''),
                trim((string) ($f->razao_social ?? '')),
                ($f->fis_jur ?? '') === 'F' ? 'Física' : 'Jurídica',
                trim((string) ($f->cnpj ?? '')),
                trim((string) ($f->inscricao ?? '')),
                self::ATIVIDADES[$f->ativ_empr ?? ''] ?? '',
                self::REGIMES[$f->regime_tribut ?? ''] ?? '',
                $this->telefoneValido($f->telefone ?? ''),
                $this->telefoneValido($f->celular ?? ''),
                trim((string) ($f->email ?? '')),
                trim((string) ($f->endereco ?? '')),
                trim((string) ($f->numero ?? '')),
                trim((string) ($f->complemento ?? '')),
                trim((string) ($f->bairro ?? '')),
                trim((string) ($f->cidade ?? '')),
                trim((string) ($f->estado ?? '')),
                trim((string) ($f->cep ?? '')),
                ($f->ativo ?? '') === 'S' ? 'Ativo' : 'Inativo',
                !empty($f->data_cadastro) ? date('d/m/Y', strtotime($f->data_cadastro)) : '',
            ];
        }
        return $linhas;
    }

    private function exportarCsv(array $fornecedores, string $arquivo)
    {
        $saida = fopen('php://temp', 'r+');
        fwrite($saida, "\xEF\xBB\xBF"); // BOM: o Excel abre os acentos corretamente
        foreach ($this->linhasExportacao($fornecedores) as $linha) {
            fputcsv($saida, $linha, ';');
        }
        rewind($saida);
        $conteudo = stream_get_contents($saida);
        fclose($saida);

        return $this->response->download($arquivo . '.csv', $conteudo)->setContentType('text/csv; charset=UTF-8');
    }

    private function exportarXlsx(array $fornecedores, array $filtros, string $arquivo)
    {
        $planilha = new Spreadsheet();
        $planilha->getProperties()->setTitle('Fornecedores')->setDescription('Filtros: ' . $this->descreverFiltros($filtros));
        $aba = $planilha->getActiveSheet()->setTitle('Fornecedores');

        $linhas = $this->linhasExportacao($fornecedores);
        $colunasTexto = [5, 6, 9, 10, 13, 18]; // CNPJ, IE, telefones, número e CEP ficam como texto (sem perder zeros)
        foreach ($linhas as $i => $linha) {
            foreach ($linha as $j => $valor) {
                $celula = [$j + 1, $i + 1];
                if ($i > 0 && in_array($j + 1, $colunasTexto, true)) {
                    $aba->setCellValueExplicit($celula, (string) $valor, DataType::TYPE_STRING);
                } else {
                    $aba->setCellValue($celula, $valor);
                }
            }
        }

        $ultimaColuna = $aba->getHighestColumn();
        $aba->getStyle("A1:{$ultimaColuna}1")->getFont()->setBold(true)->getColor()->setRGB('FFFFFF');
        $aba->getStyle("A1:{$ultimaColuna}1")->getFill()->setFillType(Fill::FILL_SOLID)->getStartColor()->setRGB('3D5170');
        $aba->setAutoFilter("A1:{$ultimaColuna}" . count($linhas));
        $aba->freezePane('C2');
        foreach (range(1, count($linhas[0])) as $coluna) {
            $aba->getColumnDimensionByColumn($coluna)->setAutoSize(true);
        }

        $saida = fopen('php://temp', 'r+');
        (new Xlsx($planilha))->save($saida);
        rewind($saida);
        $conteudo = stream_get_contents($saida);
        fclose($saida);

        return $this->response->download($arquivo . '.xlsx', $conteudo)
            ->setContentType('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
    }

    private function exportarPdf(array $fornecedores, array $filtros, string $arquivo)
    {
        $empresa = $this->empresaRelatorio();
        $html = view('general/providers/relatorio_pdf', [
            'empresa'      => $empresa,
            'logo'         => $empresa ? $this->logoEmpresa($empresa->codigo) : null,
            'fornecedores' => $fornecedores,
            'filtros'      => $this->descreverFiltros($filtros),
            'atividades'   => self::ATIVIDADES,
            'mostrarAtividade' => $filtros['ativ_empr'] === '', // com filtro de atividade a informação se repete em todas as linhas
            'usuario'      => session()->get('user_data')['nome'] ?? '',
            'emissao'      => date('d/m/Y H:i'),
        ]);

        $opcoes = new Options();
        $opcoes->set('defaultFont', 'DejaVu Sans');
        $opcoes->set('isRemoteEnabled', false);
        $pdf = new Dompdf($opcoes);
        $pdf->loadHtml($html, 'UTF-8');
        $pdf->setPaper('A4', 'landscape');
        $pdf->render();

        $canvas = $pdf->getCanvas();
        $fonte = $pdf->getFontMetrics()->getFont('DejaVu Sans');
        $canvas->page_text($canvas->get_width() - 120, $canvas->get_height() - 24, 'Página {PAGE_NUM} de {PAGE_COUNT}', $fonte, 7, [0.42, 0.45, 0.5]);

        return $this->response->setContentType('application/pdf')
            ->setHeader('Content-Disposition', 'inline; filename="' . $arquivo . '.pdf"')
            ->setBody($pdf->output());
    }

    // Empresa do cabeçalho: a primeira empresa ativa do usuário (matriz para supervisores)
    private function empresaRelatorio()
    {
        $resposta = $this->curl->request('GET', 'empresa/', [
            'http_errors' => false,
            'query' => ['situacao' => 'A', 'limit' => 1, 'offset' => 0, 'ordem' => json_encode([['campo' => 'codigo', 'ordem' => 'asc']])],
        ]);
        $dados = json_decode((string) $resposta->getBody());
        return $dados->data[0] ?? null;
    }

    // Logo gravada pelo SAX desktop; BMP é convertido para PNG porque o Dompdf não exibe BMP
    private function logoEmpresa($codigo): ?string
    {
        $resposta = $this->curl->request('GET', 'empresa/' . $codigo . '/logo', ['http_errors' => false]);
        if ($resposta->getStatusCode() !== 200) {
            return null;
        }
        $logo = json_decode((string) $resposta->getBody());
        if (empty($logo->base64) || empty($logo->mime)) {
            return null;
        }

        if ($logo->mime === 'image/bmp' && function_exists('imagecreatefrombmp')) {
            $arquivoTemp = tempnam(sys_get_temp_dir(), 'logo');
            file_put_contents($arquivoTemp, base64_decode($logo->base64));
            $imagem = @imagecreatefrombmp($arquivoTemp);
            unlink($arquivoTemp);
            if (!$imagem) {
                return null;
            }
            ob_start();
            imagepng($imagem);
            $png = ob_get_clean();
            imagedestroy($imagem);
            return 'data:image/png;base64,' . base64_encode($png);
        }

        return in_array($logo->mime, ['image/jpeg', 'image/png', 'image/gif'], true)
            ? 'data:' . $logo->mime . ';base64,' . $logo->base64
            : null;
    }

    private function descreverFiltros(array $filtros): string
    {
        $partes = [['S' => 'Ativos', 'N' => 'Inativos'][$filtros['ativo']] ?? 'Ativos e inativos'];
        if ($filtros['ativ_empr'] !== '') {
            $partes[] = self::ATIVIDADES[$filtros['ativ_empr']] ?? $filtros['ativ_empr'];
        }
        if ($filtros['estado'] !== '') {
            $partes[] = 'UF ' . $filtros['estado'];
        }
        if ($filtros['texto'] !== '') {
            $partes[] = 'Busca: "' . $filtros['texto'] . '"';
        }
        if (($filtros['avancado'] ?? '') !== '') {
            $partes[] = 'Filtro avançado: ' . mb_strimwidth($filtros['avancado_texto'] !== '' ? $filtros['avancado_texto'] : 'sim', 0, 400, '…');
        }
        return implode(' · ', $partes);
    }

    // Fantasia preenchida só com símbolos (ex.: "********") é tratada como vazia
    private function textoValido($texto): string
    {
        $texto = trim((string) $texto);
        return preg_match('/[\p{L}\p{N}]/u', $texto) ? $texto : '';
    }

    // Telefones só com a máscara ou zerados, como "(  )    -" e "(00)0000-0000", não são exportados
    private function telefoneValido($telefone): string
    {
        $digitos = preg_replace('/\D/', '', (string) $telefone);
        return strlen($digitos) >= 10 && !preg_match('/^0+$/', substr($digitos, 2)) ? trim((string) $telefone) : '';
    }
}
