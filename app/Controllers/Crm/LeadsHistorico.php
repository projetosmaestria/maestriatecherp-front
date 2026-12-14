<?php

namespace App\Controllers\Crm;

use App\Controllers\BaseController;
use App\Libraries\Exportacao;
use CodeIgniter\Exceptions\PageNotFoundException;

/**
 * CRM e BI > Histórico de leads — Aba CRM > Cadastro > 443 - Histórico de Leads do desktop
 * (TFRM_ConsultaAuditoriaLeads, u_consultaauditoriaclienteLead.pas): consulta das notas e do histórico automático de
 * todos os leads, pela API /crm_lead_historico. Só consulta (as notas são incluídas na tela do lead).
 *
 * Permissão: 443.01 Permitir (consultar e exportar). A visibilidade dos leads (191.11, 191.12 e a empresa da
 * estratégia) é aplicada pela API. "Abrir lead" (Detalhes do desktop) usa a 191.01.
 */
class LeadsHistorico extends BaseController
{
    public const AJUDA = 'saxweb-historico-de-leads-do-crm';
    private const PERMISSAO = '443.01';

    protected $context = [];
    protected $styles = ['/plugins/toastr/toastr.min.css'];
    protected $scripts = ['/plugins/toastr/toastr.min.js'];
    protected $scripts_m = [];
    protected $curl;

    public function __construct()
    {
        $this->context = [
            'pagetitle' => 'Histórico de leads',
            'controller' => service('router')->controllerName(),
            'method' => service('router')->methodName(),
            'ajuda' => self::AJUDA,
        ];
        helper(['url', 'Curl']);
        $this->curl = \Config\Services::curlrequest(curl_opts());
    }

    /** Sem a 443.01: aviso padrão e volta para a página anterior (ou para os módulos). */
    private function semPermissao()
    {
        if (has_permission(self::PERMISSAO)) {
            return null;
        }
        session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
        $anterior = url_anterior();
        return redirect()->to($anterior && strpos($anterior, 'crm/leads_historico') === false ? $anterior : base_url('modulos'));
    }

    public function index()
    {
        if ($negado = $this->semPermissao()) {
            return $negado;
        }
        $this->styles[] = '/plugins/datatables-checkboxes/css/dataTables.checkboxes.css';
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
        $this->scripts_m[] = '/dist/js/crm/leads_historico/index.js';
        $this->context['styles'] = $this->styles;
        $this->context['scripts'] = $this->scripts;
        $this->context['scripts_m'] = $this->scripts_m;
        return view('crm/leads_historico/index', $this->context);
    }

