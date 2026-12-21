package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.DestinatarioFiscalEditDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.DiagnosticoRejeicaoDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.FiscalPreValidacaoResponse;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.ItemFiscalEditDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.ProdutoAuditoriaFiscalDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.SugestaoFiscalProdutoDTO;
import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.ValidacaoIssueDTO;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.ItemPedido;
import guinacar.guinacarautomotive.model.Pedido;
import guinacar.guinacarautomotive.model.Produto;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * Motor central de validação preventiva, diagnóstico de rejeições SEFAZ e inteligência tributária de autopeças.
 * Impede que vendas ou cadastros com dados fiscais inconsistentes cheguem à SEFAZ-SP gerando rejeições evitáveis.
 */
@Service
public class FiscalValidationService {

    private static final String CONSUMIDOR_FINAL_EMAIL = "consumidor.final@guinacar.com.br";
    private static final BigDecimal LIMITE_NFCE_SEM_CPF_SP = new BigDecimal("10000.00");
    private static final Pattern CSTAT_PATTERN = Pattern.compile("\\b([1-9]\\d{2})\\b");

    private static final Set<String> UFS_VALIDAS = Set.of(
            "AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG",
            "PA", "PB", "PR", "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"
    );

    private static final Set<String> CSOSN_VALIDOS = Set.of(
            "101", "102", "103", "201", "202", "203", "300", "400", "500", "900"
    );

    private static final Set<String> CFOP_SAIDA_INTERNO = Set.of(
            "5101", "5102", "5103", "5104", "5401", "5403", "5405", "5656", "5929", "5949"
    );

    private static final Set<String> CFOP_SAIDA_INTERESTADUAL = Set.of(
            "6101", "6102", "6103", "6104", "6108", "6401", "6403", "6404", "6656", "6949"
    );

    private static final Set<String> ORIGENS_VALIDAS = Set.of("0", "1", "2", "3", "4", "5", "6", "7", "8");

    private static final Set<String> CFOPS_EXIGEM_ST = Set.of("5401", "5403", "5405", "6401", "6403", "6404");

    private record RegraFiscalAutopeca(
            List<String> palavrasChave,
            String ncm,
            String cest,
            String cfop,
            String csosn,
            String unidade,
            String motivo
    ) {}

    private static final List<RegraFiscalAutopeca> REGRAS_FISCAIS = List.of(
            new RegraFiscalAutopeca(List.of("pastilha", "lona de freio", "sapata", "cilindro mestre", "cilindro de roda", "pinca", "flexivel freio"),
                    "87083090", "0106200", "5405", "500", "JG", "Sistema de freios (Autopeças ST)"),
            new RegraFiscalAutopeca(List.of("disco de freio", "disco freio", "tambor de freio", "tambor freio"),
                    "87083019", "0106200", "5405", "500", "PR", "Discos/tambores de freio (Autopeças ST)"),
            new RegraFiscalAutopeca(List.of("amortecedor", "mola helicoidal", "batente", "coxim", "bandeja", "bieleta", "pivo", "bucha", "suspensao"),
                    "87088000", "0106500", "5405", "500", "UN", "Sistema de suspensão (Autopeças ST)"),
            new RegraFiscalAutopeca(List.of("filtro de oleo", "filtro oleo", "filtro combustivel", "filtro de combustivel"),
                    "84212300", "0101800", "5405", "500", "UN", "Filtros de óleo/combustível (Autopeças ST)"),
            new RegraFiscalAutopeca(List.of("filtro de ar", "filtro ar", "filtro cabine", "ar condicionado"),
                    "84213100", "0101800", "5405", "500", "UN", "Filtros de ar/cabine (Autopeças ST)"),
            new RegraFiscalAutopeca(List.of("oleo", "lubrificante", "fluido", "atf", "5w30", "5w40", "10w40", "15w40", "0w20", "20w50"),
                    "27101932", "0600500", "5405", "500", "LT", "Óleo lubrificante automotivo (ST Lubrificantes)"),
            new RegraFiscalAutopeca(List.of("bateria", "60ah", "50ah", "70ah", "45ah"),
                    "85071090", "0105300", "5405", "500", "UN", "Bateria/acumulador automotivo (ST)"),
            new RegraFiscalAutopeca(List.of("vela", "ignicao", "cabo de vela", "bobina"),
                    "85111000", "0103200", "5405", "500", "JG", "Sistema de ignição (ST)"),
            new RegraFiscalAutopeca(List.of("alternador", "motor de partida", "arranque", "sensor", "sonda lambda", "rele", "fusivel", "chicote"),
                    "85115010", "0103200", "5405", "500", "UN", "Componente elétrico automotivo (ST)"),
            new RegraFiscalAutopeca(List.of("farol", "lanterna", "pisca", "milha", "neblina"),
                    "85122011", "0103300", "5405", "500", "UN", "Iluminação automotiva (ST)"),
            new RegraFiscalAutopeca(List.of("lampada", "led", "h4", "h7", "h1", "h11", "xenon"),
                    "85392110", "0104000", "5405", "500", "PAR", "Lâmpada automotiva (ST)"),
            new RegraFiscalAutopeca(List.of("correia dentada", "kit correia", "correia poly", "tensor", "polia"),
                    "40103500", "0100700", "5405", "500", "KT", "Correias/tensores do motor (ST)"),
            new RegraFiscalAutopeca(List.of("bomba d'agua", "bomba de agua", "bomba agua", "bomba combustivel", "bomba de oleo"),
                    "84133090", "0101400", "5405", "500", "UN", "Bomba automotiva (ST)"),
            new RegraFiscalAutopeca(List.of("radiador", "valvula termostatica", "reservatorio", "aditivo", "mangueira", "eletroventilador", "ventoinha"),
                    "87089100", "0106600", "5405", "500", "UN", "Sistema de arrefecimento (ST)"),
            new RegraFiscalAutopeca(List.of("escapamento", "abafador", "silencioso", "catalisador", "ponteira", "coletor", "downpipe"),
                    "87089200", "0106700", "5405", "500", "UN", "Sistema de escapamento (ST)"),
            new RegraFiscalAutopeca(List.of("caixa de direcao", "terminal de direcao", "terminal direcao", "barra axial", "bomba direcao", "direcao"),
                    "87089490", "0106800", "5405", "500", "UN", "Sistema de direção (ST)"),
            new RegraFiscalAutopeca(List.of("embreagem", "kit embreagem", "plato", "disco embreagem", "atuador"),
                    "87089300", "0106700", "5405", "500", "KT", "Sistema de embreagem (ST)"),
            new RegraFiscalAutopeca(List.of("rolamento", "cubo de roda", "cubo roda", "homocinetica", "tulipa", "trizeta"),
                    "84821010", "0102100", "5405", "500", "UN", "Rolamento/cubo de roda (ST)"),
            new RegraFiscalAutopeca(List.of("junta", "retentor", "pistao", "anel", "bronzina", "comando", "valvula", "cabecote", "tucho"),
                    "84099190", "0101200", "5405", "500", "UN", "Componentes internos de motor (ST)"),
            new RegraFiscalAutopeca(List.of("palheta", "limpador", "tapete", "capa", "calota", "aerofolio", "friso", "rack", "alarme", "som", "multimidia"),
                    "87089990", "", "5102", "102", "UN", "Acessório automotivo (Tributação normal Simples)")
    );

