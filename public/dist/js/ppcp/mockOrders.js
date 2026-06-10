// Dados mockados de pedidos para simulacao de importacao de componentes.
(function() {
    // Funcao auxiliar para construir nos de produtos
    const n = (code, name, unit, qty, desc = '', ops = [], children = []) => ({
      code,
      level: code.split('.').length - 1,
      name,
      unit,
      qty,
      description: desc,
      operations: ops,
      children,
      expanded: true,
      opsExpanded: true,
    });

    // Funcao auxiliar para construir nos de operacoes
    const op = (seq, name, time = '', resource = '') => ({ seq, name, time, resource });

    window.MOCK_ORDERS = [
      {
        id: 'PED-2024-001',
        cliente: 'Construtora Horizonte Ltda',
        data: '15/01/2024',
        status: 'Em andamento',
        produtos: [
          {
            codigo: 'CS-060',
            nome: 'Casa Padrão 60m²',
            unidade: 'un',
            descricao: 'Residência unifamiliar padrão popular',
            tree: [
              n('1', 'Casa Padrão 60m²', 'un', '', 'Residência unifamiliar padrão popular', [], [
                n('1.1', 'Fundação', 'un', '1', '', [op('10', 'Locação da obra', '4', 'Topógrafo'), op('20', 'Escavação mecanizada', '8', 'Retroescavadeira')], [
                  n('1.1.1', 'Escavação', 'm³', '15'),
                  n('1.1.2', 'Concreto ciclópico fck15', 'm³', '8'),
                  n('1.1.3', 'Impermeabilização Vedacit', 'm²', '40'),
                ]),
                n('1.2', 'Estrutura', 'un', '1', '', [op('10', 'Montagem de fôrmas', '16', 'Carpinteiro'), op('20', 'Concretagem', '8', 'Betoneira')], [
                  n('1.2.1', 'Pilares de concreto', 'un', '12', '', [], [
                    n('1.2.1.1', 'Concreto fck25', 'm³', '0.8'),
                    n('1.2.1.2', 'Aço CA-50 10mm', 'kg', '120'),
                    n('1.2.1.3', 'Fôrma de madeira', 'm²', '15'),
                  ]),
                  n('1.2.2', 'Vigas de concreto', 'un', '8', '', [], [
                    n('1.2.2.1', 'Concreto fck25', 'm³', '2.4'),
                    n('1.2.2.2', 'Aço CA-50 12.5mm', 'kg', '280'),
                  ]),
                  n('1.2.3', 'Laje nervurada', 'm²', '60', '', [], [
                    n('1.2.3.1', 'Concreto fck20', 'm³', '7.5'),
                    n('1.2.3.2', 'Aço CA-60 5mm', 'kg', '95'),
                    n('1.2.3.3', 'EPS Tavela 30cm', 'un', '480'),
                  ]),
                ]),
                n('1.3', 'Alvenaria', 'm²', '80', '', [op('10', 'Assentamento de blocos', '32', 'Pedreiro')], [
                  n('1.3.1', 'Bloco cerâmico 14x19x29', 'un', '800'),
                  n('1.3.2', 'Argamassa de assentamento', 'kg', '400'),
                  n('1.3.3', 'Vergas pré-moldadas', 'un', '18'),
                ]),
                n('1.4', 'Cobertura', 'un', '1', '', [op('10', 'Montagem do madeiramento', '16', 'Carpinteiro'), op('20', 'Assentamento das telhas', '12', 'Telhador')], [
                  n('1.4.1', 'Telha cerâmica romana', 'un', '500'),
                  n('1.4.2', 'Madeiramento pinus tratado', 'm²', '75'),
                  n('1.4.3', 'Cumeeira cerâmica', 'un', '20'),
                ]),
                n('1.5', 'Instalações elétricas', 'un', '1', 'Projeto padrão 5 cômodos', [op('10', 'Passagem de eletrodutos', '8', 'Eletricista'), op('20', 'Fiação e quadro', '16', 'Eletricista')], [
                  n('1.5.1', 'Eletroduto corrugado 3/4"', 'm', '120'),
                  n('1.5.2', 'Cabo flexível 2.5mm', 'm', '200'),
                  n('1.5.3', 'Quadro de distribuição 12 disjuntores', 'un', '1'),
                ]),
                n('1.6', 'Instalações hidráulicas', 'un', '1', '', [op('10', 'Instalação hidráulica', '12', 'Encanador')], [
                  n('1.6.1', 'Tubo PVC 25mm', 'm', '60'),
                  n('1.6.2', 'Tubo PVC 50mm', 'm', '30'),
                  n('1.6.3', 'Caixa d\'água 1000L', 'un', '1'),
                ]),
              ]),
            ],
            headers: { code: 'Código', name: 'Nome', unit: 'Unidade', qty: 'Qtd', description: 'Descrição' },
          },
          {
            codigo: 'GA-025',
            nome: 'Garagem 25m²',
            unidade: 'un',
            descricao: 'Garagem simples para 1 veículo',
            tree: [
              n('1', 'Garagem 25m²', 'un', '', 'Garagem simples para 1 veículo', [], [
                n('1.1', 'Fundação', 'un', '1', '', [op('10', 'Escavação manual', '4', 'Servente')], [
                  n('1.1.1', 'Concreto simples fck15', 'm³', '3'),
                  n('1.1.2', 'Brita nº 1', 'm³', '1'),
                ]),
                n('1.2', 'Estrutura metálica', 'un', '1', '', [op('10', 'Montagem da estrutura', '8', 'Serralheiro')], [
                  n('1.2.1', 'Pilar metálico 100x100', 'un', '4'),
                  n('1.2.2', 'Viga metálica W150', 'm', '20'),
                  n('1.2.3', 'Parafusos estruturais', 'kg', '8'),
                ]),
                n('1.3', 'Cobertura', 'un', '1', '', [op('10', 'Instalação da cobertura', '6', 'Telhador')], [
                  n('1.3.1', 'Telha trapezoidal galvanizada', 'm²', '30'),
                  n('1.3.2', 'Calha galvanizada', 'm', '10'),
                ]),
              ]),
            ],
            headers: { code: 'Código', name: 'Nome', unit: 'Unidade', qty: 'Qtd', description: 'Descrição' },
          },
        ],
      },
      {
        id: 'PED-2024-002',
        cliente: 'Metalúrgica Centro Sul S.A.',
        data: '03/02/2024',
        status: 'Aguardando aprovação',
        produtos: [
          {
            codigo: 'EM-A',
            nome: 'Estrutura Metálica Tipo A',
            unidade: 'un',
            descricao: 'Galpão industrial vão livre 20m',
            tree: [
              n('1', 'Estrutura Metálica Tipo A', 'un', '', 'Galpão industrial vão livre 20m', [], [
                n('1.1', 'Pilares principais', 'un', '10', '', [op('10', 'Corte e furação', '20', 'Plasma CNC'), op('20', 'Solda estrutural', '40', 'Soldador')], [
                  n('1.1.1', 'Perfil W 200x100', 'm', '60'),
                  n('1.1.2', 'Chapa de base 300x300x20mm', 'un', '10'),
                  n('1.1.3', 'Chumbador M20', 'un', '40'),
                ]),
                n('1.2', 'Tesouras de cobertura', 'un', '5', '', [op('10', 'Fabricação tesoura', '60', 'Soldador'), op('20', 'Pintura anticorrosiva', '20', 'Pintor')], [
                  n('1.2.1', 'Banzo superior W150', 'm', '50'),
                  n('1.2.2', 'Banzo inferior W150', 'm', '50'),
                  n('1.2.3', 'Diagonais tubo 60x60', 'm', '80'),
                  n('1.2.4', 'Nós de conexão chapas 12mm', 'un', '30'),
                ]),
                n('1.3', 'Terças e travamentos', 'un', '1', '', [op('10', 'Montagem terças', '16', 'Montador')], [
                  n('1.3.1', 'Terça Z 200x75', 'm', '120'),
                  n('1.3.2', 'Contraventamento diagonal', 'm', '40'),
                  n('1.3.3', 'Parafuso M12 c/ porca', 'un', '200'),
                ]),
                n('1.4', 'Tratamento superficial', 'un', '1', '', [op('10', 'Jateamento granalha', '12', 'Jateador'), op('20', 'Pintura epóxi', '16', 'Pintor')], [
                  n('1.4.1', 'Tinta epóxi primer', 'L', '40'),
                  n('1.4.2', 'Tinta esmalte acabamento', 'L', '30'),
                ]),
              ]),
            ],
            headers: { code: 'Código', name: 'Nome', unit: 'Unidade', qty: 'Qtd', description: 'Descrição' },
          },
          {
            codigo: 'CI-IND',
            nome: 'Cobertura Industrial',
            unidade: 'm²',
            descricao: 'Sistema de cobertura com telha sanduíche',
            tree: [
              n('1', 'Cobertura Industrial', 'm²', '', 'Sistema de cobertura com telha sanduíche', [], [
                n('1.1', 'Telha sanduíche 75mm', 'm²', '1', '', [op('10', 'Instalação telha', '0.5', 'Telhador')], [
                  n('1.1.1', 'Chapa externa aço galvanizado', 'm²', '1'),
                  n('1.1.2', 'Poliuretano expandido', 'kg', '4'),
                  n('1.1.3', 'Chapa interna galvanizada', 'm²', '1'),
                ]),
                n('1.2', 'Calha e rufos', 'm', '0.25', '', [op('10', 'Instalação calhas', '0.3', 'Telhador')], [
                  n('1.2.1', 'Calha aço inox 200mm', 'm', '0.25'),
                  n('1.2.2', 'Rufo capa galvanizado', 'm', '0.15'),
                ]),
                n('1.3', 'Fixações', 'un', '6', '', [], [
                  n('1.3.1', 'Parafuso autobrocante 5,5x32', 'un', '4'),
                  n('1.3.2', 'Parafuso estrutural M8', 'un', '2'),
                ]),
              ]),
            ],
            headers: { code: 'Código', name: 'Nome', unit: 'Unidade', qty: 'Qtd', description: 'Descrição' },
          },
        ],
      },
      {
        id: 'PED-2024-003',
        cliente: 'Madeireira Pinheiro & Filhos',
        data: '22/02/2024',
        status: 'Em produção',
        produtos: [
          {
            codigo: 'PT-080',
            nome: 'Porta Interna 80×210cm',
            unidade: 'un',
            descricao: 'Porta interna semi-oca com guarnição',
            tree: [
              n('1', 'Porta Interna 80×210cm', 'un', '', 'Porta interna semi-oca com guarnição', [op('10', 'Corte e usinagem', '2', 'CNC'), op('20', 'Montagem e colagem', '1.5', 'Marceneiro'), op('30', 'Lixamento e pintura', '1', 'Pintor')], [
                n('1.1', 'Folha de porta', 'un', '1', '', [], [
                  n('1.1.1', 'Chapa MDF 40mm cru 80x210', 'un', '2'),
                  n('1.1.2', 'Sarrafo pinus 3x7cm', 'm', '6'),
                  n('1.1.3', 'Miolo colmeia papelão', 'm²', '1.5'),
                  n('1.1.4', 'Cola PVA branca', 'L', '0.5'),
                ]),
                n('1.2', 'Batente', 'un', '1', '', [], [
                  n('1.2.1', 'Madeira eucalipto beneficiada 14x4cm', 'm', '5.6'),
                  n('1.2.2', 'Parafuso chipboard 3,5x40', 'un', '12'),
                ]),
                n('1.3', 'Guarnição', 'jg', '1', '', [], [
                  n('1.3.1', 'Guarnição pinus 7cm', 'm', '11.2'),
                  n('1.3.2', 'Prego sem cabeça 15x15', 'un', '40'),
                ]),
                n('1.4', 'Ferragens', 'jg', '1', '', [], [
                  n('1.4.1', 'Dobradiça 3" inox', 'un', '3'),
                  n('1.4.2', 'Fechadura roseta cromada', 'un', '1'),
                  n('1.4.3', 'Parafuso M4x30 inox', 'un', '12'),
                ]),
              ]),
            ],
            headers: { code: 'Código', name: 'Nome', unit: 'Unidade', qty: 'Qtd', description: 'Descrição' },
          },
          {
            codigo: 'JV-120',
            nome: 'Janela Veneziana 120×100cm',
            unidade: 'un',
            descricao: 'Janela veneziana em madeira maciça',
            tree: [
              n('1', 'Janela Veneziana 120×100cm', 'un', '', 'Janela veneziana em madeira maciça', [op('10', 'Corte e fresagem', '3', 'CNC'), op('20', 'Montagem', '2', 'Marceneiro')], [
                n('1.1', 'Marco', 'un', '1', '', [], [
                  n('1.1.1', 'Madeira cumaru 7x5cm', 'm', '4.8'),
                  n('1.1.2', 'Parafuso chipboard 5x60', 'un', '16'),
                ]),
                n('1.2', 'Folhas venezianas', 'un', '2', '', [], [
                  n('1.2.1', 'Lâminas teca 10x1cm', 'm', '48'),
                  n('1.2.2', 'Fio de nylon 3mm', 'm', '4'),
                  n('1.2.3', 'Eixo giratório 6mm', 'un', '24'),
                ]),
                n('1.3', 'Ferragens', 'jg', '1', '', [], [
                  n('1.3.1', 'Dobradiça piano 180cm', 'un', '2'),
                  n('1.3.2', 'Fecho espagnoleto', 'un', '1'),
                ]),
              ]),
            ],
            headers: { code: 'Código', name: 'Nome', unit: 'Unidade', qty: 'Qtd', description: 'Descrição' },
          },
          {
            codigo: 'ES-03',
            nome: 'Escada Caracol 3m',
            unidade: 'un',
            descricao: 'Escada caracol em madeira maciça D=1,2m',
            tree: [
              n('1', 'Escada Caracol 3m', 'un', '', 'Escada caracol em madeira maciça D=1,2m', [op('10', 'Torneamento coluna', '8', 'Torno')], [
                n('1.1', 'Coluna central', 'un', '1', '', [], [
                  n('1.1.1', 'Madeira imbuia torneada Ø150mm', 'm', '3'),
                  n('1.1.2', 'Flange base 200mm', 'un', '1'),
                ]),
                n('1.2', 'Degraus', 'un', '14', '', [op('10', 'Fresagem degraus', '14', 'CNC')], [
                  n('1.2.1', 'Madeira teca 5cm', 'un', '14'),
                  n('1.2.2', 'Parafuso M10 c/ porca', 'un', '28'),
                ]),
                n('1.3', 'Corrimão', 'un', '1', '', [], [
                  n('1.3.1', 'Madeira imbuia curvada 4x4cm', 'm', '5.5'),
                  n('1.3.2', 'Suporte espiral', 'un', '14'),
                ]),
              ]),
            ],
            headers: { code: 'Código', name: 'Nome', unit: 'Unidade', qty: 'Qtd', description: 'Descrição' },
          },
        ],
      },
      {
        id: 'PED-2024-004',
        cliente: 'Construtora Evolução S.A.',
        data: '10/03/2024',
        status: 'Concluído',
        produtos: [
          {
            codigo: 'CS-090',
            nome: 'Casa Médio Padrão 90m²',
            unidade: 'un',
            descricao: 'Residência unifamiliar 3 quartos',
            tree: [
              n('1', 'Casa Médio Padrão 90m²', 'un', '', 'Residência unifamiliar 3 quartos', [], [
                n('1.1', 'Fundação corrida', 'un', '1', '', [op('10', 'Locação topográfica', '4', 'Topógrafo'), op('20', 'Escavação e concretagem', '16', 'Retroescavadeira')], [
                  n('1.1.1', 'Concreto fck20', 'm³', '12'),
                  n('1.1.2', 'Aço CA-50 10mm', 'kg', '180'),
                  n('1.1.3', 'Brita nº 1', 'm³', '5'),
                ]),
                n('1.2', 'Superestrutura', 'un', '1', '', [op('10', 'Fôrmas e armação', '40', 'Carpinteiro'), op('20', 'Concretagem', '16', 'Betoneira')], [
                  n('1.2.1', 'Pilares 15x20cm', 'un', '16', '', [], [
                    n('1.2.1.1', 'Concreto fck25', 'm³', '1.2'),
                    n('1.2.1.2', 'Aço CA-50 12,5mm', 'kg', '200'),
                  ]),
                  n('1.2.2', 'Vigas baldrame', 'un', '10', '', [], [
                    n('1.2.2.1', 'Concreto fck25', 'm³', '3.6'),
                    n('1.2.2.2', 'Aço CA-50 12,5mm', 'kg', '350'),
                  ]),
                  n('1.2.3', 'Laje pré-moldada', 'm²', '90', '', [], [
                    n('1.2.3.1', 'Lajota cerâmica H12', 'un', '720'),
                    n('1.2.3.2', 'Nervura concreto fck20', 'm³', '9'),
                    n('1.2.3.3', 'Aço CA-60 5mm', 'kg', '130'),
                  ]),
                ]),
                n('1.3', 'Alvenaria bloco cerâmico', 'm²', '120', '', [op('10', 'Assentamento', '48', 'Pedreiro')], [
                  n('1.3.1', 'Bloco cerâmico 19x19x29', 'un', '1200'),
                  n('1.3.2', 'Argamassa traço 1:3', 'kg', '600'),
                ]),
                n('1.4', 'Revestimentos', 'un', '1', '', [op('10', 'Chapisco e emboço', '24', 'Pedreiro'), op('20', 'Reboco e acabamento', '32', 'Pedreiro')], [
                  n('1.4.1', 'Chapisco traço 1:3', 'kg', '200'),
                  n('1.4.2', 'Argamassa industrializada', 'sc', '80'),
                  n('1.4.3', 'Cerâmica piso 60x60', 'm²', '90'),
                  n('1.4.4', 'Cerâmica parede 30x60', 'm²', '60'),
                ]),
              ]),
            ],
            headers: { code: 'Código', name: 'Nome', unit: 'Unidade', qty: 'Qtd', description: 'Descrição' },
          },
          {
            codigo: 'PG-4x4',
            nome: 'Pergolado 4×4m',
            unidade: 'un',
            descricao: 'Pergolado de madeira tratada com telha cerâmica',
            tree: [
              n('1', 'Pergolado 4×4m', 'un', '', 'Pergolado de madeira tratada com telha cerâmica', [op('10', 'Montagem estrutura', '12', 'Carpinteiro')], [
                n('1.1', 'Pilares', 'un', '4', '', [], [
                  n('1.1.1', 'Madeira cumaru 10x10cm', 'm', '12'),
                  n('1.1.2', 'Chumbador M16', 'un', '8'),
                  n('1.1.3', 'Base metálica', 'un', '4'),
                ]),
                n('1.2', 'Vigas e caibros', 'un', '1', '', [], [
                  n('1.2.1', 'Viga cumaru 10x15cm', 'm', '16'),
                  n('1.2.2', 'Caibro cumaru 5x10cm', 'm', '40'),
                  n('1.2.3', 'Prego galvanizado 4"', 'kg', '2'),
                ]),
                n('1.3', 'Cobertura', 'un', '1', '', [op('10', 'Assentamento telhas', '6', 'Telhador')], [
                  n('1.3.1', 'Telha colonial cerâmica', 'un', '180'),
                  n('1.3.2', 'Ripas 2,5x5cm', 'm', '45'),
                ]),
              ]),
            ],
            headers: { code: 'Código', name: 'Nome', unit: 'Unidade', qty: 'Qtd', description: 'Descrição' },
          },
        ],
      },
      {
        id: 'PED-2024-005',
        cliente: 'Indústria Montanari & Cia',
        data: '18/03/2024',
        status: 'Em andamento',
        produtos: [
          {
            codigo: 'CE-A',
            nome: 'Cadeira Ergonômica Mod. A',
            unidade: 'un',
            descricao: 'Cadeira de escritório ergonômica com encosto lombar',
            tree: [
              n('1', 'Cadeira Ergonômica Mod. A', 'un', '', 'Cadeira de escritório ergonômica com encosto lombar', [], [
                n('1.1', 'Assento', 'un', '1', '', [op('10', 'Corte espuma', '0.3', 'Cortadeira'), op('20', 'Costura revestimento', '0.5', 'Costureira')], [
                  n('1.1.1', 'Espuma HR45 5cm', 'un', '1'),
                  n('1.1.2', 'Tecido mesh cinza', 'm²', '0.5'),
                  n('1.1.3', 'Plástico base assento', 'un', '1'),
                ]),
                n('1.2', 'Encosto', 'un', '1', '', [op('10', 'Injeção plástico', '0.5', 'Injetora')], [
                  n('1.2.1', 'Estrutura encosto polipropileno', 'un', '1'),
                  n('1.2.2', 'Tela mesh tensionada', 'm²', '0.3'),
                  n('1.2.3', 'Apoio lombar ajustável', 'un', '1'),
                ]),
                n('1.3', 'Mecanismo regulagem', 'un', '1', '', [], [
                  n('1.3.1', 'Pistão a gás classe 4', 'un', '1'),
                  n('1.3.2', 'Mecanismo basculante', 'un', '1'),
                  n('1.3.3', 'Parafuso M8 inox', 'un', '8'),
                ]),
                n('1.4', 'Base giratória', 'un', '1', '', [], [
                  n('1.4.1', 'Estrela nylon reforçado 5 pontas', 'un', '1'),
                  n('1.4.2', 'Rodízio PU dupla rotação', 'un', '5'),
                ]),
                n('1.5', 'Apoio de braço', 'un', '2', '', [], [
                  n('1.5.1', 'Braço PP ajustável 3D', 'un', '2'),
                  n('1.5.2', 'Almofada PU antiestático', 'un', '2'),
                ]),
              ]),
            ],
            headers: { code: 'Código', name: 'Nome', unit: 'Unidade', qty: 'Qtd', description: 'Descrição' },
          },
          {
            codigo: 'MT-180',
            nome: 'Mesa de Trabalho 180×80cm',
            unidade: 'un',
            descricao: 'Mesa escritório em MDF com calha de passagem',
            tree: [
              n('1', 'Mesa de Trabalho 180×80cm', 'un', '', 'Mesa escritório em MDF com calha de passagem', [op('10', 'Corte CNC painéis', '1', 'CNC'), op('20', 'Montagem e colagem', '2', 'Marceneiro'), op('30', 'Revestimento e acabamento', '1', 'Acabador')], [
                n('1.1', 'Tampo principal', 'un', '1', '', [], [
                  n('1.1.1', 'Painel MDF 18mm BP branco 180x80', 'un', '1'),
                  n('1.1.2', 'Fita de borda PVC 2mm', 'm', '5.2'),
                ]),
                n('1.2', 'Estrutura de suporte', 'un', '1', '', [], [
                  n('1.2.1', 'Painel lateral MDF 18mm 72x80', 'un', '2'),
                  n('1.2.2', 'Travessa inferior MDF 18mm', 'un', '1'),
                  n('1.2.3', 'Parafuso MDF M4x30', 'un', '20'),
                  n('1.2.4', 'Conector minifix 15mm', 'un', '12'),
                ]),
                n('1.3', 'Gavetas', 'un', '3', '', [], [
                  n('1.3.1', 'Caixa gaveta MDF 12mm', 'un', '3'),
                  n('1.3.2', 'Corrediça telescópica 450mm', 'jg', '3'),
                  n('1.3.3', 'Puxador alumínio 128mm', 'un', '3'),
                ]),
                n('1.4', 'Calha passagem cabos', 'un', '1', '', [], [
                  n('1.4.1', 'Calha alumínio 1m', 'un', '1'),
                  n('1.4.2', 'Tampa plástica', 'un', '1'),
                ]),
              ]),
            ],
            headers: { code: 'Código', name: 'Nome', unit: 'Unidade', qty: 'Qtd', description: 'Descrição' },
          },
        ],
      },
    ];
})();