    /**
     * Exporta com os filtros e a ordem da listagem (443.01).
     * GET crm/leads_historico/exportar/{csv|xlsx|pdf}?texto=&usuario=&evento=&midia=&estrategia=&tipo=&contato_telefonico=
     *     &data_de=&data_ate=&ids=&avancado=&avancado_texto=&colunas=&ordem=&direcao= (e os nomes escolhidos: usuario_texto...).
     * XLSX e CSV seguem as colunas e a ordem da grid do usuário (com a mensagem inteira); o PDF mantém o layout do relatório.
     */
    public function exportar($formato = 'xlsx')
    {
        $formato = strtolower((string) $formato);
        if (!in_array($formato, ['csv', 'xlsx', 'pdf'], true)) {
            throw PageNotFoundException::forPageNotFound();
        }
        if ($negado = $this->semPermissao()) {
            return $negado;
        }

        $get = fn($n) => trim((string) $this->request->getGet($n));
        $filtros = $this->filtrosDaTela();
        $colunas = preg_match('/^[a-z_,]+$/', $get('colunas')) ? $get('colunas') : '';
        $ordem = preg_match('/^[a-z_]+$/', $get('ordem')) ? $get('ordem') : '';
        $direcao = $get('direcao') === 'asc' ? 'asc' : 'desc';

        $query = array_filter($filtros + ['colunas' => $colunas], fn($v) => $v !== '') + ['offset' => 0, 'limit' => -1];
        if ($ordem !== '') {
            $query['ordem'] = json_encode([['campo' => $ordem, 'ordem' => $direcao]]);
        }
        @set_time_limit(300);
        $resposta = $this->curl->request('GET', 'crm_lead_historico/', ['http_errors' => false, 'timeout' => 180, 'query' => $query]);
        $dados = json_decode((string) $resposta->getBody());
        if ($resposta->getStatusCode() === 403) {
            session()->setFlashdata('error_permissao', aviso_permissao(self::PERMISSAO));
            return redirect()->to(base_url('crm/leads_historico'));
        }
        if ($resposta->getStatusCode() === 422) {
            return $this->response->setStatusCode(422)->setBody(strip_tags($dados->message ?? 'Filtro avançado inválido.') . ' Volte, ajuste o filtro e exporte de novo.');
        }
        if ($resposta->getStatusCode() !== 200 || !isset($dados->data)) {
            return $this->response->setStatusCode(502)->setBody('Não foi possível gerar a exportação agora. Volte e tente novamente.');
        }

        $exportacao = new Exportacao($this->curl);
        $arquivo = 'crm-historico-leads-' . date('Ymd-Hi');
        $descricao = $this->descreverFiltros($filtros, $get('avancado_texto'));
        $titulo = 'Histórico de leads do CRM';

        if ($formato === 'pdf') {
            [$cols, $linhas] = $this->linhasDoPdf($dados->data);
            return $exportacao->pdf($arquivo, $titulo, $cols, $linhas, $descricao, 'landscape');
        }

        if ($colunas !== '') {
            $texto = fn($rotulo, $campo) => [[$rotulo, fn($r) => trim((string) ($r->$campo ?? '')), false]];
            $linhas = $exportacao->linhasDasColunas('crm_leads_historico', explode(',', $colunas), $dados->data, $colunasTexto, [
                'codigo' => fn($c) => [['Código', fn($r) => (int) $r->codigo, false]],
                'data_hora' => fn($c) => [['Data', fn($r) => self::data($r->data ?? null), false], ['Hora', fn($r) => (string) ($r->hora ?? ''), false]],
                'tipo_registro' => fn($c) => [[$c->rotulo, fn($r) => self::tipo($r), false]],
                'status_registro' => fn($c) => [[$c->rotulo, fn($r) => self::status($r), false]],
                'lead' => fn($c) => [['Cód. do lead', fn($r) => (int) ($r->lead_id ?? 0), false], ['Lead', fn($r) => trim((string) ($r->lead_nome ?? '')), false]],
                'fase' => fn($c) => $texto($c->rotulo, 'fase'),
                'mensagem' => fn($c) => $texto($c->rotulo, 'mensagem'),
            ]);
            if ($linhas) {
                return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, $colunasTexto, 'A2');
            }
        }

