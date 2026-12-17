package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.InutilizarNumeracaoRequest;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.NotaFiscalInutilizacaoDTO;
import guinacar.guinacarautomotive.dto.fiscal.NotaFiscalDTO;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.CanalVenda;
import guinacar.guinacarautomotive.model.FormaPagamento;
import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.NotaFiscal;
import guinacar.guinacarautomotive.model.NotaFiscalEvento;
import guinacar.guinacarautomotive.model.NotaFiscalInutilizacao;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.StatusPagamento;
import guinacar.guinacarautomotive.model.StatusPedido;
import guinacar.guinacarautomotive.model.Usuario;
import guinacar.guinacarautomotive.repository.NotaFiscalEventoRepository;
import guinacar.guinacarautomotive.repository.NotaFiscalInutilizacaoRepository;
import guinacar.guinacarautomotive.repository.NotaFiscalRepository;
import guinacar.guinacarautomotive.repository.PedidoRepository;
import guinacar.guinacarautomotive.repository.ProdutoRepository;
import guinacar.guinacarautomotive.repository.UsuarioRepository;
import guinacar.guinacarautomotive.service.NotaFiscalService.XmlDownloadFile;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.io.ByteArrayInputStream;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class NotaFiscalServiceTest {

    @Mock private NotaFiscalRepository notaFiscalRepository;
    @Mock private NotaFiscalEventoRepository notaFiscalEventoRepository;
    @Mock private NotaFiscalInutilizacaoRepository notaFiscalInutilizacaoRepository;
    @Mock private PedidoRepository pedidoRepository;
    @Mock private ProdutoRepository produtoRepository;
    @Mock private UsuarioRepository usuarioRepository;

    private FiscalValidationService fiscalValidationService;
    private NotaFiscalService notaFiscalService;

    @BeforeEach
    void setUp() {
        fiscalValidationService = new FiscalValidationService(new CpfValidator());
        notaFiscalService = new NotaFiscalService(
                notaFiscalRepository,
                notaFiscalEventoRepository,
                notaFiscalInutilizacaoRepository,
                pedidoRepository,
                produtoRepository,
                usuarioRepository,
                fiscalValidationService
        );
    }

    @Test
    @DisplayName("Deve bloquear emissão preventivamente quando produto tem NCM inválido e registrar evento PRE_VALIDACAO_FALHA")
    void deveBloquearEmissaoQuandoPreValidacaoFalha() {
        Produto prodRuim = criarProduto(1L, "peca-sem-ncm", "Disco de Freio", "123", null, "5102", "102");
        Pedido pedido = criarPedidoPdv(101L, prodRuim, new BigDecimal("250.00"));

        when(pedidoRepository.findWithDetailsById(101L)).thenReturn(Optional.of(pedido));
        when(notaFiscalRepository.findByPedidoIdOrderByCriadoEmDesc(101L)).thenReturn(List.of());
        when(produtoRepository.findBySlug("peca-sem-ncm")).thenReturn(Optional.of(prodRuim));

        RegraNegocioException ex = assertThrows(RegraNegocioException.class,
                () -> notaFiscalService.emitirNota(101L, "NFCE", null));

        assertTrue(ex.getMessage().contains("Pré-validação fiscal impediu rejeição"));
        verify(notaFiscalRepository, never()).save(any());

        ArgumentCaptor<NotaFiscalEvento> evCaptor = ArgumentCaptor.forClass(NotaFiscalEvento.class);
        verify(notaFiscalEventoRepository, atLeastOnce()).save(evCaptor.capture());
        assertEquals("PRE_VALIDACAO_FALHA", evCaptor.getValue().getTipoEvento());
    }

    @Test
    @DisplayName("Deve emitir NFC-e válida com chave de 44 dígitos, XML 4.00 salvo no PostgreSQL e eventos registrados")
    void deveEmitirNotaESalvarXmlNoPostgres() {
        Produto prodOk = criarProduto(2L, "oleo-5w30", "Óleo 5W30 Sintético", "27101932", "0600500", "5405", "500");
        Pedido pedido = criarPedidoPdv(102L, prodOk, new BigDecimal("89.90"));

        when(pedidoRepository.findWithDetailsById(102L)).thenReturn(Optional.of(pedido));
        when(notaFiscalRepository.findByPedidoIdOrderByCriadoEmDesc(102L)).thenReturn(List.of());
        when(produtoRepository.findBySlug("oleo-5w30")).thenReturn(Optional.of(prodOk));
        when(notaFiscalRepository.save(any(NotaFiscal.class))).thenAnswer(inv -> {
            NotaFiscal n = inv.getArgument(0);
            n.setId(500L);
            return n;
        });

        NotaFiscalDTO dto = notaFiscalService.emitirNota(102L, "NFCE", null);

        assertEquals("AUTORIZADA", dto.status());
        assertEquals("100", dto.codigoSefaz());
        assertEquals(44, dto.chaveAcesso().length());
        assertTrue(dto.temXmlSalvo());

        ArgumentCaptor<NotaFiscal> nfCaptor = ArgumentCaptor.forClass(NotaFiscal.class);
        verify(notaFiscalRepository).save(nfCaptor.capture());
        String xml = nfCaptor.getValue().getXmlAutorizado();
        assertNotNull(xml);
        assertTrue(xml.contains("<nfeProc versao=\"4.00\""));
        assertTrue(xml.contains("<NCM>27101932</NCM>"));
        assertTrue(xml.contains("<CEST>0600500</CEST>"));
        assertTrue(xml.contains("<CSOSN>500</CSOSN>"));
    }

    @Test
    @DisplayName("Deve reemitir nota rejeitada com nova referência, incrementar tentativas e autorizar")
    void deveReemitirNotaRejeitadaAposCorrecao() {
        Produto prodCorrigido = criarProduto(3L, "filtro-oleo", "Filtro de Óleo Tecfil", "84212300", "0101800", "5405", "500");
        Pedido pedido = criarPedidoPdv(103L, prodCorrigido, new BigDecimal("42.00"));

        NotaFiscal nfRejeitada = new NotaFiscal();
        nfRejeitada.setId(600L);
        nfRejeitada.setPedido(pedido);
        nfRejeitada.setModelo("NFCE");
        nfRejeitada.setStatus("REJEITADA");
        nfRejeitada.setReferencia("GC-NFCE-103-ANTIGA");
        nfRejeitada.setCodigoSefaz("778");
        nfRejeitada.setTentativasEmissao(1);

        when(notaFiscalRepository.findById(600L)).thenReturn(Optional.of(nfRejeitada));
        when(pedidoRepository.findWithDetailsById(103L)).thenReturn(Optional.of(pedido));
        when(produtoRepository.findBySlug("filtro-oleo")).thenReturn(Optional.of(prodCorrigido));
        when(notaFiscalRepository.save(any(NotaFiscal.class))).thenAnswer(inv -> inv.getArgument(0));

        NotaFiscalDTO dto = notaFiscalService.reemitirNota(600L, null);

        assertEquals("AUTORIZADA", dto.status());
        assertEquals(2, dto.tentativasEmissao());
        assertNotEquals("GC-NFCE-103-ANTIGA", dto.referencia());
        assertTrue(dto.temXmlSalvo());
    }

    @Test
    @DisplayName("Deve cancelar nota autorizada exigindo justificativa >= 15 chars e persistir XML de cancelamento")
    void deveCancelarNotaComXmlDeEvento() {
        Produto prod = criarProduto(4L, "vela-ngk", "Vela NGK", "85111000", "0103200", "5405", "500");
        Pedido pedido = criarPedidoPdv(104L, prod, new BigDecimal("110.00"));

        NotaFiscal nf = new NotaFiscal();
        nf.setId(700L);
        nf.setPedido(pedido);
        nf.setModelo("NFCE");
        nf.setStatus("AUTORIZADA");
        nf.setAmbiente("SIMULADO");
        nf.setNumero("000104");
        nf.setChaveAcesso("35261224642205000139650010000001041123456789");
        nf.setProtocolo("135261200000104");

        // Justificativa curta deve ser rejeitada
        assertThrows(RegraNegocioException.class, () -> notaFiscalService.cancelarNota(700L, "curto", null));

        when(notaFiscalRepository.findById(700L)).thenReturn(Optional.of(nf));
        when(notaFiscalRepository.save(any(NotaFiscal.class))).thenAnswer(inv -> inv.getArgument(0));

        NotaFiscalDTO cancelada = notaFiscalService.cancelarNota(700L, "Desistência da compra pelo cliente no balcão.", null);

        assertEquals("CANCELADA", cancelada.status());
        assertNotNull(nf.getXmlCancelamento());
        assertTrue(nf.getXmlCancelamento().contains("<procEventoNFe"));
        assertTrue(nf.getXmlCancelamento().contains("<tpEvento>110111</tpEvento>"));
    }

    @Test
    @DisplayName("Deve inutilizar faixa numérica, salvar XML <procInutNFe> e impedir sobreposição")
    void deveInutilizarFaixaEImpedirSobreposicao() {
        InutilizarNumeracaoRequest req = new InutilizarNumeracaoRequest(
                "NFCE", "1", 2026, 15, 17, "Salto de numeração por queda de energia no caixa 01.");

        when(notaFiscalInutilizacaoRepository.findByModeloAndSerieAndAnoOrderByNumeroInicialAsc("NFCE", "1", 2026))
                .thenReturn(List.of());
        when(notaFiscalInutilizacaoRepository.save(any(NotaFiscalInutilizacao.class))).thenAnswer(inv -> {
            NotaFiscalInutilizacao in = inv.getArgument(0);
            in.setId(1L);
            return in;
        });

        NotaFiscalInutilizacaoDTO res = notaFiscalService.inutilizarNumeracao(req, null);
        assertEquals("HOMOLOGADA", res.status());
        assertEquals("102", res.codigoSefaz());
        assertTrue(res.temXmlSalvo());

        // Agora simula faixa sobreposta já homologada -> deve bloquear!
        NotaFiscalInutilizacao jaExiste = new NotaFiscalInutilizacao();
        jaExiste.setStatus("HOMOLOGADA");
        jaExiste.setNumeroInicial(15);
        jaExiste.setNumeroFinal(17);
        when(notaFiscalInutilizacaoRepository.findByModeloAndSerieAndAnoOrderByNumeroInicialAsc("NFCE", "1", 2026))
                .thenReturn(List.of(jaExiste));

        InutilizarNumeracaoRequest sobreposta = new InutilizarNumeracaoRequest(
                "NFCE", "1", 2026, 16, 19, "Tentativa de inutilizar faixa já homologada anteriormente.");
        assertThrows(RegraNegocioException.class, () -> notaFiscalService.inutilizarNumeracao(sobreposta, null));
    }

    @Test
    @DisplayName("Deve corrigir catálogo fiscal em lote e gerar pacote contábil .ZIP com XMLs do PostgreSQL")
    void deveCorrigirCatalogoEGerarZipXml() throws Exception {
        Produto pComErro = criarProduto(10L, "amortecedor-ruim", "Amortecedor Traseiro Monroe", null, null, "5405", "500");
        when(produtoRepository.findAll()).thenReturn(List.of(pComErro));
        when(produtoRepository.save(any(Produto.class))).thenAnswer(inv -> inv.getArgument(0));

        Map<String, Object> lote = notaFiscalService.corrigirCatalogoFiscalEmLote(null);
        assertEquals(1, lote.get("corrigidos"));
        assertEquals(100.0, lote.get("saudeCatalogoPct"));
        assertEquals("87088000", pComErro.getNcm());
        assertEquals("0106500", pComErro.getCest());

        // Testa geração do ZIP contábil
        Pedido ped = criarPedidoPdv(200L, pComErro, new BigDecimal("300.00"));
        NotaFiscal nf = new NotaFiscal();
        nf.setId(800L);
        nf.setPedido(ped);
        nf.setModelo("NFCE");
        nf.setStatus("AUTORIZADA");
        nf.setChaveAcesso("35261224642205000139650010000002001123456789");
        nf.setXmlAutorizado("<nfeProc>OK</nfeProc>");

        NotaFiscalInutilizacao inut = new NotaFiscalInutilizacao();
        inut.setModelo("NFCE");
        inut.setSerie("1");
        inut.setNumeroInicial(5);
        inut.setNumeroFinal(5);
        inut.setXmlInutilizacao("<procInutNFe>OK</procInutNFe>");

        when(notaFiscalRepository.findByCriadoEmBetweenOrderByCriadoEmDesc(any(), any())).thenReturn(List.of(nf));
        when(notaFiscalInutilizacaoRepository.findByCriadoEmBetweenOrderByCriadoEmDesc(any(), any())).thenReturn(List.of(inut));

        XmlDownloadFile zipFile = notaFiscalService.exportarLoteXmlZip(LocalDate.now(), LocalDate.now(), null);
        assertTrue(zipFile.filename().endsWith(".zip"));
        assertTrue(zipFile.bytes().length > 100);

        List<String> entries = new ArrayList<>();
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(zipFile.bytes()))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                entries.add(entry.getName());
            }
        }
        assertTrue(entries.stream().anyMatch(n -> n.startsWith("autorizadas/") && n.endsWith(".xml")));
        assertTrue(entries.stream().anyMatch(n -> n.startsWith("inutilizadas/") && n.endsWith(".xml")));
        assertTrue(entries.contains("RESUMO-CONTABILIDADE.txt"));
    }

    private Produto criarProduto(Long id, String slug, String nome, String ncm, String cest, String cfop, String csosn) {
        Produto p = new Produto();
        p.setId(id);
        p.setSlug(slug);
        p.setName(nome);
        p.setSku("SKU-" + id);
        p.setPrice(new BigDecimal("100.00"));
        p.setNcm(ncm);
        p.setCest(cest);
        p.setCfop(cfop);
        p.setCsosn(csosn);
        p.setOrigem("0");
        p.setUnidadeComercial("UN");
        p.setActive(true);
        return p;
    }

    private Pedido criarPedidoPdv(Long id, Produto prod, BigDecimal total) {
        Usuario u = new Usuario();
        u.setId(1L);
        u.setNome("Consumidor Final");
        u.setEmail("consumidor.final@guinacar.com.br");

        Pedido p = new Pedido();
        p.setId(id);
        p.setUsuario(u);
        p.setCanalVenda(CanalVenda.BALCAO);
        p.setStatus(StatusPedido.ENTREGUE);
        p.setStatusPagamento(StatusPagamento.APROVADO);
        p.setFormaPagamento(FormaPagamento.PIX);
        p.setSubtotal(total);
        p.setFrete(BigDecimal.ZERO);
        p.setDesconto(BigDecimal.ZERO);
        p.setTotal(total);

        ItemPedido it = new ItemPedido();
        it.setPedido(p);
        it.setProdutoSlug(prod.getSlug());
        it.setNome(prod.getName());
        it.setQuantidade(1);
        it.setPrecoUnitario(total);
        p.setItens(List.of(it));
        return p;
    }
}