    private static final Map<String, DiagnosticoRejeicaoDTO> BASE_REJEICOES_SEFAZ = criarBaseRejeicoes();

    private final CpfValidator cpfValidator;

    @Value("${app.fiscal.emitente.cnpj:24642205000139}")
    private String emitenteCnpj = "24642205000139";

    @Value("${app.fiscal.emitente.uf:SP}")
    private String emitenteUf = "SP";

    @Value("${app.fiscal.emitente.crt:1}")
    private String emitenteCrt = "1";

    public FiscalValidationService(CpfValidator cpfValidator) {
        this.cpfValidator = cpfValidator;
    }

    // ==================== VALIDADORES PRIMITIVOS ====================

    public boolean isCpfValido(String cpfRaw) {
        return cpfValidator.isValido(cpfRaw);
    }

    public boolean isCnpjValido(String cnpjRaw) {
        if (cnpjRaw == null) return false;
        String cnpj = cnpjRaw.replaceAll("\\D", "");
        if (cnpj.length() != 14) return false;
        if (cnpj.chars().distinct().count() == 1) return false;

        int[] w1 = {5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2};
        int[] w2 = {6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2};

        int sum1 = 0;
        for (int i = 0; i < 12; i++) {
            sum1 += (cnpj.charAt(i) - '0') * w1[i];
        }
        int rem1 = sum1 % 11;
        int d1 = rem1 < 2 ? 0 : 11 - rem1;
        if (d1 != (cnpj.charAt(12) - '0')) return false;

        int sum2 = 0;
        for (int i = 0; i < 13; i++) {
            sum2 += (cnpj.charAt(i) - '0') * w2[i];
        }
        int rem2 = sum2 % 11;
        int d2 = rem2 < 2 ? 0 : 11 - rem2;
        return d2 == (cnpj.charAt(13) - '0');
    }

    public boolean isCpfOuCnpjValido(String docRaw) {
        if (docRaw == null || docRaw.isBlank()) return false;
        String digits = docRaw.replaceAll("\\D", "");
        if (digits.length() == 11) return isCpfValido(digits);
        if (digits.length() == 14) return isCnpjValido(digits);
        return false;
    }

    public boolean isNcmValido(String ncmRaw) {
        if (ncmRaw == null || ncmRaw.isBlank()) return false;
        String ncm = ncmRaw.replaceAll("\\D", "");
        if (ncm.length() != 8) return false;
        if (ncm.chars().distinct().count() == 1) return false; // bloqueia 00000000, 99999999, etc.
        int cap = Integer.parseInt(ncm.substring(0, 2));
        return cap >= 1 && cap <= 97;
    }

    public boolean isCestValido(String cestRaw) {
        if (cestRaw == null || cestRaw.isBlank()) return false;
        String cest = cestRaw.replaceAll("\\D", "");
        if (cest.length() != 7) return false;
        if (cest.chars().distinct().count() == 1) return false;
        int seg = Integer.parseInt(cest.substring(0, 2));
        return seg >= 1 && seg <= 28;
    }

    public boolean isCfopValido(String cfopRaw) {
        if (cfopRaw == null || cfopRaw.isBlank()) return false;
        String cfop = cfopRaw.replaceAll("\\D", "");
        return CFOP_SAIDA_INTERNO.contains(cfop) || CFOP_SAIDA_INTERESTADUAL.contains(cfop);
    }

    public boolean isCsosnValido(String csosnRaw) {
        if (csosnRaw == null || csosnRaw.isBlank()) return false;
        return CSOSN_VALIDOS.contains(csosnRaw.replaceAll("\\D", ""));
    }

    public boolean isOrigemValida(String origemRaw) {
        if (origemRaw == null || origemRaw.isBlank()) return false;
        return ORIGENS_VALIDAS.contains(origemRaw.trim());
    }

    public boolean isUnidadeValida(String unRaw) {
        if (unRaw == null || unRaw.isBlank()) return false;
        String un = unRaw.trim().toUpperCase(Locale.ROOT);
        return un.length() <= 6 && un.matches("[A-Z0-9]+");
    }

    public boolean isUfValida(String ufRaw) {
        if (ufRaw == null || ufRaw.isBlank()) return false;
        return UFS_VALIDAS.contains(ufRaw.trim().toUpperCase(Locale.ROOT));
    }

    public boolean isCepValido(String cepRaw) {
        if (cepRaw == null || cepRaw.isBlank()) return false;
        String cep = cepRaw.replaceAll("\\D", "");
        return cep.length() == 8 && cep.chars().distinct().count() > 1;
    }

