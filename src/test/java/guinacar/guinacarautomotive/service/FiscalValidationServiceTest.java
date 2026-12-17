package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.DiagnosticoRejeicaoDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.FiscalPreValidacaoResponse;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.ProdutoAuditoriaFiscalDTO;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.CanalVenda;
import guinacar.guinacarautomotive.model.Categoria;
import guinacar.guinacarautomotive.model.FormaPagamento;
import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Produto;
import guinacar.guinacarautomotive.model.Usuario;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class FiscalValidationServiceTest {

    private FiscalValidationService service;

    @BeforeEach
    void setUp() {
        service = new FiscalValidationService(new CpfValidator());
    }

    @Test
    @DisplayName("Deve validar corretamente CNPJ, CPF, NCM, CEST, CFOP, CSOSN, Origem, UF e CEP")
    void deveValidarRegrasPrimitivasFiscais() {
        // CNPJ GuinaCar válido e CNPJs inválidos
        assertTrue(service.isCnpjValido("24.642.205/0001-39"));
        assertTrue(service.isCnpjValido("24642205000139"));
        assertFalse(service.isCnpjValido("24642205000130"));
        assertFalse(service.isCnpjValido("00000000000000"));

        // CPF válido (algoritmo oficial) e inválido
        assertTrue(service.isCpfValido("52998224725"));
        assertFalse(service.isCpfValido("11111111111"));
        assertFalse(service.isCpfValido("12345678900"));

        // NCM
        assertTrue(service.isNcmValido("87083090"));
        assertTrue(service.isNcmValido("2710.19.32"));
        assertFalse(service.isNcmValido("00000000"));
        assertFalse(service.isNcmValido("99999999"));
        assertFalse(service.isNcmValido("1234"));

        // CEST
        assertTrue(service.isCestValido("0106200"));
        assertTrue(service.isCestValido("06.005.00"));
        assertFalse(service.isCestValido("0000000"));
        assertFalse(service.isCestValido("9912345")); // segmento > 28
        assertFalse(service.isCestValido("12345"));

        // CFOP, CSOSN, Origem, Unidade, UF, CEP
        assertTrue(service.isCfopValido("5102"));
        assertTrue(service.isCfopValido("5405"));
        assertTrue(service.isCfopValido("6102"));
        assertFalse(service.isCfopValido("9999"));

        assertTrue(service.isCsosnValido("102"));
        assertTrue(service.isCsosnValido("500"));
        assertFalse(service.isCsosnValido("999"));

        assertTrue(service.isOrigemValida("0"));
        assertFalse(service.isOrigemValida("9"));

        assertTrue(service.isUnidadeValida("UN"));
        assertTrue(service.isUnidadeValida("JG"));
        assertFalse(service.isUnidadeValida("UNIDADE_LONGA"));

        assertTrue(service.isUfValida("SP"));
        assertFalse(service.isUfValida("XX"));

        assertTrue(service.isCepValido("06445-060"));
        assertFalse(service.isCepValido("00000000"));
        assertFalse(service.isCepValido("123"));
    }

    @Test
    @DisplayName("Deve traduzir CFOP automaticamente entre operação interna SP, interestadual NF-e e NFC-e")
    void deveResolverCfopCorretamente() {
        assertEquals("5102", service.resolverCfopOperacao("5102", "NFE", "SP"));
        assertEquals("6102", service.resolverCfopOperacao("5102", "NFE", "RJ"));
        assertEquals("6404", service.resolverCfopOperacao("5405", "NFE", "MG"));
        assertEquals("5405", service.resolverCfopOperacao("6404", "NFE", "SP"));
        // NFC-e jamais pode usar CFOP interestadual 6xxx
        assertEquals("5102", service.resolverCfopOperacao("6102", "NFCE", "RJ"));
    }

    @Test
    @DisplayName("Deve auto-preencher NCM/CEST no cadastro quando omitidos e bloquear códigos inválidos digitados")
    void deveSanitizarEProtegerCadastroDeProduto() {
        Produto pastilha = new Produto();
        pastilha.setName("Pastilha de Freio Dianteira Cobreq");
        pastilha.setPrice(new BigDecimal("149.90"));
        service.sanitizarEValidarProdutoParaCadastro(pastilha, "freios");

        assertEquals("87083090", pastilha.getNcm());
        assertEquals("0106200", pastilha.getCest());
        assertEquals("5405", pastilha.getCfop());
        assertEquals("500", pastilha.getCsosn());
        assertEquals("0", pastilha.getOrigem());

        // NCM inválido digitado explicitamente deve ser bloqueado
        Produto invalidoNcm = new Produto();
        invalidoNcm.setName("Filtro de Óleo");
        invalidoNcm.setNcm("1234");
        assertThrows(RegraNegocioException.class,
                () -> service.sanitizarEValidarProdutoParaCadastro(invalidoNcm, "lubrificantes"));

        // CSOSN inválido deve ser bloqueado
        Produto invalidoCsosn = new Produto();
        invalidoCsosn.setName("Filtro de Óleo");
        invalidoCsosn.setNcm("84212300");
        invalidoCsosn.setCsosn("777");
        assertThrows(RegraNegocioException.class,
                () -> service.sanitizarEValidarProdutoParaCadastro(invalidoCsosn, "lubrificantes"));
    }

    @Test
    @DisplayName("Deve aprovar venda PDV válida na pré-validação NFC-e e bloquear ST sem CEST ou CPF inválido")
    void devePreValidarVendaNfce() {
        Produto pOk = criarProdutoValido(1L, "oleo-5w30", "Óleo 5W30 Sintético", "27101932", "0600500", "5405", "500");
        Pedido vendaPdv = criarPedidoBase(10L, CanalVenda.BALCAO, new BigDecimal("120.00"), pOk);

        FiscalPreValidacaoResponse resOk = service.validarPedidoParaEmissao(vendaPdv, "NFCE", Map.of(pOk.getSlug(), pOk));
        assertTrue(resOk.aptoParaEmissao());
        assertEquals(0, resOk.quantidadeErros());

        // Produto com CSOSN 500 sem CEST deve bloquear (previne Rejeição 806)
        pOk.setCest(null);
        FiscalPreValidacaoResponse resSemCest = service.validarPedidoParaEmissao(vendaPdv, "NFCE", Map.of(pOk.getSlug(), pOk));
        assertFalse(resSemCest.aptoParaEmissao());
        assertTrue(resSemCest.erros().stream().anyMatch(e -> "cest".equals(e.campo())));

        // Restaura CEST e testa CPF inválido na NFC-e
        pOk.setCest("0600500");
        vendaPdv.setCpfNota("12345678900");
        FiscalPreValidacaoResponse resCpfRuim = service.validarPedidoParaEmissao(vendaPdv, "NFCE", Map.of(pOk.getSlug(), pOk));
        assertFalse(resCpfRuim.aptoParaEmissao());
        assertTrue(resCpfRuim.erros().stream().anyMatch(e -> "cpfCnpj".equals(e.campo())));

        // Regra SP: NFC-e >= R$ 10.000,00 sem CPF deve exigir CPF/CNPJ (previne Rejeição 751)
        vendaPdv.setCpfNota(null);
        vendaPdv.setTotal(new BigDecimal("10500.00"));
        FiscalPreValidacaoResponse resAcimaLimite = service.validarPedidoParaEmissao(vendaPdv, "NFCE", Map.of(pOk.getSlug(), pOk));
        assertFalse(resAcimaLimite.aptoParaEmissao());
        assertTrue(resAcimaLimite.erros().stream().anyMatch(e -> e.mensagem().contains("10.000,00")));
    }

    @Test
    @DisplayName("Deve exigir destinatário completo (CPF/CNPJ + endereço + CEP + UF) na pré-validação de NF-e Modelo 55")
    void devePreValidarVendaNfeModelo55() {
        Produto pOk = criarProdutoValido(2L, "amortecedor-cofap", "Amortecedor Dianteiro Cofap", "87088000", "0106500", "5405", "500");
        Pedido pedidoSite = criarPedidoBase(20L, CanalVenda.ONLINE, new BigDecimal("450.00"), pOk);

        // Sem CPF e sem endereço -> bloqueia
        FiscalPreValidacaoResponse resIncompleto = service.validarPedidoParaEmissao(pedidoSite, "NFE", Map.of(pOk.getSlug(), pOk));
        assertFalse(resIncompleto.aptoParaEmissao());
        assertTrue(resIncompleto.erros().stream().anyMatch(e -> "cpfCnpj".equals(e.campo())));
        assertTrue(resIncompleto.erros().stream().anyMatch(e -> "cep".equals(e.campo())));

        // Preenchendo destinatário válido -> aprova 100%
        pedidoSite.setClienteNomeAvulso("Carlos Eduardo Silva");
        pedidoSite.setCpfNota("52998224725");
        pedidoSite.setCep("06445060");
        pedidoSite.setLogradouro("Rua Iguape");
        pedidoSite.setNumero("7");
        pedidoSite.setBairro("Jardim Maria Helena");
        pedidoSite.setCidade("Barueri");
        pedidoSite.setEstado("SP");

        FiscalPreValidacaoResponse resCompleto = service.validarPedidoParaEmissao(pedidoSite, "NFE", Map.of(pOk.getSlug(), pOk));
        assertTrue(resCompleto.aptoParaEmissao());
        assertEquals(0, resCompleto.quantidadeErros());
    }

    @Test
    @DisplayName("Deve diagnosticar corretamente rejeições SEFAZ por código cStat e por texto livre")
    void deveDiagnosticarRejeicoesSefaz() {
        DiagnosticoRejeicaoDTO d778 = service.diagnosticarRejeicao("778", "Rejeição 778: Informado NCM inexistente");
        assertEquals("778", d778.codigoSefaz());
        assertEquals("PRODUTO", d778.categoria());
        assertTrue(d778.podeCorrigirNoPainel());

        DiagnosticoRejeicaoDTO d806 = service.diagnosticarRejeicao(null, "Rejeição 806: Operação com ICMS-ST sem informação do CEST");
        assertEquals("806", d806.codigoSefaz());
        assertEquals("PRODUTO", d806.categoria());

        DiagnosticoRejeicaoDTO dKeyword = service.diagnosticarRejeicao(null, "Erro: CPF do destinatario invalido");
        assertEquals("237", dKeyword.codigoSefaz());
        assertEquals("CLIENTE", dKeyword.categoria());

        DiagnosticoRejeicaoDTO dCert = service.diagnosticarRejeicao("297", "Assinatura difere do calculado");
        assertEquals("CERTIFICADO_CSC", dCert.categoria());
        assertFalse(dCert.podeCorrigirNoPainel());
    }

    @Test
    @DisplayName("Deve auditar produto com pendência e retornar sugestão automotiva pronta")
    void deveAuditarProdutoCatalogo() {
        Produto p = new Produto();
        p.setId(99L);
        p.setName("Bateria Moura 60Ah");
        p.setSlug("bateria-moura-60ah");
        p.setPrice(new BigDecimal("499.00"));
        p.setNcm(null);
        p.setCfop("5102");
        p.setCsosn("102");
        p.setOrigem("0");
        p.setUnidadeComercial("UN");

        ProdutoAuditoriaFiscalDTO aud = service.auditarProduto(p);
        assertFalse(aud.apto());
        assertEquals("85071090", aud.sugestao().ncm());
        assertEquals("0105300", aud.sugestao().cest());
    }

    private Produto criarProdutoValido(Long id, String slug, String nome, String ncm, String cest, String cfop, String csosn) {
        Categoria cat = new Categoria();
        cat.setSlug("pecas");
        cat.setName("Peças");
        Produto p = new Produto();
        p.setId(id);
        p.setSlug(slug);
        p.setName(nome);
        p.setSku("SKU-" + id);
        p.setPrice(new BigDecimal("120.00"));
        p.setNcm(ncm);
        p.setCest(cest);
        p.setCfop(cfop);
        p.setCsosn(csosn);
        p.setOrigem("0");
        p.setUnidadeComercial("UN");
        p.setActive(true);
        p.setCategory(cat);
        return p;
    }

    private Pedido criarPedidoBase(Long id, CanalVenda canal, BigDecimal total, Produto prod) {
        Usuario u = new Usuario();
        u.setId(1L);
        u.setNome("Consumidor Final");
        u.setEmail("consumidor.final@guinacar.com.br");

        Pedido p = new Pedido();
        p.setId(id);
        p.setUsuario(u);
        p.setCanalVenda(canal);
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
