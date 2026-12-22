package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.oficina.OficinaDTOs.*;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.*;
import guinacar.guinacarautomotive.repository.*;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OficinaServiceTest {

    @Mock private OficinaVeiculoRepository veiculoRepository;
    @Mock private OficinaServicoCatalogoRepository servicoRepository;
    @Mock private OrdemServicoRepository osRepository;
    @Mock private UsuarioRepository usuarioRepository;
    @Mock private ProdutoRepository produtoRepository;
    @Mock private CaixaSessaoRepository caixaSessaoRepository;
    @Mock private PedidoRepository pedidoRepository;
    @Mock private PdvAuditLogRepository pdvAuditLogRepository;
    @Mock private PasswordEncoder passwordEncoder;
    @Mock private CpfValidator cpfValidator;
    private final CnpjValidator cnpjValidator = new CnpjValidator();

    private OficinaService oficinaService;

    private Usuario cliente;
    private Usuario mecanico;
    private Usuario operador;
    private OficinaVeiculo veiculo;
    private Produto pastilha;

    @BeforeEach
    void setup() {
        oficinaService = new OficinaService(
                veiculoRepository, servicoRepository, osRepository,
                usuarioRepository, produtoRepository,
                caixaSessaoRepository, pedidoRepository, pdvAuditLogRepository,
                passwordEncoder, cpfValidator, cnpjValidator
        );

        cliente = new Usuario();
        cliente.setId(10L);
        cliente.setNome("Carlos Motorista");
        cliente.setEmail("carlos@teste.com");
        cliente.setTelefone("11999998888");
        cliente.setRole(Role.USER);

        mecanico = new Usuario();
        mecanico.setId(20L);
        mecanico.setNome("João Mecânico");
        mecanico.setCargo("Mecânico Chefe");
        mecanico.setRole(Role.FUNCIONARIO);
        mecanico.setMecanico(true);
        mecanico.setComissaoMecanicoPct(new BigDecimal("30.00"));

        operador = new Usuario();
        operador.setId(1L);
        operador.setNome("Admin GuinaCar");
        operador.setRole(Role.ADMIN);

        veiculo = new OficinaVeiculo();
        veiculo.setId(100L);
        veiculo.setCliente(cliente);
        veiculo.setPlaca("ABC1D23");
        veiculo.setMontadora("Chevrolet");
        veiculo.setModelo("Onix");
        veiculo.setCarroceria(CarroceriaVeiculo.HATCH);
        veiculo.setCor("PRATA");
        veiculo.setAnoModelo(2022);
        veiculo.setKmAtual(45000);

        pastilha = new Produto();
        pastilha.setId(500L);
        pastilha.setSlug("pastilha-freio-onix");
        pastilha.setSku("PF-ONIX-01");
        pastilha.setName("Pastilha de Freio Dianteira Bosch");
        pastilha.setPrice(new BigDecimal("180.00"));
        pastilha.setStock(5);
    }

    @Test
    @DisplayName("Carroceria: infere corretamente Hatch, Sedan, SUV, Picape, Van e Esportivo pelo modelo")
    void deveInferirCarroceriaPorModelo() {
        assertEquals(CarroceriaVeiculo.HATCH, OficinaService.inferirCarroceriaPorModelo("Onix"));
        assertEquals(CarroceriaVeiculo.SEDAN, OficinaService.inferirCarroceriaPorModelo("Corolla"));
        assertEquals(CarroceriaVeiculo.SUV, OficinaService.inferirCarroceriaPorModelo("Compass"));
        assertEquals(CarroceriaVeiculo.PICAPE, OficinaService.inferirCarroceriaPorModelo("Hilux"));
        assertEquals(CarroceriaVeiculo.VAN, OficinaService.inferirCarroceriaPorModelo("Fiorino"));
        assertEquals(CarroceriaVeiculo.ESPORTIVO, OficinaService.inferirCarroceriaPorModelo("Camaro"));
    }

    @Test
    @DisplayName("OS: orçamento calcula totais sem baixar estoque; aprovação baixa estoque e cancelamento estorna")
    void fluxoCompletoReservaEEstornoDeEstoque() {
        when(veiculoRepository.findById(100L)).thenReturn(Optional.of(veiculo));
        when(usuarioRepository.findById(10L)).thenReturn(Optional.of(cliente));
        when(usuarioRepository.findById(20L)).thenReturn(Optional.of(mecanico));
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(operador));
        when(produtoRepository.findById(500L)).thenReturn(Optional.of(pastilha));
        when(osRepository.findMaxId()).thenReturn(0L);
        when(osRepository.save(any(OrdemServico.class))).thenAnswer(inv -> {
            OrdemServico o = inv.getArgument(0);
            if (o.getId() == null) o.setId(1L);
            return o;
        });

        // 1. Cria em modo ORCAMENTO (2 pastilhas x 180 = 360 + 1 serviço 140 - desconto 20 = 480)
        OrdemServicoRequest req = new OrdemServicoRequest(
                100L, 10L, 20L, "ORCAMENTO", 46000, "1/2",
                "Chiado ao frear", null, null, null, 90, new BigDecimal("20.00"),
                List.of(
                        new OsItemRequest(null, "PECA_ESTOQUE", 500L, null, null, null, new BigDecimal("2"), null, null, null, null),
                        new OsItemRequest(null, "SERVICO", null, null, null, "Troca de Pastilhas", BigDecimal.ONE, new BigDecimal("140.00"), null, 20L, null)
                )
        );

        OrdemServicoDetalheDTO criada = oficinaService.criarOrdem(req, 1L);
        assertEquals(new BigDecimal("360.00"), criada.subtotalPecas());
        assertEquals(new BigDecimal("140.00"), criada.subtotalServicos());
        assertEquals(new BigDecimal("480.00"), criada.total());
        assertFalse(criada.estoqueBaixado(), "Orçamento ainda não deve baixar estoque");
        assertEquals(5, pastilha.getStock(), "Estoque deve permanecer 5 enquanto for orçamento");

        // Prepara entidade salva para as transições de status
        OrdemServico osEntity = new OrdemServico();
        osEntity.setId(1L);
        osEntity.setNumeroOs(criada.numeroOs());
        osEntity.setVeiculo(veiculo);
        osEntity.setCliente(cliente);
        osEntity.setMecanico(mecanico);
        osEntity.setStatus(StatusOrdemServico.ORCAMENTO);
        osEntity.setSubtotalPecas(new BigDecimal("360.00"));
        osEntity.setSubtotalServicos(new BigDecimal("140.00"));
        osEntity.setDesconto(new BigDecimal("20.00"));
        osEntity.setTotal(new BigDecimal("480.00"));

        OrdemServicoItem itemPeca = new OrdemServicoItem();
        itemPeca.setTipo(TipoItemOrdemServico.PECA_ESTOQUE);
        itemPeca.setProdutoId(500L);
        itemPeca.setDescricao(pastilha.getName());
        itemPeca.setQuantidade(new BigDecimal("2"));
        itemPeca.setValorUnitario(new BigDecimal("180.00"));
        itemPeca.setValorTotal(new BigDecimal("360.00"));
        itemPeca.setEstoqueBaixadoQtd(0);
        osEntity.adicionarItem(itemPeca);

        when(osRepository.findDetailedById(1L)).thenReturn(Optional.of(osEntity));

        // 2. Aprova e inicia execução -> baixa 2 unidades do estoque (5 -> 3)
        OrdemServicoDetalheDTO emExec = oficinaService.alterarStatus(1L, new AlterarStatusOsRequest("EM_EXECUCAO", null), 1L);
        assertTrue(emExec.estoqueBaixado(), "Ao iniciar execução, estoque deve ser reservado/baixado");
        assertEquals(3, pastilha.getStock(), "Estoque deveria cair de 5 para 3");
        assertEquals(2, itemPeca.getEstoqueBaixadoQtd());

        // 3. Cancela OS -> estorna 2 unidades de volta ao estoque (3 -> 5)
        OrdemServicoDetalheDTO cancelada = oficinaService.alterarStatus(1L, new AlterarStatusOsRequest("CANCELADA", "Cliente desistiu"), 1L);
        assertEquals("CANCELADA", cancelada.status());
        assertFalse(cancelada.estoqueBaixado());
        assertEquals(5, pastilha.getStock(), "Cancelamento deve estornar as 2 unidades ao estoque");
        assertEquals(0, itemPeca.getEstoqueBaixadoQtd());
    }

    @Test
    @DisplayName("OS: bloqueia aprovação se não houver estoque suficiente da peça")
    void deveBloquearAprovacaoSemEstoqueSuficiente() {
        pastilha.setStock(1);
        OrdemServico os = new OrdemServico();
        os.setId(2L);
        os.setNumeroOs("OS-2026-0002");
        os.setVeiculo(veiculo);
        os.setCliente(cliente);
        os.setStatus(StatusOrdemServico.ORCAMENTO);

        OrdemServicoItem item = new OrdemServicoItem();
        item.setTipo(TipoItemOrdemServico.PECA_ESTOQUE);
        item.setProdutoId(500L);
        item.setDescricao(pastilha.getName());
        item.setQuantidade(new BigDecimal("3"));
        item.setEstoqueBaixadoQtd(0);
        os.adicionarItem(item);

        when(osRepository.findDetailedById(2L)).thenReturn(Optional.of(os));
        when(produtoRepository.findById(500L)).thenReturn(Optional.of(pastilha));
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(operador));

        RegraNegocioException ex = assertThrows(RegraNegocioException.class,
                () -> oficinaService.alterarStatus(2L, new AlterarStatusOsRequest("APROVADA", null), 1L));
        assertTrue(ex.getMessage().contains("Estoque insuficiente"));
        assertEquals(1, pastilha.getStock());
    }

    @Test
    @DisplayName("Pagamento Dual + Comissão: envia OS ao PDV e recebe no caixa aberto sem baixar estoque duas vezes")
    void deveEnviarEReceberOsNoPdvSemDuplaBaixaECalcularComissao() {
        OrdemServico os = new OrdemServico();
        os.setId(3L);
        os.setNumeroOs("OS-2026-0003");
        os.setVeiculo(veiculo);
        os.setCliente(cliente);
        os.setMecanico(mecanico);
        os.setStatus(StatusOrdemServico.EM_EXECUCAO);
        os.setSubtotalPecas(new BigDecimal("180.00"));
        os.setSubtotalServicos(new BigDecimal("200.00"));
        os.setDesconto(BigDecimal.ZERO);
        os.setTotal(new BigDecimal("380.00"));
        os.setEstoqueBaixado(true);

        OrdemServicoItem pecaItem = new OrdemServicoItem();
        pecaItem.setId(11L);
        pecaItem.setTipo(TipoItemOrdemServico.PECA_ESTOQUE);
        pecaItem.setProdutoId(500L);
        pecaItem.setDescricao(pastilha.getName());
        pecaItem.setQuantidade(BigDecimal.ONE);
        pecaItem.setValorUnitario(new BigDecimal("180.00"));
        pecaItem.setValorTotal(new BigDecimal("180.00"));
        pecaItem.setEstoqueBaixadoQtd(1); // já baixada ao entrar em execução!
        os.adicionarItem(pecaItem);

        OrdemServicoItem servItem = new OrdemServicoItem();
        servItem.setId(12L);
        servItem.setTipo(TipoItemOrdemServico.SERVICO);
        servItem.setDescricao("Revisão Completa de Freios");
        servItem.setQuantidade(BigDecimal.ONE);
        servItem.setValorUnitario(new BigDecimal("200.00"));
        servItem.setValorTotal(new BigDecimal("200.00"));
        servItem.setMecanicoExecutor(mecanico);
        os.adicionarItem(servItem);

        CaixaSessao caixaAberto = new CaixaSessao();
        caixaAberto.setId(9L);
        caixaAberto.setTerminalCodigo("PDV-01");
        caixaAberto.setOperador(operador);
        caixaAberto.setStatus(StatusCaixa.ABERTO);

        when(osRepository.findDetailedById(3L)).thenReturn(Optional.of(os));
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(operador));
        when(caixaSessaoRepository.findFirstByOperadorIdAndStatusOrderByAbertoEmDesc(1L, StatusCaixa.ABERTO))
                .thenReturn(Optional.of(caixaAberto));
        when(pedidoRepository.save(any(Pedido.class))).thenAnswer(inv -> {
            Pedido p = inv.getArgument(0);
            p.setId(77L);
            return p;
        });
        when(osRepository.save(any(OrdemServico.class))).thenAnswer(inv -> inv.getArgument(0));

        // 0. Enquanto ainda estiver EM_EXECUCAO (serviço não terminado), bloqueia pagamento na oficina e envio ao PDV
        assertThrows(RegraNegocioException.class, () -> oficinaService.enviarParaPdv(3L, 1L),
                "Não deve enviar ao PDV enquanto o serviço não estiver PRONTO_RETIRADA");
        assertThrows(RegraNegocioException.class,
                () -> oficinaService.finalizarEReceberNaOs(3L, new ReceberOsRequest("PIX", 1, null, null, null), 1L),
                "Não deve permitir pagamento antes de o serviço estar PRONTO_RETIRADA");

        // Mecânico finaliza o serviço e marca como Pronto para Retirada
        oficinaService.alterarStatus(3L, new AlterarStatusOsRequest("PRONTO_RETIRADA", "Serviço concluído e testado"), 1L);
        assertEquals(StatusOrdemServico.PRONTO_RETIRADA, os.getStatus());

        // 1. Envia ao PDV (agora liberado!)
        OrdemServicoDetalheDTO enviada = oficinaService.enviarParaPdv(3L, 1L);
        assertEquals("ENVIADO_PDV", enviada.statusPagamento());
        assertEquals("PRONTO_RETIRADA", enviada.status());

        // 2. Recebe no PDV via PIX
        OrdemServicoDetalheDTO paga = oficinaService.receberOsNoPdv(3L, new ReceberOsRequest("PIX", 1, null, null, null), 1L);
        assertEquals("CONCLUIDA", paga.status());
        assertEquals("PAGO", paga.statusPagamento());
        assertEquals(77L, paga.pedidoPdvId());
        assertEquals(new BigDecimal("380.00"), caixaAberto.getTotalVendasPix());
        assertEquals(1, caixaAberto.getQuantidadeVendas());
        // Produto não deve ter sido buscado nem baixado novamente
        verify(produtoRepository, never()).save(any());

        // 3. Relatório calcula comissão de 30% sobre R$ 200,00 de mão de obra = R$ 60,00
        when(osRepository.findPeriodo(any(), any())).thenReturn(List.of(os));
        OficinaRelatorioDTO rel = oficinaService.obterRelatorio(LocalDate.now(), LocalDate.now(), null, null);
        assertEquals(new BigDecimal("380.00"), rel.faturamentoTotal());
        assertEquals(new BigDecimal("60.00"), rel.totalComissoes());
        assertEquals(1, rel.mecanicos().size());
        assertEquals(new BigDecimal("60.00"), rel.mecanicos().get(0).valorComissao());
    }

    @Test
    @DisplayName("Cadastro rápido na oficina: cria cliente PF só com Nome + WhatsApp sem inventar e-mail ou CPF fictício")
    void deveCadastrarClienteRapidoSemCpfOuEmail() {
        when(passwordEncoder.encode(anyString())).thenReturn("$2a$10$hashGerado");
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(inv -> {
            Usuario u = inv.getArgument(0);
            u.setId(55L);
            return u;
        });

        ClienteResumoOficinaDTO res = oficinaService.cadastrarClienteRapido(
                new ClienteRapidoOficinaRequest("José da Silva", "(11) 98888-7777", null, null)
        );

        assertEquals(55L, res.id());
        assertEquals("José da Silva", res.nome());
        assertEquals("11988887777", res.telefone());
        assertEquals("PF", res.tipoPessoa());
        assertNull(res.cpf(), "Não deve gerar CPF aleatório quando o cliente não informar CPF");
        assertNull(res.email(), "Não deve gerar e-mail fictício @oficina.guinacar.com.br quando o cliente não informar e-mail");
        assertFalse(res.jaExistia());
        verify(usuarioRepository, times(1)).save(any(Usuario.class));
    }

    @Test
    @DisplayName("Cadastro rápido na oficina: cadastra cliente Empresa (CNPJ) validando dígitos verificadores e reaproveita se já existir")
    void deveCadastrarClienteRapidoPessoaJuridicaCnpj() {
        when(passwordEncoder.encode(anyString())).thenReturn("$2a$10$hashGerado");
        when(usuarioRepository.findByCnpj("24642205000139")).thenReturn(Optional.empty());
        when(usuarioRepository.save(any(Usuario.class))).thenAnswer(inv -> {
            Usuario u = inv.getArgument(0);
            u.setId(88L);
            return u;
        });

        ClienteResumoOficinaDTO criado = oficinaService.cadastrarClienteRapido(
                new ClienteRapidoOficinaRequest(
                        "Frota Express",
                        "(11) 97777-6666",
                        null,
                        null,
                        "PJ",
                        "24.642.205/0001-39",
                        "Frota Express Transportes LTDA",
                        "ISENTO"
                )
        );

        assertEquals(88L, criado.id());
        assertEquals("PJ", criado.tipoPessoa());
        assertEquals("24642205000139", criado.cnpj());
        assertEquals("Frota Express Transportes LTDA", criado.razaoSocial());
        assertNull(criado.cpf());
        assertNull(criado.email());
        assertFalse(criado.jaExistia());

        // Rejeita CNPJ com dígitos verificadores inválidos
        assertThrows(RegraNegocioException.class, () -> oficinaService.cadastrarClienteRapido(
                new ClienteRapidoOficinaRequest("Empresa Inválida", null, null, null, "PJ", "12.345.678/0001-00", null, null)
        ));
    }

    @Test
    @DisplayName("Link Público da OS: cliente aprova orçamento online pelo token, muda para APROVADA e reserva peças")
    void deveAprovarOrcamentoOnlinePeloLinkPublico() {
        String token = "a1b2c3d4e5f60718293a4b5c6d7e8f90";
        OrdemServico os = new OrdemServico();
        os.setId(9L);
        os.setNumeroOs("OS-2026-0009");
        os.setTokenPublico(token);
        os.setVeiculo(veiculo);
        os.setCliente(cliente);
        os.setMecanico(mecanico);
        os.setStatus(StatusOrdemServico.ORCAMENTO);
        os.setTotal(new BigDecimal("180.00"));

        OrdemServicoItem item = new OrdemServicoItem();
        item.setTipo(TipoItemOrdemServico.PECA_ESTOQUE);
        item.setProdutoId(500L);
        item.setDescricao(pastilha.getName());
        item.setQuantidade(BigDecimal.ONE);
        item.setValorUnitario(new BigDecimal("180.00"));
        item.setValorTotal(new BigDecimal("180.00"));
        item.setEstoqueBaixadoQtd(0);
        os.adicionarItem(item);

        when(osRepository.findDetailedByTokenPublico(token)).thenReturn(Optional.of(os));
        when(produtoRepository.findById(500L)).thenReturn(Optional.of(pastilha));
        when(osRepository.save(any(OrdemServico.class))).thenAnswer(inv -> inv.getArgument(0));

        OrdemServicoPublicaDTO pub = oficinaService.aprovarOsPublica(
                token, new AprovarOsPublicaRequest("Carlos Motorista", "Pode executar!")
        );

        assertEquals("APROVADA", pub.status());
        assertEquals("Carlos Motorista", pub.aprovadoOnlinePor());
        assertFalse(pub.podeAprovarOnline());
        assertEquals(4, pastilha.getStock());
    }

    @Test
    @DisplayName("Pós-Venda CRM: classifica revisões preventivas em ATRASADA, PROXIMA e AGENDADA")
    void deveClassificarRevisoesPreventivasPorUrgencia() {
        OrdemServico osAtrasada = new OrdemServico();
        osAtrasada.setId(31L);
        osAtrasada.setNumeroOs("OS-2026-0031");
        osAtrasada.setVeiculo(veiculo);
        osAtrasada.setCliente(cliente);
        osAtrasada.setStatus(StatusOrdemServico.CONCLUIDA);
        osAtrasada.setKmEntrada(45000);
        osAtrasada.setProximaRevisaoData(LocalDate.now().minusDays(5));
        osAtrasada.setProximaRevisaoKm(55000);

        when(osRepository.findByStatusOrderByConcluidoEmDesc(StatusOrdemServico.CONCLUIDA))
                .thenReturn(List.of(osAtrasada));

        List<RevisaoPendenteDTO> revisoes = oficinaService.listarRevisoesPendentes();
        assertEquals(1, revisoes.size());
        assertEquals("ATRASADA", revisoes.get(0).urgencia());
        assertEquals(55000, revisoes.get(0).proximaRevisaoKm());
    }

    @Test
    @DisplayName("Excluir OS: estorna estoque reservado, registra auditoria e remove a OS (ADMIN ou FUNCIONARIO)")
    void deveExcluirOsEstornandoEstoque() {
        pastilha.setStock(3); // 2 já baixadas desta OS
        OrdemServico os = new OrdemServico();
        os.setId(60L);
        os.setNumeroOs("OS-2026-0060");
        os.setVeiculo(veiculo);
        os.setCliente(cliente);
        os.setStatus(StatusOrdemServico.EM_EXECUCAO);
        os.setStatusPagamento(StatusPagamentoOs.PENDENTE);
        os.setEstoqueBaixado(true);

        OrdemServicoItem item = new OrdemServicoItem();
        item.setTipo(TipoItemOrdemServico.PECA_ESTOQUE);
        item.setProdutoId(500L);
        item.setDescricao(pastilha.getName());
        item.setQuantidade(new BigDecimal("2"));
        item.setEstoqueBaixadoQtd(2);
        os.adicionarItem(item);

        Usuario funcionario = new Usuario();
        funcionario.setId(7L);
        funcionario.setNome("Atendente");
        funcionario.setRole(Role.FUNCIONARIO);

        when(osRepository.findDetailedById(60L)).thenReturn(Optional.of(os));
        when(usuarioRepository.findById(7L)).thenReturn(Optional.of(funcionario));
        when(produtoRepository.findById(500L)).thenReturn(Optional.of(pastilha));

        oficinaService.excluirOrdem(60L, 7L);

        assertEquals(5, pastilha.getStock(), "Peças reservadas devem voltar ao estoque");
        verify(pdvAuditLogRepository).save(any(PdvAuditLog.class));
        verify(osRepository).delete(os);
    }

    @Test
    @DisplayName("Excluir OS: bloqueia OS recebida no PDV e OS paga para FUNCIONARIO")
    void deveBloquearExclusaoDeOsPagaOuRecebidaNoPdv() {
        OrdemServico osPdv = new OrdemServico();
        osPdv.setId(61L);
        osPdv.setNumeroOs("OS-2026-0061");
        osPdv.setVeiculo(veiculo);
        osPdv.setCliente(cliente);
        osPdv.setStatus(StatusOrdemServico.CONCLUIDA);
        osPdv.setStatusPagamento(StatusPagamentoOs.PAGO);
        osPdv.setPedidoPdvId(99L);

        OrdemServico osPaga = new OrdemServico();
        osPaga.setId(62L);
        osPaga.setNumeroOs("OS-2026-0062");
        osPaga.setVeiculo(veiculo);
        osPaga.setCliente(cliente);
        osPaga.setStatus(StatusOrdemServico.CONCLUIDA);
        osPaga.setStatusPagamento(StatusPagamentoOs.PAGO);

        Usuario funcionario = new Usuario();
        funcionario.setId(7L);
        funcionario.setNome("Atendente");
        funcionario.setRole(Role.FUNCIONARIO);

        when(osRepository.findDetailedById(61L)).thenReturn(Optional.of(osPdv));
        when(osRepository.findDetailedById(62L)).thenReturn(Optional.of(osPaga));
        when(usuarioRepository.findById(7L)).thenReturn(Optional.of(funcionario));
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(operador));

        assertThrows(RegraNegocioException.class, () -> oficinaService.excluirOrdem(61L, 1L));
        assertThrows(RegraNegocioException.class, () -> oficinaService.excluirOrdem(62L, 7L));
        verify(osRepository, never()).delete(any(OrdemServico.class));

        // ADMIN pode excluir OS paga direto na oficina (sem cupom PDV)
        oficinaService.excluirOrdem(62L, 1L);
        verify(osRepository).delete(osPaga);
    }

    @Test
    @DisplayName("OS + Fotos: atualizar serviços/peças e anexar/remover fotos preserva 100% dos itens e totais")
    void devePreservarServicosEPecasAoAnexarERemoverFotos() {
        OrdemServico os = new OrdemServico();
        os.setId(40L);
        os.setNumeroOs("OS-2026-0040");
        os.setVeiculo(veiculo);
        os.setCliente(cliente);
        os.setMecanico(mecanico);
        os.setStatus(StatusOrdemServico.PRONTO_RETIRADA);
        os.setStatusPagamento(StatusPagamentoOs.PENDENTE);

        when(osRepository.findDetailedById(40L)).thenReturn(Optional.of(os));
        when(usuarioRepository.findById(20L)).thenReturn(Optional.of(mecanico));
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(operador));
        java.util.concurrent.atomic.AtomicLong fotoSeq = new java.util.concurrent.atomic.AtomicLong(1L);
        when(osRepository.save(any(OrdemServico.class))).thenAnswer(inv -> {
            OrdemServico saved = inv.getArgument(0);
            for (OrdemServicoFoto f : saved.getFotos()) {
                if (f.getId() == null) f.setId(fotoSeq.getAndIncrement());
            }
            return saved;
        });

        // 1. Salva 2 serviços + checklist Semáforo + Box + Próxima Revisão
        OrdemServicoRequest req = new OrdemServicoRequest(
                100L, 10L, 20L, "PRONTO_RETIRADA", 46500, "3/4",
                "Revisão completa", "Pastilhas trocadas e fluido sangrado", null, null, 90, BigDecimal.ZERO,
                List.of(
                        new OsItemRequest(null, "SERVICO", null, null, "COMBO", "Troca de Pastilhas", BigDecimal.ONE, new BigDecimal("160.00"), BigDecimal.ZERO, 20L, null),
                        new OsItemRequest(null, "SERVICO", null, null, "COMBO", "Sangria Fluido DOT4", BigDecimal.ONE, new BigDecimal("95.00"), BigDecimal.ZERO, 20L, null)
                ),
                "Box 1",
                "{\"pertences\":[\"ESTEPE\"],\"semaforo\":{\"freios_diant\":{\"status\":\"CRITICO\",\"nota\":\"2mm\"}}}",
                LocalDate.now().plusMonths(6),
                56500
        );

        OrdemServicoDetalheDTO aposServicos = oficinaService.atualizarOrdem(40L, req, 1L);
        assertEquals(2, aposServicos.itens().size());
        assertEquals(new BigDecimal("255.00"), aposServicos.total());
        assertEquals("Box 1", aposServicos.boxElevador());
        assertEquals(56500, aposServicos.proximaRevisaoKm());

        // 2. Anexa 2 fotos e verifica que os 2 serviços e o total continuam intactos
        oficinaService.adicionarFoto(40L, new AdicionarFotoOsRequest("https://cdn.guinacar.test/foto1.jpg", "Pastilha velha", "DIAGNOSTICO"), 1L);
        OrdemServicoDetalheDTO aposFotos = oficinaService.adicionarFoto(40L, new AdicionarFotoOsRequest("https://cdn.guinacar.test/foto2.jpg", "Pastilha nova", "ENTREGA"), 1L);
        assertEquals(2, aposFotos.fotos().size());
        assertEquals(2, aposFotos.itens().size());
        assertEquals(new BigDecimal("255.00"), aposFotos.total());

        // 3. Remove 1 foto e verifica que os 2 serviços continuam intactos
        Long primeiraFotoId = aposFotos.fotos().get(0).id();
        OrdemServicoDetalheDTO aposRemover = oficinaService.removerFoto(40L, primeiraFotoId, 1L);
        assertEquals(1, aposRemover.fotos().size());
        assertEquals(2, aposRemover.itens().size());
        assertEquals(new BigDecimal("255.00"), aposRemover.total());
    }

    @Test
    @DisplayName("Regra de Pagamento: bloqueia pagamento em Orçamento, Aprovada, Em Execução e Aguardando Peça; libera somente em Pronto p/ Retirada")
    void deveBloquearPagamentoAntesDeProntoParaRetirada() {
        OrdemServico os = new OrdemServico();
        os.setId(70L);
        os.setNumeroOs("OS-2026-0070");
        os.setVeiculo(veiculo);
        os.setCliente(cliente);
        os.setMecanico(mecanico);
        os.setTotal(new BigDecimal("320.00"));

        OrdemServicoItem serv = new OrdemServicoItem();
        serv.setTipo(TipoItemOrdemServico.SERVICO);
        serv.setDescricao("Alinhamento + Balanceamento");
        serv.setQuantidade(BigDecimal.ONE);
        serv.setValorUnitario(new BigDecimal("320.00"));
        serv.setValorTotal(new BigDecimal("320.00"));
        os.adicionarItem(serv);

        when(osRepository.findDetailedById(70L)).thenReturn(Optional.of(os));
        when(usuarioRepository.findById(1L)).thenReturn(Optional.of(operador));
        when(osRepository.save(any(OrdemServico.class))).thenAnswer(inv -> inv.getArgument(0));

        for (StatusOrdemServico etapaNaoFinalizada : List.of(
                StatusOrdemServico.ORCAMENTO,
                StatusOrdemServico.AGUARDANDO_APROVACAO,
                StatusOrdemServico.APROVADA,
                StatusOrdemServico.EM_EXECUCAO,
                StatusOrdemServico.AGUARDANDO_PECA
        )) {
            os.setStatus(etapaNaoFinalizada);
            assertThrows(RegraNegocioException.class,
                    () -> oficinaService.finalizarEReceberNaOs(70L, new ReceberOsRequest("PIX", 1, null, null, null), 1L));
            assertThrows(RegraNegocioException.class,
                    () -> oficinaService.enviarParaPdv(70L, 1L));
        }

        // Também impede pular direto para CONCLUIDA sem pagar
        os.setStatus(StatusOrdemServico.PRONTO_RETIRADA);
        assertThrows(RegraNegocioException.class,
                () -> oficinaService.alterarStatus(70L, new AlterarStatusOsRequest("CONCLUIDA", null), 1L));

        // Em PRONTO_RETIRADA, pagamento na oficina funciona e conclui a OS
        OrdemServicoDetalheDTO concluida = oficinaService.finalizarEReceberNaOs(
                70L, new ReceberOsRequest("CARTAO_DEBITO", 1, null, null, null), 1L);
        assertEquals("CONCLUIDA", concluida.status());
        assertEquals("PAGO", concluida.statusPagamento());
    }
}