        [$cols, $linhasPdf] = $this->linhasDoPdf($dados->data, true);
        $linhas = array_merge([array_column($cols, 'titulo')], $linhasPdf);
        return $formato === 'csv' ? $exportacao->csv($arquivo, $linhas) : $exportacao->xlsx($arquivo, $titulo, $linhas, $descricao, [], 'A2');
    }

    /** Filtros da listagem vindos da URL (exportação), já validados. */
    private function filtrosDaTela(): array
    {
        $get = fn($n) => trim((string) $this->request->getGet($n));
        $numero = fn($n) => ctype_digit($get($n)) ? $get($n) : '';
        $data = fn($n) => preg_match('/^\d{4}-\d{2}-\d{2}$/', $get($n)) ? $get($n) : '';
        return [
            'texto' => $get('texto'),
            'usuario' => $numero('usuario'),
            'evento' => $numero('evento'),
            'midia' => $numero('midia'),
            'estrategia' => $numero('estrategia'),
            'lead' => $numero('lead'),
            'tipo' => in_array($get('tipo'), ['manual', 'automatico'], true) ? $get('tipo') : '',
            'contato_telefonico' => in_array($get('contato_telefonico'), ['S', 'N'], true) ? $get('contato_telefonico') : '',
            'data_de' => $data('data_de'),
            'data_ate' => $data('data_ate'),
            'ids' => preg_match('/^\d+(,\d+)*$/', $get('ids')) ? $get('ids') : '',
            'avancado' => $get('avancado'),
        ];
    }

    /** Colunas e linhas do relatório em PDF (e da planilha sem colunas escolhidas). */
    private function linhasDoPdf(array $registros, bool $planilha = false): array
    {
        $cols = [
            ['titulo' => 'Data e hora', 'largura' => '9%'],
            ['titulo' => 'Usuário', 'largura' => '10%'],
            ['titulo' => 'Origem', 'largura' => '7%'],
            ['titulo' => 'Situação / tipo', 'largura' => '10%'],
            ['titulo' => 'Lead', 'largura' => '16%'],
            ['titulo' => 'Evento / mídia', 'largura' => '12%'],
            ['titulo' => 'Mensagem', 'largura' => '36%'],
        ];
        $linhas = array_map(function ($r) use ($planilha) {
            $lead = trim((string) ($r->lead_nome ?? ''));
            $evento = trim((string) ($r->evento ?? ''));
            $midia = trim((string) ($r->midia ?? ''));
            $mensagem = trim((string) ($r->mensagem ?? ''));
            $quando = trim(self::data($r->data ?? null) . ' ' . (string) ($r->hora ?? ''));
            return [
                $quando,
                trim((string) ($r->usuario ?? '')),
                self::tipo($r),
                self::status($r),
                $planilha ? trim(($r->lead_id ?? '') . ' - ' . $lead, ' -') : ['texto' => $lead ?: '—', 'sub' => 'Lead nº ' . ($r->lead_id ?? '')],
                $planilha ? trim($evento . ' / ' . $midia, ' /') : ['texto' => $evento ?: '—', 'sub' => $midia],
                $planilha ? $mensagem : (mb_strlen($mensagem) > 600 ? mb_substr($mensagem, 0, 600) . '…' : $mensagem),
            ];
        }, $registros);
        return [$cols, $linhas];
    }

    private function descreverFiltros(array $f, string $avancadoTexto): string
    {
        $nome = fn($campo) => trim((string) $this->request->getGet($campo . '_texto')) ?: $f[$campo];
        $partes = [];
        if ($f['data_de'] !== '' || $f['data_ate'] !== '') {
            $partes[] = 'Registro: ' . trim(($f['data_de'] ? 'de ' . self::data($f['data_de']) : '') . ' ' . ($f['data_ate'] ? 'até ' . self::data($f['data_ate']) : ''));
        }
        foreach (['usuario' => 'Usuário', 'evento' => 'Evento', 'midia' => 'Mídia', 'estrategia' => 'Estratégia', 'lead' => 'Lead'] as $campo => $rotulo) {
            if ($f[$campo] !== '') $partes[] = $rotulo . ': ' . $nome($campo);
        }
        if ($f['tipo'] !== '') $partes[] = $f['tipo'] === 'manual' ? 'Só notas' : 'Só registros automáticos';
        if ($f['contato_telefonico'] !== '') $partes[] = 'Contato telefônico: ' . ($f['contato_telefonico'] === 'S' ? 'sim' : 'não');
        if ($f['ids'] !== '') $partes[] = 'Selecionados: ' . count(explode(',', $f['ids']));
        if ($f['texto'] !== '') $partes[] = 'Busca: "' . $f['texto'] . '"';
        if ($f['avancado'] !== '') $partes[] = 'Filtro avançado: ' . ($avancadoTexto !== '' ? $avancadoTexto : 'aplicado');
        return $partes ? implode(' · ', $partes) : 'Todo o histórico';
    }

    /** Origem do registro: nota incluída pelo usuário ou registro automático. */
    private static function tipo($r): string
    {
        return ($r->automatico ?? 'N') === 'S' ? 'Automático' : 'Nota';
    }

    /** Situação ou tipo escolhido com a nota; NOTA e HISTORICO (gravados sem escolha) ficam vazios: a coluna Origem já diz. */
    private static function status($r): string
    {
        $s = trim((string) ($r->status ?? ''));
        return in_array(strtoupper($s), ['NOTA', 'HISTORICO'], true) ? '' : $s;
    }

    private static function data($data): string
    {
        return $data && substr((string) $data, 0, 4) > '1900' ? date('d/m/Y', strtotime(substr((string) $data, 0, 10))) : '';
    }
}