    public String resolverCfopOperacao(String cfopBaseRaw, String modelo, String ufDestino) {
        String cfop = cfopBaseRaw != null ? cfopBaseRaw.replaceAll("\\D", "") : "5102";
        if (cfop.length() != 4) cfop = "5102";
        if ("NFCE".equalsIgnoreCase(modelo)) {
            if (cfop.startsWith("6")) {
                return "5" + cfop.substring(1);
            }
            return cfop;
        }
        boolean interestadual = ufDestino != null && !ufDestino.isBlank()
                && !ufDestino.trim().equalsIgnoreCase(emitenteUf);
        if (interestadual && cfop.startsWith("5")) {
            if ("5405".equals(cfop)) return "6404";
            return "6" + cfop.substring(1);
        }
        if (!interestadual && cfop.startsWith("6")) {
            if ("6404".equals(cfop)) return "5405";
            return "5" + cfop.substring(1);
        }
        return cfop;
    }

    // ==================== SUGESTÃO FISCAL INTELIGENTE (AUTOPEÇAS) ====================

    public SugestaoFiscalProdutoDTO sugerirDadosFiscaisProduto(String nomeProduto, String categoriaSlug) {
        String texto = normalizarTexto((nomeProduto != null ? nomeProduto : "") + " " + (categoriaSlug != null ? categoriaSlug : ""));
        for (RegraFiscalAutopeca regra : REGRAS_FISCAIS) {
            for (String kw : regra.palavrasChave()) {
                if (texto.contains(normalizarTexto(kw))) {
                    return new SugestaoFiscalProdutoDTO(
                            regra.ncm(),
                            regra.cest(),
                            regra.cfop(),
                            regra.csosn(),
                            "0",
                            regra.unidade(),
                            regra.motivo()
                    );
                }
            }
        }
        return new SugestaoFiscalProdutoDTO(
                "87089990",
                "",
                "5102",
                "102",
                "0",
                "UN",
                "Classificação padrão autopeças (Partes e acessórios de veículos — Simples Nacional)"
        );
    }

    // ==================== TRAVA PREVENTIVA NO CADASTRO DE PRODUTOS ====================

    /**
     * Normaliza e valida os campos fiscais ao salvar/editar um produto.
     * Preenche automaticamente NCM faltante com o motor de autopeças e bloqueia códigos claramente inválidos
     * para impedir que o cadastro gere rejeições futuras na SEFAZ.
     */
    public void sanitizarEValidarProdutoParaCadastro(Produto produto, String categoriaSlug) {
        SugestaoFiscalProdutoDTO sugestao = sugerirDadosFiscaisProduto(produto.getName(), categoriaSlug);

        // NCM
        String ncmRaw = produto.getNcm();
        boolean autoSugeriuNcm = (ncmRaw == null || ncmRaw.isBlank());
        if (autoSugeriuNcm) {
            produto.setNcm(sugestao.ncm());
        } else {
            String ncmLimpo = ncmRaw.replaceAll("\\D", "");
            if (!isNcmValido(ncmLimpo)) {
                throw new RegraNegocioException(
                        "NCM inválido ('" + ncmRaw + "'). Informe exatamente 8 dígitos válidos da tabela TIPI (ex.: "
                                + sugestao.ncm() + " — " + sugestao.motivoRegra() + ").");
            }
            produto.setNcm(ncmLimpo);
        }

        // Se NCM veio em branco e CFOP/CSOSN estavam nos valores genéricos padrão (5102/102), aplica regra completa de autopeça
        boolean cfopGenericoOuVazio = produto.getCfop() == null || produto.getCfop().isBlank() || "5102".equals(digits(produto.getCfop()));
        boolean csosnGenericoOuVazio = produto.getCsosn() == null || produto.getCsosn().isBlank() || "102".equals(digits(produto.getCsosn()));
        if (autoSugeriuNcm && cfopGenericoOuVazio && csosnGenericoOuVazio) {
            produto.setCfop(sugestao.cfop());
            produto.setCsosn(sugestao.csosn());
        }

        // CFOP
        String cfopRaw = produto.getCfop();
        if (cfopRaw == null || cfopRaw.isBlank()) {
            produto.setCfop(sugestao.cfop());
        } else {
            String cfopLimpo = cfopRaw.replaceAll("\\D", "");
            if (!isCfopValido(cfopLimpo)) {
                throw new RegraNegocioException(
                        "CFOP inválido ('" + cfopRaw + "'). Use um CFOP de saída válido (ex.: 5102 venda normal ou 5405 venda com ST).");
            }
            produto.setCfop(cfopLimpo);
        }

        // CSOSN (Simples Nacional CRT=1)
        String csosnRaw = produto.getCsosn();
        if (csosnRaw == null || csosnRaw.isBlank()) {
            produto.setCsosn("5405".equals(produto.getCfop()) ? "500" : sugestao.csosn());
        } else {
            String csosnLimpo = csosnRaw.replaceAll("\\D", "");
            if (!isCsosnValido(csosnLimpo)) {
                throw new RegraNegocioException(
                        "CSOSN inválido ('" + csosnRaw + "') para Simples Nacional. Valores aceitos: 101, 102, 103, 201, 202, 203, 300, 400, 500 ou 900.");
            }
            produto.setCsosn(csosnLimpo);
        }

        // CEST
        String cestRaw = produto.getCest();
        if (cestRaw != null && !cestRaw.isBlank()) {
            String cestLimpo = cestRaw.replaceAll("\\D", "");
            if (!isCestValido(cestLimpo)) {
                throw new RegraNegocioException(
                        "CEST inválido ('" + cestRaw + "'). Quando informado, o CEST deve ter exatamente 7 dígitos (ex.: 0106200).");
            }
            produto.setCest(cestLimpo);
        } else if ("500".equals(produto.getCsosn()) && sugestao.cest() != null && !sugestao.cest().isBlank()) {
            // Se o produto usa CSOSN 500 (ST) e temos CEST autopeças conhecido, auto-preenche para evitar Rejeição 806!
            produto.setCest(sugestao.cest());
        } else {
            produto.setCest(null);
        }

        // Origem
        String origemRaw = produto.getOrigem();
        if (origemRaw == null || origemRaw.isBlank()) {
            produto.setOrigem("0");
        } else {
            String origemLimpa = origemRaw.trim();
            if (!isOrigemValida(origemLimpa)) {
                throw new RegraNegocioException("Origem ICMS inválida ('" + origemRaw + "'). Informe um dígito de 0 a 8 (0 = Nacional).");
            }
            produto.setOrigem(origemLimpa);
        }

        // Unidade Comercial
        String unRaw = produto.getUnidadeComercial();
        if (unRaw == null || unRaw.isBlank()) {
            produto.setUnidadeComercial(sugestao.unidadeComercial());
        } else {
            String unLimpa = unRaw.trim().toUpperCase(Locale.ROOT);
            if (!isUnidadeValida(unLimpa)) {
                throw new RegraNegocioException("Unidade comercial inválida ('" + unRaw + "'). Use de 1 a 6 caracteres alfanuméricos (ex.: UN, PC, JG, LT, KT).");
            }
            produto.setUnidadeComercial(unLimpa);
        }
    }

    // ==================== AUDITORIA FISCAL DE PRODUTO ====================

    public ProdutoAuditoriaFiscalDTO auditarProduto(Produto p) {
        String catSlug = p.getCategory() != null ? p.getCategory().getSlug() : "";
        String catNome = p.getCategory() != null ? p.getCategory().getName() : "Sem categoria";
        SugestaoFiscalProdutoDTO sugestao = sugerirDadosFiscaisProduto(p.getName(), catSlug);

        List<String> erros = new ArrayList<>();
        List<String> alertas = new ArrayList<>();

        if (!isNcmValido(p.getNcm())) {
            erros.add(p.getNcm() == null || p.getNcm().isBlank()
                    ? "NCM não informado (obrigatório na SEFAZ)."
                    : "NCM '" + p.getNcm() + "' inválido (precisa ter 8 dígitos válidos).");
        }

        if (!isCfopValido(p.getCfop())) {
            erros.add("CFOP '" + safe(p.getCfop()) + "' inválido para saída de mercadoria.");
        }

        if (!isCsosnValido(p.getCsosn())) {
            erros.add("CSOSN '" + safe(p.getCsosn()) + "' inválido para Simples Nacional (CRT=1).");
        }

        if (!isOrigemValida(p.getOrigem())) {
            erros.add("Origem ICMS '" + safe(p.getOrigem()) + "' inválida (use 0 a 8).");
        }

        if (!isUnidadeValida(p.getUnidadeComercial())) {
            erros.add("Unidade comercial '" + safe(p.getUnidadeComercial()) + "' inválida (use UN, PC, JG, LT, etc.).");
        }

        if (p.getCest() != null && !p.getCest().isBlank() && !isCestValido(p.getCest())) {
            erros.add("CEST '" + p.getCest() + "' inválido (deve ter exatamente 7 dígitos).");
        }

        boolean exigeCest = "500".equals(digits(p.getCsosn())) || CFOPS_EXIGEM_ST.contains(digits(p.getCfop()));
        if (exigeCest && !isCestValido(p.getCest())) {
            erros.add("Produto com Substituição Tributária (CSOSN 500 / CFOP 5405) exige CEST de 7 dígitos (evita Rejeição 806).");
        }

        if ("500".equals(digits(p.getCsosn())) && "5102".equals(digits(p.getCfop()))) {
            alertas.add("CSOSN 500 (ST) normalmente utiliza CFOP 5405 em vez de 5102.");
        }
        if ("102".equals(digits(p.getCsosn())) && "5405".equals(digits(p.getCfop()))) {
            alertas.add("CFOP 5405 (ST) normalmente utiliza CSOSN 500 em vez de 102.");
        }

        if (p.getPrice() == null || p.getPrice().compareTo(BigDecimal.ZERO) <= 0) {
            erros.add("Preço de venda deve ser maior que R$ 0,00.");
        }

        return new ProdutoAuditoriaFiscalDTO(
                p.getId(),
                p.getName(),
                p.getSlug(),
                p.getSku(),
                catNome,
                p.getPrice(),
                p.getNcm(),
                p.getCest(),
                p.getCfop(),
                p.getCsosn(),
                p.getOrigem(),
                p.getUnidadeComercial(),
                erros.isEmpty(),
                erros,
                alertas,
                sugestao
        );
    }

    // ==================== PRÉ-VALIDAÇÃO COMPLETA DE VENDA/PEDIDO ====================

    public FiscalPreValidacaoResponse validarPedidoParaEmissao(Pedido pedido,
                                                               String modeloRaw,
                                                               Map<String, Produto> produtosPorSlug) {
        String modelo = (modeloRaw != null && !modeloRaw.isBlank())
                ? modeloRaw.trim().toUpperCase(Locale.ROOT)
                : (pedido.getCanalVenda() != null && "BALCAO".equals(pedido.getCanalVenda().name()) ? "NFCE" : "NFE");

        List<ValidacaoIssueDTO> erros = new ArrayList<>();
        List<ValidacaoIssueDTO> alertas = new ArrayList<>();

        // 1. Emitente
        if (!isCnpjValido(emitenteCnpj)) {
            erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "EMITENTE", null, "Emitente GuinaCar", "emitenteCnpj",
                    "CNPJ do emitente configurado (" + emitenteCnpj + ") é inválido.", "Configure FISCAL_EMITENTE_CNPJ válido."));
        }
        if (!isUfValida(emitenteUf)) {
            erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "EMITENTE", null, "Emitente GuinaCar", "emitenteUf",
                    "UF do emitente (" + emitenteUf + ") é inválida.", "Configure FISCAL_EMITENTE_UF=SP."));
        }

        // 2. Destinatário
        String nomeCli = pedido.getClienteNomeAvulso() != null && !pedido.getClienteNomeAvulso().isBlank()
                ? pedido.getClienteNomeAvulso().trim()
                : (pedido.getUsuario() != null ? pedido.getUsuario().getNome() : "");
        String docCli = pedido.getCpfNota() != null && !pedido.getCpfNota().isBlank()
                ? pedido.getCpfNota().replaceAll("\\D", "")
                : (pedido.getUsuario() != null && !CONSUMIDOR_FINAL_EMAIL.equalsIgnoreCase(pedido.getUsuario().getEmail())
                && pedido.getUsuario().getDocumentoPrincipal() != null
                ? pedido.getUsuario().getDocumentoPrincipal().replaceAll("\\D", "")
                : "");

        if ("NFE".equals(modelo)) {
            if (nomeCli == null || nomeCli.trim().length() < 2) {
                erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "DESTINATARIO", pedido.getId(), "Cliente", "nome",
                        "NF-e (Modelo 55) exige o nome ou razão social completo do destinatário.", "Preencha o nome do cliente no painel."));
            }
            if (!isCpfOuCnpjValido(docCli)) {
                erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "DESTINATARIO", pedido.getId(), safe(nomeCli), "cpfCnpj",
                        docCli.isEmpty()
                                ? "NF-e (Modelo 55) exige CPF (11 dígitos) ou CNPJ (14 dígitos) válido do destinatário."
                                : "CPF/CNPJ do destinatário ('" + docCli + "') possui dígitos verificadores inválidos (evita Rejeição 209/237).",
                        "Corrija o CPF ou CNPJ do cliente antes de transmitir."));
            }
            if (!isCepValido(pedido.getCep())) {
                erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "DESTINATARIO", pedido.getId(), safe(nomeCli), "cep",
                        "NF-e (Modelo 55) exige CEP válido de 8 dígitos do destinatário.", "Informe o CEP completo (ex.: 06445060)."));
            }
            if (pedido.getLogradouro() == null || pedido.getLogradouro().trim().length() < 2) {
                erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "DESTINATARIO", pedido.getId(), safe(nomeCli), "logradouro",
                        "NF-e (Modelo 55) exige logradouro/rua do destinatário.", "Informe a rua/avenida do cliente."));
            }
            if (pedido.getCidade() == null || pedido.getCidade().trim().length() < 2) {
                erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "DESTINATARIO", pedido.getId(), safe(nomeCli), "cidade",
                        "NF-e (Modelo 55) exige município/cidade do destinatário.", "Informe a cidade do cliente."));
            }
            if (!isUfValida(pedido.getEstado())) {
                erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "DESTINATARIO", pedido.getId(), safe(nomeCli), "estado",
                        "NF-e (Modelo 55) exige UF válida (ex.: SP, RJ, MG).", "Selecione a UF válida do destinatário."));
            }
        } else {
            // NFC-e (Modelo 65)
            if (!docCli.isEmpty() && !isCpfOuCnpjValido(docCli)) {
                erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "DESTINATARIO", pedido.getId(), safe(nomeCli), "cpfCnpj",
                        "CPF/CNPJ informado na NFC-e ('" + docCli + "') é inválido (evita Rejeição 237).",
                        "Corrija o CPF/CNPJ ou remova para emitir ao Consumidor Final."));
            }
            if (pedido.getTotal() != null && pedido.getTotal().compareTo(LIMITE_NFCE_SEM_CPF_SP) >= 0 && !isCpfOuCnpjValido(docCli)) {
                erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "DESTINATARIO", pedido.getId(), safe(nomeCli), "cpfCnpj",
                        "Vendas NFC-e a partir de R$ 10.000,00 em SP exigem identificação de CPF/CNPJ do destinatário (Rejeição 751).",
                        "Informe o CPF ou CNPJ válido do cliente."));
            }
        }

        // 3. Itens e Produtos
        List<ItemFiscalEditDTO> itensEdit = new ArrayList<>();
        BigDecimal somaBrutoItens = BigDecimal.ZERO;
        BigDecimal somaDescItens = BigDecimal.ZERO;

        if (pedido.getItens() == null || pedido.getItens().isEmpty()) {
            erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "TOTAL", pedido.getId(), "Venda #" + pedido.getId(), "itens",
                    "A venda não possui itens vinculados.", "Verifique os itens do pedido."));
        } else {
            for (ItemPedido it : pedido.getItens()) {
                Produto prod = produtosPorSlug != null ? produtosPorSlug.get(it.getProdutoSlug()) : null;
                String catSlug = prod != null && prod.getCategory() != null ? prod.getCategory().getSlug() : "";
                SugestaoFiscalProdutoDTO sug = sugerirDadosFiscaisProduto(
                        prod != null ? prod.getName() : it.getNome(), catSlug);

                List<String> pendItem = new ArrayList<>();
                String ncm = prod != null ? prod.getNcm() : null;
                String cest = prod != null ? prod.getCest() : null;
                String cfop = prod != null ? prod.getCfop() : "5102";
                String csosn = prod != null ? prod.getCsosn() : "102";
                String origem = prod != null ? prod.getOrigem() : "0";
                String un = prod != null ? prod.getUnidadeComercial() : "UN";
                Long prodId = prod != null ? prod.getId() : null;

                if (prod == null) {
                    alertas.add(new ValidacaoIssueDTO("ALERTA", "PRODUTO", null, it.getNome(), "produto",
                            "Produto '" + it.getNome() + "' não encontrado no catálogo ativo; serão usados dados padrão (" + sug.ncm() + ").",
                            "Cadastre ou reative o produto se desejar personalizar o NCM."));
                } else {
                    if (!isNcmValido(ncm)) {
                        String msg = "Item '" + prod.getName() + "': NCM inválido ou ausente ('" + safe(ncm) + "').";
                        pendItem.add(msg);
                        erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "PRODUTO", prodId, prod.getName(), "ncm", msg,
                                "Sugestão: " + sug.ncm() + " (" + sug.motivoRegra() + ")"));
                    }
                    if (!isCfopValido(cfop)) {
                        String msg = "Item '" + prod.getName() + "': CFOP inválido ('" + safe(cfop) + "').";
                        pendItem.add(msg);
                        erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "PRODUTO", prodId, prod.getName(), "cfop", msg,
                                "Use 5102 (normal) ou 5405 (ST)."));
                    }
                    if (!isCsosnValido(csosn)) {
                        String msg = "Item '" + prod.getName() + "': CSOSN inválido ('" + safe(csosn) + "').";
                        pendItem.add(msg);
                        erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "PRODUTO", prodId, prod.getName(), "csosn", msg,
                                "Use 102 (tributado Simples) ou 500 (ICMS-ST retido)."));
                    }
                    if (!isOrigemValida(origem)) {
                        String msg = "Item '" + prod.getName() + "': Origem ICMS inválida ('" + safe(origem) + "').";
                        pendItem.add(msg);
                        erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "PRODUTO", prodId, prod.getName(), "origem", msg, "Use 0 (Nacional)."));
                    }
                    if (!isUnidadeValida(un)) {
                        String msg = "Item '" + prod.getName() + "': Unidade comercial inválida ('" + safe(un) + "').";
                        pendItem.add(msg);
                        erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "PRODUTO", prodId, prod.getName(), "unidadeComercial", msg, "Use UN, PC, JG ou LT."));
                    }
                    if (cest != null && !cest.isBlank() && !isCestValido(cest)) {
                        String msg = "Item '" + prod.getName() + "': CEST inválido ('" + cest + "').";
                        pendItem.add(msg);
                        erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "PRODUTO", prodId, prod.getName(), "cest", msg,
                                sug.cest() != null && !sug.cest().isBlank() ? "Sugestão: " + sug.cest() : "Informe 7 dígitos ou limpe se não for ST."));
                    }
                    boolean exigeCest = "500".equals(digits(csosn)) || CFOPS_EXIGEM_ST.contains(digits(cfop));
                    if (exigeCest && !isCestValido(cest)) {
                        String msg = "Item '" + prod.getName() + "': ST (CSOSN 500 / CFOP 5405) exige CEST de 7 dígitos (evita Rejeição 806).";
                        pendItem.add(msg);
                        erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "PRODUTO", prodId, prod.getName(), "cest", msg,
                                sug.cest() != null && !sug.cest().isBlank() ? "Sugestão: " + sug.cest() : "Informe o CEST ou altere para CSOSN 102 / CFOP 5102."));
                    }
                }

                if (it.getQuantidade() == null || it.getQuantidade() <= 0) {
                    String msg = "Item '" + it.getNome() + "': quantidade inválida.";
                    pendItem.add(msg);
                    erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "PRODUTO", prodId, it.getNome(), "quantidade", msg, "Quantidade deve ser maior que zero."));
                }
                if (it.getPrecoUnitario() == null || it.getPrecoUnitario().compareTo(BigDecimal.ZERO) <= 0) {
                    String msg = "Item '" + it.getNome() + "': preço unitário deve ser maior que zero.";
                    pendItem.add(msg);
                    erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "PRODUTO", prodId, it.getNome(), "precoUnitario", msg, "Valor unitário inválido."));
                } else if (it.getQuantidade() != null && it.getQuantidade() > 0) {
                    BigDecimal bruto = it.getPrecoUnitario().multiply(BigDecimal.valueOf(it.getQuantidade())).setScale(2, RoundingMode.HALF_UP);
                    somaBrutoItens = somaBrutoItens.add(bruto);
                    if (it.getDescontoItem() != null && it.getDescontoItem().compareTo(BigDecimal.ZERO) > 0) {
                        somaDescItens = somaDescItens.add(it.getDescontoItem());
                        if (it.getDescontoItem().compareTo(bruto) >= 0) {
                            String msg = "Item '" + it.getNome() + "': desconto no item não pode ser maior ou igual ao valor bruto do item.";
                            pendItem.add(msg);
                            erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "TOTAL", prodId, it.getNome(), "descontoItem", msg, "Revise o desconto do item."));
                        }
                    }
                }

                itensEdit.add(new ItemFiscalEditDTO(
                        prodId,
                        it.getProdutoSlug(),
                        prod != null ? prod.getName() : it.getNome(),
                        prod != null ? prod.getSku() : null,
                        it.getQuantidade(),
                        it.getPrecoUnitario(),
                        ncm,
                        cest,
                        cfop,
                        csosn,
                        origem,
                        un,
                        pendItem.isEmpty(),
                        pendItem,
                        sug
                ));
            }
        }

        // 4. Coerência Matemática dos Totais (evita Rejeição 610 / 564)
        BigDecimal total = pedido.getTotal() != null ? pedido.getTotal() : BigDecimal.ZERO;
        if (total.compareTo(BigDecimal.ZERO) <= 0) {
            erros.add(new ValidacaoIssueDTO("BLOQUEANTE", "TOTAL", pedido.getId(), "Venda #" + pedido.getId(), "total",
                    "Valor total da nota fiscal deve ser maior que R$ 0,00.", "Verifique os valores da venda."));
        } else if (somaBrutoItens.compareTo(BigDecimal.ZERO) > 0) {
            BigDecimal frete = pedido.getFrete() != null ? pedido.getFrete() : BigDecimal.ZERO;
            BigDecimal descGlobal = pedido.getDesconto() != null ? pedido.getDesconto() : BigDecimal.ZERO;
            BigDecimal esperadoComDescGlobal = somaBrutoItens.add(frete).subtract(descGlobal).setScale(2, RoundingMode.HALF_UP);
            BigDecimal esperadoComDescItens = somaBrutoItens.add(frete).subtract(somaDescItens).setScale(2, RoundingMode.HALF_UP);
            BigDecimal diff1 = total.subtract(esperadoComDescGlobal).abs();
            BigDecimal diff2 = total.subtract(esperadoComDescItens).abs();
            if (diff1.compareTo(new BigDecimal("0.10")) > 0 && diff2.compareTo(new BigDecimal("0.10")) > 0) {
                alertas.add(new ValidacaoIssueDTO("ALERTA", "TOTAL", pedido.getId(), "Venda #" + pedido.getId(), "total",
                        "Pequena diferença detectada entre soma dos itens (" + somaBrutoItens + ") e total do pedido (" + total + "). O sistema ajustará o rateio de desconto no XML.",
                        "Confira se houve desconto misto (item + cupom)."));
            }
        }

        DestinatarioFiscalEditDTO destDto = new DestinatarioFiscalEditDTO(
                pedido.getId(),
                nomeCli,
                docCli,
                pedido.getCep(),
                pedido.getLogradouro(),
                pedido.getNumero(),
                pedido.getBairro(),
                pedido.getCidade(),
                pedido.getEstado()
        );

        return new FiscalPreValidacaoResponse(
                pedido.getId(),
                modelo,
                pedido.getCanalVenda() != null ? pedido.getCanalVenda().name() : "ONLINE",
                erros.isEmpty(),
                erros.size(),
                alertas.size(),
                erros,
                alertas,
                destDto,
                itensEdit
        );
    }

    // ==================== DIAGNÓSTICO INTELIGENTE DE REJEIÇÕES SEFAZ ====================

    public DiagnosticoRejeicaoDTO diagnosticarRejeicao(String codigoSefazRaw, String mensagemRetorno) {
        String codigo = extrairCodigoSefaz(codigoSefazRaw, mensagemRetorno);
        if (codigo != null && BASE_REJEICOES_SEFAZ.containsKey(codigo)) {
            return BASE_REJEICOES_SEFAZ.get(codigo);
        }

        String msgLower = normalizarTexto(mensagemRetorno);
        if (msgLower.contains("ncm")) {
            return BASE_REJEICOES_SEFAZ.get("778");
        }
        if (msgLower.contains("cest")) {
            return BASE_REJEICOES_SEFAZ.get("806");
        }
        if (msgLower.contains("cfop")) {
            return BASE_REJEICOES_SEFAZ.get("772");
        }
        if (msgLower.contains("cpf") || msgLower.contains("cnpj") || msgLower.contains("destinatario")) {
            return BASE_REJEICOES_SEFAZ.get("237");
        }
        if (msgLower.contains("duplicidade")) {
            return BASE_REJEICOES_SEFAZ.get("204");
        }
        if (msgLower.contains("certificado") || msgLower.contains("csc") || msgLower.contains("token")) {
            return BASE_REJEICOES_SEFAZ.get("297");
        }
        if (msgLower.contains("total") || msgLower.contains("somatorio") || msgLower.contains("desconto")) {
            return BASE_REJEICOES_SEFAZ.get("610");
        }

        return new DiagnosticoRejeicaoDTO(
                codigo != null ? codigo : "N/A",
                "OUTRO",
                "Rejeição retornada pela SEFAZ",
                mensagemRetorno != null && !mensagemRetorno.isBlank()
                        ? mensagemRetorno
                        : "A SEFAZ retornou erro na validação do documento fiscal.",
                "Revise a pré-validação dos itens e destinatário abaixo e clique em 'Reemitir Nota'.",
                true
        );
    }

    public String extrairCodigoSefaz(String codigoRaw, String mensagem) {
        if (codigoRaw != null && !codigoRaw.isBlank()) {
            String digits = codigoRaw.replaceAll("\\D", "");
            if (digits.length() == 3) return digits;
        }
        if (mensagem != null && !mensagem.isBlank()) {
            Matcher m = CSTAT_PATTERN.matcher(mensagem);
            while (m.find()) {
                String cand = m.group(1);
                if (BASE_REJEICOES_SEFAZ.containsKey(cand)) {
                    return cand;
                }
            }
            Matcher m2 = Pattern.compile("(?:rejei[cç][aã]o|cstat|c[oó]digo)[:\\s#-]*([1-9]\\d{2})", Pattern.CASE_INSENSITIVE).matcher(mensagem);
            if (m2.find()) {
                return m2.group(1);
            }
        }
        return null;
    }

    private static Map<String, DiagnosticoRejeicaoDTO> criarBaseRejeicoes() {
        Map<String, DiagnosticoRejeicaoDTO> m = new LinkedHashMap<>();
        m.put("204", new DiagnosticoRejeicaoDTO("204", "NUMERACAO", "Duplicidade de NF-e/NFC-e",
                "Este número/referência de nota já foi transmitido anteriormente para a SEFAZ.",
                "Clique em 'Consultar SEFAZ' ou em 'Reemitir com Nova Referência' para gerar um novo número.", true));
        m.put("209", new DiagnosticoRejeicaoDTO("209", "CLIENTE", "IE do Emitente ou Destinatário inválida",
                "A Inscrição Estadual ou documento do destinatário não bate com o cadastro na SEFAZ.",
                "Revise o CPF/CNPJ e UF do destinatário no formulário abaixo e reemita.", true));
        m.put("215", new DiagnosticoRejeicaoDTO("215", "PRODUTO", "Falha no Schema XML",
                "Algum campo obrigatório (NCM, CEP, unidade ou descrição) veio fora do formato exigido pelo XML 4.00.",
                "Corrija os campos sinalizados na pré-validação abaixo e clique em 'Reemitir Nota'.", true));
        m.put("225", new DiagnosticoRejeicaoDTO("225", "PRODUTO", "Falha no Schema XML do lote de NF-e",
                "Um ou mais itens contêm caracteres ou tamanhos fora do padrão da SEFAZ.",
                "Verifique NCM, CEST, Unidade e endereço do cliente na lista abaixo e reemita.", true));
        m.put("232", new DiagnosticoRejeicaoDTO("232", "CLIENTE", "IE do Destinatário não informada",
                "Destinatário CNPJ contribuinte exige Inscrição Estadual ou marcação como Consumidor Final.",
                "Confirme o CPF/CNPJ do cliente e reemita como Consumidor Final.", true));
        m.put("237", new DiagnosticoRejeicaoDTO("237", "CLIENTE", "CPF ou CNPJ do destinatário inválido",
                "O CPF ou CNPJ informado na venda falhou na validação de dígitos da Receita Federal.",
                "Corrija o CPF/CNPJ do destinatário abaixo (ou remova na NFC-e) e clique em 'Reemitir Nota'.", true));
        m.put("297", new DiagnosticoRejeicaoDTO("297", "CERTIFICADO_CSC", "Falha de Assinatura / Certificado A1 ou CSC",
                "O Certificado Digital A1 expirou ou o Token/CSC configurado no gateway não confere com a SEFAZ-SP.",
                "Verifique a validade do Certificado A1 e o ID/Código CSC na Focus NFe / SEFAZ-SP.", false));
        m.put("321", new DiagnosticoRejeicaoDTO("321", "TRIBUTACAO", "NF-e de devolução sem referência",
                "Operação de devolução requer a chave da nota fiscal original referenciada.",
                "Revise o CFOP do item (use 5102 ou 5405 para venda normal).", true));
        m.put("382", new DiagnosticoRejeicaoDTO("382", "TRIBUTACAO", "CFOP não permitido para o CSOSN informado",
                "Há incompatibilidade entre o CFOP (ex.: 5102 vs 5405) e o CSOSN (102 vs 500) do produto.",
                "Ajuste o par CFOP/CSOSN do produto (Normal: 5102+102 · ST: 5405+500) e reemita.", true));
        m.put("508", new DiagnosticoRejeicaoDTO("508", "TRIBUTACAO", "CST/CSOSN incompatível com não contribuinte",
                "Código tributário informado não aceito para venda ao consumidor final.",
                "Altere o CSOSN do produto para 102 (tributado Simples) ou 500 (ST retido) e reemita.", true));
        m.put("528", new DiagnosticoRejeicaoDTO("528", "TRIBUTACAO", "Valor de ICMS difere do produto BC × Alíquota",
                "Divergência no cálculo tributário de algum item.",
                "Verifique o CSOSN (102 ou 500) para Simples Nacional CRT=1 e reemita.", true));
        m.put("539", new DiagnosticoRejeicaoDTO("539", "NUMERACAO", "Duplicidade de NF-e com diferença na chave",
                "Já existe uma nota autorizada com essa mesma numeração e série na SEFAZ.",
                "Clique em 'Reemitir' para transmitir com nova referência/numeração ou inutilize a faixa se necessário.", true));
        m.put("564", new DiagnosticoRejeicaoDTO("564", "TRIBUTACAO", "Total do Produto/Serviço difere do somatório dos itens",
                "A soma de (quantidade × preço unitário) dos itens não bate com o total declarado.",
                "Reemita pelo painel — o motor de rateio recalculará os totais automaticamente.", true));
        m.put("610", new DiagnosticoRejeicaoDTO("610", "TRIBUTACAO", "Total da NF-e difere do somatório dos valores",
                "Diferença de centavos entre total dos produtos, descontos, frete e total final.",
                "Clique em 'Reemitir Nota' para recalcular automaticamente os totais no XML.", true));
        m.put("725", new DiagnosticoRejeicaoDTO("725", "TRIBUTACAO", "NFC-e com CFOP inválido",
                "A NFC-e (Modelo 65) aceita apenas CFOPs internos (5101, 5102, 5405, etc.).",
                "Altere o CFOP do produto para 5102 ou 5405 abaixo e clique em 'Reemitir Nota'.", true));
        m.put("751", new DiagnosticoRejeicaoDTO("751", "CLIENTE", "NFC-e acima do limite exige CPF/CNPJ",
                "Em SP, NFC-e a partir de R$ 10.000,00 exige identificação do destinatário.",
                "Preencha o CPF ou CNPJ válido do cliente abaixo e clique em 'Reemitir Nota'.", true));
        m.put("772", new DiagnosticoRejeicaoDTO("772", "TRIBUTACAO", "Operação interestadual incompatível com CFOP/UF",
                "CFOP 5xxx foi usado em venda para outro estado ou CFOP 6xxx em venda dentro de SP.",
                "Verifique a UF do destinatário e o CFOP base do produto (5102 ou 5405) e reemita.", true));
        m.put("778", new DiagnosticoRejeicaoDTO("778", "PRODUTO", "NCM inexistente ou desatualizado na tabela TIPI",
                "Um dos produtos da venda está com NCM que não existe ou foi revogado pela Receita Federal.",
                "Corrija o NCM do produto abaixo usando a sugestão de autopeças (8 dígitos) e clique em 'Reemitir Nota'.", true));
        m.put("805", new DiagnosticoRejeicaoDTO("805", "CERTIFICADO_CSC", "SEFAZ não permite emissão em Contingência / CSC inválido",
                "O Código de Segurança do Contribuinte (CSC) da NFC-e não está ativo ou divergente na SEFAZ-SP.",
                "Confira o ID e Código CSC no portal da SEFAZ-SP e atualize no painel da Focus NFe.", false));
        m.put("806", new DiagnosticoRejeicaoDTO("806", "PRODUTO", "Operação com ICMS-ST sem informação do CEST",
                "Produto configurado com CSOSN 500 ou CFOP 5405 sem o código CEST de 7 dígitos obrigatório.",
                "Preencha o CEST de 7 dígitos sugerido abaixo (ou altere para CSOSN 102 / CFOP 5102) e clique em 'Reemitir'.", true));
        m.put("865", new DiagnosticoRejeicaoDTO("865", "TRIBUTACAO", "Total dos pagamentos menor que o total da nota",
                "O somatório das formas de pagamento ficou abaixo do valor líquido da nota.",
                "Reemita pelo painel para ajustar automaticamente o grupo de pagamentos.", true));
        m.put("938", new DiagnosticoRejeicaoDTO("938", "TRIBUTACAO", "Não informada vBCSTRet/pST/vICMSSTRet para CSOSN 500",
                "Para NF-e (Modelo 55) com CSOSN 500 em alguns estados exige campos complementares de ST ou CSOSN 102.",
                "Verifique a tributação do item (CSOSN/CFOP) com sua contabilidade e reemita.", true));
        return m;
    }

    private String normalizarTexto(String raw) {
        if (raw == null) return "";
        String norm = Normalizer.normalize(raw, Normalizer.Form.NFD).replaceAll("\\p{M}", "");
        return norm.toLowerCase(Locale.ROOT).trim();
    }

    private String digits(String raw) {
        return raw != null ? raw.replaceAll("\\D", "") : "";
    }

    private String safe(String raw) {
        return raw != null && !raw.isBlank() ? raw : "vazio";
    }
}
