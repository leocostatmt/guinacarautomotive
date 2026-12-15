package guinacar.guinacarautomotive.service;

import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.AssistenteCompatibilidadeSugestao;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.AssistenteProdutoRequest;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.AssistenteProdutoResponse;
import guinacar.guinacarautomotive.dto.produto.ProdutoAssistenteDTOs.AssistenteStatusResponse;
import guinacar.guinacarautomotive.dto.produto.ProdutoSpecDTO;
import guinacar.guinacarautomotive.exception.RegraNegocioException;
import guinacar.guinacarautomotive.model.Categoria;
import guinacar.guinacarautomotive.model.ModeloVeiculo;
import guinacar.guinacarautomotive.model.Montadora;
import guinacar.guinacarautomotive.repository.CategoriaRepository;
import guinacar.guinacarautomotive.repository.ModeloVeiculoRepository;
import guinacar.guinacarautomotive.repository.MontadoraRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.json.JsonParserFactory;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.client.RestClient;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.text.Normalizer;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class ProdutoAssistenteService {

    private static final Logger log = LoggerFactory.getLogger(ProdutoAssistenteService.class);

    private static final List<String> FABRICANTES_CONHECIDOS = List.of(
            "Bosch", "Cofap", "Nakata", "Monroe", "TRW", "Fras-le", "Cobreq", "Jurid", "Syl",
            "Fremax", "Hipper Freios", "Fram", "Mann-Filter", "Mann", "Tecfil", "Mahle", "Metal Leve",
            "Wega", "Gates", "Contitech", "Dayco", "Moura", "Heliar", "ACDelco", "NGK", "Denso",
            "Valeo", "Arteb", "Cibié", "Magneti Marelli", "LuK", "Sachs", "SKF", "INA", "Timken",
            "Sabó", "Elring", "Mobil", "Castrol", "Petronas", "Motul", "Lubrax", "Shell", "Ipiranga",
            "Viemar", "Urba", "Schadek", "Takao", "MTE-Thomson", "DS", "Gauss", "Olimpia", "Kostal",
            "Dyna", "Trico", "Race Chrome", "Tuon", "Mastra", "Barenwald", "Original"
    );

    private record RegraAutopeca(
            List<String> palavrasChave,
            String categoriaSlug,
            String ncm,
            String cest,
            String cfop,
            String csosn,
            String unidade,
            BigDecimal pesoKg,
            int alturaCm,
            int larguraCm,
            int comprimentoCm,
            String garantiaPadrao,
            String observacaoFiscal
    ) {}

    private static final List<RegraAutopeca> REGRAS_AUTOPECAS = List.of(
            new RegraAutopeca(List.of("pastilha", "freio", "lona", "sapata"), "freios", "87083090", "0106200", "5405", "500", "JG", new BigDecimal("1.400"), 8, 14, 18, "6 meses", "Autopeça sujeita a ST em SP (conferir NF do fornecedor)"),
            new RegraAutopeca(List.of("disco de freio", "disco freio", "tambor de freio", "tambor freio"), "freios", "87083019", "0106200", "5405", "500", "PR", new BigDecimal("5.200"), 12, 28, 28, "6 meses", "Autopeça de freio sujeita a ST (conferir NF)"),
            new RegraAutopeca(List.of("cilindro mestre", "cilindro de roda", "flexivel freio", "pinca freio"), "freios", "87083090", "0106200", "5405", "500", "UN", new BigDecimal("0.900"), 10, 14, 20, "6 meses", "Sistema de freios"),
            new RegraAutopeca(List.of("amortecedor", "mola helicoidal", "batente", "coxim amortecedor", "bandeja", "bieleta", "pivô", "pivo", "buchas", "suspensao", "suspensão"), "suspensao", "87088000", "0106500", "5405", "500", "UN", new BigDecimal("2.800"), 12, 16, 54, "12 meses", "Sistema de suspensão (ST autopeças)"),
            new RegraAutopeca(List.of("filtro de oleo", "filtro oleo", "filtro de óleo", "filtro óleo", "filtro combustivel", "filtro combustível"), "lubrificantes", "84212300", "0101800", "5405", "500", "UN", new BigDecimal("0.350"), 11, 9, 9, "3 meses", "Filtros de óleo/combustível"),
            new RegraAutopeca(List.of("filtro de ar", "filtro ar", "filtro cabine", "ar condicionado"), "motor", "84213100", "0101800", "5405", "500", "UN", new BigDecimal("0.400"), 6, 22, 28, "3 meses", "Filtros de ar/cabine"),
            new RegraAutopeca(List.of("oleo", "óleo", "lubrificante", "fluido", "atf", "5w30", "5w40", "10w40", "15w40", "0w20"), "lubrificantes", "27101932", "0600500", "5405", "500", "LT", new BigDecimal("1.000"), 23, 11, 7, "Conforme fabricante", "Óleo lubrificante automotivo (ST combustíveis/lubrificantes)"),
            new RegraAutopeca(List.of("bateria", "60ah", "50ah", "70ah", "45ah"), "eletrica", "85071090", "0105300", "5405", "500", "UN", new BigDecimal("14.500"), 19, 18, 25, "18 a 24 meses", "Acumulador elétrico / bateria automotiva"),
            new RegraAutopeca(List.of("vela", "ignicao", "ignição", "cabo de vela", "bobina"), "eletrica", "85111000", "0103200", "5405", "500", "JG", new BigDecimal("0.350"), 5, 11, 12, "6 meses", "Sistema de ignição"),
            new RegraAutopeca(List.of("alternador", "motor de partida", "arranque", "sensor", "sonda lambda", "rele", "relé", "fusivel", "fusível", "chicote"), "eletrica", "85115010", "0103200", "5405", "500", "UN", new BigDecimal("1.200"), 14, 16, 20, "6 meses", "Componente elétrico automotivo"),
            new RegraAutopeca(List.of("farol", "lanterna", "pisca", "milha", "neblina"), "iluminacao", "85122011", "0103300", "5405", "500", "UN", new BigDecimal("2.200"), 24, 28, 52, "6 meses", "Iluminação automotiva"),
            new RegraAutopeca(List.of("lampada", "lâmpada", "led", "h4", "h7", "h1", "h11", "xenon"), "iluminacao", "85392110", "0104000", "5405", "500", "PAR", new BigDecimal("0.200"), 8, 12, 14, "3 meses", "Lâmpada automotiva"),
            new RegraAutopeca(List.of("correia dentada", "kit correia", "correia poly", "tensor", "polia"), "motor", "40103500", "0100700", "5405", "500", "KT", new BigDecimal("0.850"), 8, 18, 26, "6 meses", "Transmissão/correia do motor"),
            new RegraAutopeca(List.of("bomba d'agua", "bomba de agua", "bomba água", "bomba agua", "bomba combustivel", "bomba de combustivel", "bomba de oleo"), "arrefecimento", "84133090", "0101400", "5405", "500", "UN", new BigDecimal("1.100"), 14, 16, 18, "6 meses", "Bomba automotiva"),
            new RegraAutopeca(List.of("radiador", "valvula termostatica", "válvula termostática", "reservatorio", "reservatório", "aditivo", "mangueira", "eletroventilador", "ventoinha"), "arrefecimento", "87089100", "0106600", "5405", "500", "UN", new BigDecimal("3.200"), 12, 46, 68, "6 meses", "Sistema de arrefecimento"),
            new RegraAutopeca(List.of("escapamento", "abafador", "silencioso", "catalisador", "ponteira", "coletor", "downpipe"), "escapamento", "87089200", "0106700", "5405", "500", "UN", new BigDecimal("3.500"), 18, 20, 52, "12 meses", "Sistema de escapamento"),
            new RegraAutopeca(List.of("caixa de direcao", "caixa de direção", "terminal de direcao", "terminal direcao", "barra axial", "bomba direcao", "direcao", "direção"), "direcao", "87089490", "0106800", "5405", "500", "UN", new BigDecimal("1.300"), 10, 14, 34, "6 meses", "Sistema de direção"),
            new RegraAutopeca(List.of("embreagem", "kit embreagem", "platô", "plato", "disco embreagem", "atuador"), "motor", "87089300", "0106700", "5405", "500", "KT", new BigDecimal("5.400"), 12, 28, 28, "6 meses", "Sistema de embreagem"),
            new RegraAutopeca(List.of("rolamento", "cubo de roda", "cubo roda", "homocinetica", "homocinética", "tulipa", "trizeta"), "suspensao", "84821010", "0102100", "5405", "500", "UN", new BigDecimal("1.600"), 11, 15, 15, "6 meses", "Rolamento / cubo de roda"),
            new RegraAutopeca(List.of("junta", "retentor", "pistao", "pistão", "anel", "bronzina", "comando", "valvula", "cabeçote", "cabecote", "tucho"), "motor", "84099190", "0101200", "5405", "500", "UN", new BigDecimal("0.700"), 8, 18, 28, "6 meses", "Peça interna de motor"),
            new RegraAutopeca(List.of("palheta", "limpador", "tapete", "capa", "calota", "aerofolio", "friso", "rack", "alarme", "som", "multimidia"), "acessorios", "87089990", "", "5102", "102", "UN", new BigDecimal("0.600"), 6, 14, 58, "3 meses", "Acessório automotivo")
    );

    private static final Pattern ANO_RANGE_PATTERN = Pattern.compile("(19\\d{2}|20\\d{2})\\s*(?:[-–/aAà]|até|ate)\\s*(19\\d{2}|20\\d{2})");
    private static final Pattern ANO_SINGLE_PATTERN = Pattern.compile("\\b(19[89]\\d|20[0-2]\\d)\\b");
    private static final Pattern MOTOR_PATTERN = Pattern.compile("\\b([1-6]\\.[0-9](?:\\s*(?:8v|12v|16v|24v|turbo|tsi|tfsi|flex|diesel|fire|firefly|v6|v8))?)\\b", Pattern.CASE_INSENSITIVE);

    private final CategoriaRepository categoriaRepository;
    private final MontadoraRepository montadoraRepository;
    private final ModeloVeiculoRepository modeloVeiculoRepository;
    private final RestClient restClient;
    private final String geminiApiKey;
    private final String geminiModel;

    public ProdutoAssistenteService(
            CategoriaRepository categoriaRepository,
            MontadoraRepository montadoraRepository,
            ModeloVeiculoRepository modeloVeiculoRepository,
            @Value("${app.ai.gemini.api-key:}") String geminiApiKey,
            @Value("${app.ai.gemini.model:gemini-2.5-flash}") String geminiModel
    ) {
        this.categoriaRepository = categoriaRepository;
        this.montadoraRepository = montadoraRepository;
        this.modeloVeiculoRepository = modeloVeiculoRepository;
        this.restClient = RestClient.create();
        this.geminiApiKey = geminiApiKey != null ? geminiApiKey.trim() : "";
        this.geminiModel = (geminiModel != null && !geminiModel.isBlank()) ? geminiModel.trim() : "gemini-2.5-flash";
    }

    public boolean isGeminiConfigurado() {
        return !geminiApiKey.isBlank();
    }

    public AssistenteStatusResponse obterStatus() {
        boolean ativo = isGeminiConfigurado();
        return new AssistenteStatusResponse(
                ativo,
                ativo ? geminiModel : "Motor Local Autopeças",
                ativo
                        ? "Google Gemini API (" + geminiModel + ") ativa + Motor Inteligente Local como contingência."
                        : "Motor Inteligente Local de Autopeças ativo (custo R$ 0,00). Opcional: configure GEMINI_API_KEY gratuita do Google AI Studio para enriquecimento avançado por IA."
        );
    }

    @Transactional(readOnly = true)
    public AssistenteProdutoResponse sugerirPreenchimento(AssistenteProdutoRequest request) {
        if (request == null || (isBlank(request.termo()) && isBlank(request.sku()) && isBlank(request.codigoBarras()))) {
            throw new RegraNegocioException("Informe o nome da peça, código SKU ou código de barras para o preenchimento inteligente.");
        }

        List<Categoria> categorias = categoriaRepository.findAll();
        List<Montadora> montadoras = montadoraRepository.findAll();
        List<ModeloVeiculo> modelos = modeloVeiculoRepository.findAll();

        // Sempre calcula uma base local rápida como fallback e validação
        AssistenteProdutoResponse baseLocal = construirSugestaoLocal(request, categorias, montadoras, modelos);

        if (!isGeminiConfigurado()) {
            return baseLocal;
        }

        try {
            AssistenteProdutoResponse iaResp = consultarGemini(request, baseLocal, categorias, montadoras, modelos);
            if (iaResp != null) {
                return iaResp;
            }
        } catch (Exception ex) {
            log.warn("Falha ao consultar Gemini API (usando Motor Local como fallback): {}", ex.getMessage());
        }

        return new AssistenteProdutoResponse(
                "MOTOR_LOCAL",
                "Motor Local Autopeças (fallback)",
                "A IA do Google estava temporariamente indisponível ou atingiu o limite gratuito do minuto. Os campos foram preenchidos com o Motor Inteligente Local — confira NCM/CEST e aplicações antes de salvar.",
                baseLocal.name(),
                baseLocal.manufacturer(),
                baseLocal.categoryId(),
                baseLocal.categoryName(),
                baseLocal.description(),
                baseLocal.ncm(),
                baseLocal.cest(),
                baseLocal.cfop(),
                baseLocal.csosn(),
                baseLocal.origem(),
                baseLocal.unidadeComercial(),
                baseLocal.pesoKg(),
                baseLocal.alturaCm(),
                baseLocal.larguraCm(),
                baseLocal.comprimentoCm(),
                baseLocal.specs(),
                baseLocal.compatibilidades()
        );
    }

    /**
     * Versão rápida 100% local (sem rede, custo R$ 0,00) usada também na importação em lote de XML NF-e.
     */
    @Transactional(readOnly = true)
    public AssistenteProdutoResponse sugerirSomenteLocal(AssistenteProdutoRequest request) {
        List<Categoria> categorias = categoriaRepository.findAll();
        List<Montadora> montadoras = montadoraRepository.findAll();
        List<ModeloVeiculo> modelos = modeloVeiculoRepository.findAll();
        return construirSugestaoLocal(request, categorias, montadoras, modelos);
    }

    // ==================== INTEGRAÇÃO GOOGLE GEMINI API ====================

    @SuppressWarnings("unchecked")
    private AssistenteProdutoResponse consultarGemini(
            AssistenteProdutoRequest req,
            AssistenteProdutoResponse fallback,
            List<Categoria> categorias,
            List<Montadora> montadoras,
            List<ModeloVeiculo> modelos
    ) {
        String listaCategorias = categorias.stream()
                .map(c -> c.getSlug() + " (" + c.getName() + ")")
                .reduce((a, b) -> a + ", " + b)
                .orElse("motor, freios, suspensao, eletrica, iluminacao, arrefecimento, direcao, escapamento, lubrificantes, acessorios");

        String prompt = """
                Você é um especialista sênior em catálogo de autopeças brasileiro e tributação Simples Nacional (autopeças SP).
                Analise os dados abaixo de uma peça automotiva e retorne APENAS um objeto JSON válido (sem markdown, sem comentários) com o preenchimento completo para e-commerce e PDV:

                Dados informados pelo operador:
                - Nome/Termo: %s
                - Fabricante informado: %s
                - SKU / Código fabricante: %s
                - Código de barras (EAN): %s
                - NCM já informado: %s
                - Observação/Descrição prévia: %s

                Categorias válidas do sistema (escolha exatamente um slug desta lista):
                %s

                Retorne JSON exatamente neste formato:
                {
                  "name": "Nome limpo e padronizado para anúncio (máx 120 chars)",
                  "manufacturer": "Marca/Fabricante (ex: Bosch, Cofap, Original)",
                  "categoriaSlug": "slug_da_categoria",
                  "description": "Descrição técnica e comercial profissional em português do Brasil (2 parágrafos curtos, destacando benefícios, qualidade e recomendação de instalação por profissional)",
                  "ncm": "8 dígitos apenas números (ex: 87083090)",
                  "cest": "7 dígitos apenas números quando sujeito a ST autopeças, ou string vazia",
                  "cfop": "5405 se sujeito a ST ou 5102 se tributado normal",
                  "csosn": "500 se sujeito a ST ou 102 se tributado normal",
                  "origem": "0 para nacional ou 1/2 para importada",
                  "unidadeComercial": "UN, JG, KT, PR, PC ou LT",
                  "pesoKg": 1.25,
                  "alturaCm": 15,
                  "larguraCm": 20,
                  "comprimentoCm": 25,
                  "specs": [
                    {"label": "Posição", "value": "Dianteira"},
                    {"label": "Garantia", "value": "6 meses"}
                  ],
                  "compatibilidades": [
                    {
                      "montadora": "Honda",
                      "modelo": "Civic",
                      "anoInicio": 2006,
                      "anoFim": 2011,
                      "motorizacao": "1.8 16V",
                      "versao": "Todas as versões",
                      "observacoesTecnicas": ""
                    }
                  ]
                }

                Regras importantes:
                1. Se a peça for universal ou você não tiver certeza do veículo exato, retorne "compatibilidades": []. Nunca invente veículos incompatíveis.
                2. Inclua entre 3 e 6 especificações úteis em "specs" (ex.: Código de Referência, Posição, Lado, Material, Garantia, Conteúdo da Embalagem).
                3. Se o NCM já foi informado pelo operador, mantenha-o corrigindo apenas formatação para 8 dígitos.
                """.formatted(
                safe(req.termo()),
                safe(req.manufacturer()),
                safe(req.sku()),
                safe(req.codigoBarras()),
                safe(req.ncm()),
                safe(req.description()),
                listaCategorias
        );

        Map<String, Object> body = Map.of(
                "contents", List.of(Map.of(
                        "parts", List.of(Map.of("text", prompt))
                )),
                "generationConfig", Map.of(
                        "temperature", 0.2,
                        "responseMimeType", "application/json"
                )
        );

        String url = "https://generativelanguage.googleapis.com/v1beta/models/" + geminiModel + ":generateContent?key=" + geminiApiKey;

        Map<String, Object> apiResp = restClient.post()
                .uri(url)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(new ParameterizedTypeReference<Map<String, Object>>() {});

        if (apiResp == null) return null;
        List<Map<String, Object>> candidates = (List<Map<String, Object>>) apiResp.get("candidates");
        if (candidates == null || candidates.isEmpty()) return null;
        Map<String, Object> content = (Map<String, Object>) candidates.get(0).get("content");
        if (content == null) return null;
        List<Map<String, Object>> parts = (List<Map<String, Object>>) content.get("parts");
        if (parts == null || parts.isEmpty()) return null;
        String text = str(parts.get(0).get("text"));
        if (isBlank(text)) return null;

        String cleanJson = extrairBlocoJson(text);
        Map<String, Object> parsed = JsonParserFactory.getJsonParser().parseMap(cleanJson);

        String catSlug = str(parsed.get("categoriaSlug"));
        Categoria catResolvida = resolverCategoria(catSlug, categorias, fallback.categoryId());

        String name = firstNonBlank(str(parsed.get("name")), fallback.name());
        String manufacturer = firstNonBlank(str(parsed.get("manufacturer")), fallback.manufacturer());
        String description = firstNonBlank(str(parsed.get("description")), fallback.description());
        String ncm = limparDigitos(firstNonBlank(req.ncm(), str(parsed.get("ncm")), fallback.ncm()), 8);
        String cest = limparDigitos(firstNonBlank(str(parsed.get("cest")), fallback.cest()), 7);
        String cfop = firstNonBlank(limparDigitos(str(parsed.get("cfop")), 4), fallback.cfop());
        String csosn = firstNonBlank(limparDigitos(str(parsed.get("csosn")), 4), fallback.csosn());
        String origem = firstNonBlank(limparDigitos(str(parsed.get("origem")), 1), fallback.origem());
        String unidade = firstNonBlank(str(parsed.get("unidadeComercial")).toUpperCase(Locale.ROOT), fallback.unidadeComercial());
        if (unidade.length() > 10) unidade = unidade.substring(0, 10);

        BigDecimal pesoKg = parseDecimal(parsed.get("pesoKg"), fallback.pesoKg(), new BigDecimal("0.050"), new BigDecimal("150.000"));
        int altura = parseIntRange(parsed.get("alturaCm"), fallback.alturaCm(), 2, 120);
        int largura = parseIntRange(parsed.get("larguraCm"), fallback.larguraCm(), 5, 120);
        int comprimento = parseIntRange(parsed.get("comprimentoCm"), fallback.comprimentoCm(), 5, 200);

        List<ProdutoSpecDTO> specs = new ArrayList<>();
        Object rawSpecs = parsed.get("specs");
        if (rawSpecs instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> m) {
                    String lbl = str(m.get("label")).trim();
                    String val = str(m.get("value")).trim();
                    if (!lbl.isEmpty() && !val.isEmpty()) {
                        specs.add(new ProdutoSpecDTO(truncar(lbl, 80), truncar(val, 200)));
                    }
                }
            }
        }
        if (specs.isEmpty()) {
            specs = fallback.specs();
        }

        List<AssistenteCompatibilidadeSugestao> compats = new ArrayList<>();
        Object rawCompats = parsed.get("compatibilidades");
        if (rawCompats instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> m) {
                    String montNome = str(m.get("montadora")).trim();
                    String modNome = str(m.get("modelo")).trim();
                    if (montNome.isEmpty() || modNome.isEmpty()) continue;
                    ModeloVeiculo matched = encontrarModelo(montNome, modNome, montadoras, modelos);
                    if (matched == null) continue;
                    Integer anoIni = parseIntNullable(m.get("anoInicio"));
                    if (anoIni == null || anoIni < 1950 || anoIni > 2035) anoIni = 2015;
                    Integer anoFim = parseIntNullable(m.get("anoFim"));
                    if (anoFim != null && anoFim < anoIni) anoFim = anoIni;
                    compats.add(new AssistenteCompatibilidadeSugestao(
                            matched.getId(),
                            matched.getMontadora().getName(),
                            matched.getNome(),
                            anoIni,
                            anoFim,
                            truncar(str(m.get("motorizacao")).trim(), 80),
                            truncar(str(m.get("versao")).trim(), 80),
                            truncar(str(m.get("observacoesTecnicas")).trim(), 200)
                    ));
                }
            }
        }
        if (compats.isEmpty() && !fallback.compatibilidades().isEmpty()) {
            compats = fallback.compatibilidades();
        }

        return new AssistenteProdutoResponse(
                "GEMINI_AI",
                geminiModel,
                "Preenchido com Google Gemini IA (" + geminiModel + "). Confira NCM, CEST, preço e aplicações antes de salvar.",
                truncar(name, 150),
                truncar(manufacturer, 100),
                catResolvida != null ? catResolvida.getId() : null,
                catResolvida != null ? catResolvida.getName() : null,
                description,
                ncm,
                cest,
                cfop,
                csosn,
                origem,
                unidade,
                pesoKg,
                altura,
                largura,
                comprimento,
                specs,
                compats
        );
    }

    // ==================== MOTOR INTELIGENTE LOCAL DE AUTOPEÇAS (R$ 0,00) ====================

    private AssistenteProdutoResponse construirSugestaoLocal(
            AssistenteProdutoRequest req,
            List<Categoria> categorias,
            List<Montadora> montadoras,
            List<ModeloVeiculo> modelos
    ) {
        String termoBruto = firstNonBlank(req.termo(), req.sku(), req.codigoBarras());
        String textoAnalise = normalizar(String.join(" ",
                safe(req.termo()), safe(req.manufacturer()), safe(req.sku()), safe(req.description())));

        // 1. Identifica regra de autopeça (categoria + fiscal + medidas)
        RegraAutopeca regra = encontrarRegra(textoAnalise, req.ncm());

        // 2. Identifica fabricante
        String manufacturer = !isBlank(req.manufacturer()) ? req.manufacturer().trim() : detectarFabricante(textoAnalise);
        if (isBlank(manufacturer)) manufacturer = "Original / Primeira Linha";

        // 3. Resolve categoria no banco
        Categoria categoria = resolverCategoria(regra != null ? regra.categoriaSlug() : null, categorias, null);

        // 4. Detecta compatibilidades veiculares a partir do texto
        List<AssistenteCompatibilidadeSugestao> compatibilidades = detectarCompatibilidadesLocais(termoBruto, textoAnalise, montadoras, modelos);

        // 5. Monta especificações técnicas inteligentes
        List<ProdutoSpecDTO> specs = montarSpecsLocais(req, textoAnalise, manufacturer, regra);

        // 6. Nome padronizado e descrição comercial
        String nomePadronizado = padronizarNome(termoBruto);
        String descricao = montarDescricaoComercial(nomePadronizado, manufacturer, categoria, compatibilidades, regra);

        String ncm = limparDigitos(!isBlank(req.ncm()) ? req.ncm() : (regra != null ? regra.ncm() : "87089990"), 8);
        String cest = limparDigitos(regra != null ? regra.cest() : "", 7);
        String cfop = regra != null ? regra.cfop() : "5102";
        String csosn = regra != null ? regra.csosn() : "102";
        String unidade = detectarUnidade(textoAnalise, regra != null ? regra.unidade() : "UN");

        String aviso = "Preenchido com o Motor Inteligente Local de Autopeças (R$ 0,00). Confira NCM, CEST, aplicações e preço antes de salvar.";

        return new AssistenteProdutoResponse(
                "MOTOR_LOCAL",
                "Motor Local Autopeças",
                aviso,
                truncar(nomePadronizado, 150),
                truncar(manufacturer, 100),
                categoria != null ? categoria.getId() : null,
                categoria != null ? categoria.getName() : null,
                descricao,
                ncm,
                cest,
                cfop,
                csosn,
                "0",
                unidade,
                regra != null ? regra.pesoKg() : new BigDecimal("1.000"),
                regra != null ? regra.alturaCm() : 15,
                regra != null ? regra.larguraCm() : 20,
                regra != null ? regra.comprimentoCm() : 25,
                specs,
                compatibilidades
        );
    }

    private RegraAutopeca encontrarRegra(String textoNorm, String ncmInformado) {
        String ncmLimpo = limparDigitos(ncmInformado, 8);
        if (ncmLimpo.length() == 8) {
            for (RegraAutopeca r : REGRAS_AUTOPECAS) {
                if (ncmLimpo.equals(r.ncm()) || ncmLimpo.startsWith(r.ncm().substring(0, 6))) {
                    return r;
                }
            }
        }
        RegraAutopeca melhor = null;
        int melhorScore = 0;
        for (RegraAutopeca r : REGRAS_AUTOPECAS) {
            int score = 0;
            for (String kw : r.palavrasChave()) {
                String kwNorm = normalizar(kw);
                if (textoNorm.contains(kwNorm)) {
                    score += kwNorm.length() + 5;
                }
            }
            if (score > melhorScore) {
                melhorScore = score;
                melhor = r;
            }
        }
        return melhor;
    }

    private String detectarFabricante(String textoNorm) {
        for (String fab : FABRICANTES_CONHECIDOS) {
            String fabNorm = normalizar(fab);
            if (Pattern.compile("\\b" + Pattern.quote(fabNorm) + "\\b").matcher(textoNorm).find()) {
                return fab;
            }
        }
        return "";
    }

    private List<AssistenteCompatibilidadeSugestao> detectarCompatibilidadesLocais(
            String termoOriginal,
            String textoNorm,
            List<Montadora> montadoras,
            List<ModeloVeiculo> modelos
    ) {
        List<AssistenteCompatibilidadeSugestao> result = new ArrayList<>();

        // Extrai faixa de anos se presente no texto
        Integer anoIni = null;
        Integer anoFim = null;
        Matcher mRange = ANO_RANGE_PATTERN.matcher(termoOriginal);
        if (mRange.find()) {
            anoIni = Integer.parseInt(mRange.group(1));
            anoFim = Integer.parseInt(mRange.group(2));
            if (anoFim < anoIni) {
                int tmp = anoIni;
                anoIni = anoFim;
                anoFim = tmp;
            }
        } else {
            Matcher mSingle = ANO_SINGLE_PATTERN.matcher(termoOriginal);
            if (mSingle.find()) {
                anoIni = Integer.parseInt(mSingle.group(1));
            }
        }

        // Extrai motorização se presente
        String motor = "";
        Matcher mMotor = MOTOR_PATTERN.matcher(termoOriginal);
        if (mMotor.find()) {
            motor = mMotor.group(1).trim().toUpperCase(Locale.ROOT);
        }

        // Ordena modelos do nome mais longo para o mais curto para evitar falso positivo (ex: "Onix Plus" antes de "Onix")
        List<ModeloVeiculo> ordenados = modelos.stream()
                .filter(m -> m.getNome() != null && m.getNome().length() >= 3 && m.getMontadora() != null)
                .sorted(Comparator.comparingInt((ModeloVeiculo m) -> m.getNome().length()).reversed())
                .toList();

        Set<Long> adicionados = new LinkedHashSet<>();
        for (ModeloVeiculo mod : ordenados) {
            String modNorm = normalizar(mod.getNome());
            if (modNorm.length() < 3) continue;
            // Evita palavras muito curtas genéricas sem montadora (ex: "ka", "up", "hr", "fit")
            boolean exigeMontadora = modNorm.length() <= 3;
            String montNorm = normalizar(mod.getMontadora().getName());
            boolean temModelo = Pattern.compile("\\b" + Pattern.quote(modNorm) + "\\b").matcher(textoNorm).find();
            if (!temModelo) continue;
            if (exigeMontadora && !textoNorm.contains(montNorm)) continue;

            if (adicionados.add(mod.getId())) {
                result.add(new AssistenteCompatibilidadeSugestao(
                        mod.getId(),
                        mod.getMontadora().getName(),
                        mod.getNome(),
                        anoIni != null ? anoIni : 2015,
                        anoFim,
                        motor,
                        "Todas as versões",
                        ""
                ));
                if (result.size() >= 6) break;
            }
        }

        return result;
    }

    private List<ProdutoSpecDTO> montarSpecsLocais(
            AssistenteProdutoRequest req,
            String textoNorm,
            String manufacturer,
            RegraAutopeca regra
    ) {
        Map<String, String> map = new LinkedHashMap<>();
        if (!isBlank(manufacturer)) map.put("Marca / Fabricante", manufacturer);
        if (!isBlank(req.sku())) map.put("Código / Referência", req.sku().trim().toUpperCase(Locale.ROOT));
        if (!isBlank(req.codigoBarras())) map.put("Código de Barras (EAN)", req.codigoBarras().trim());

        if (textoNorm.contains("dianteir")) map.put("Posição", "Dianteira");
        else if (textoNorm.contains("traseir")) map.put("Posição", "Traseira");

        if (textoNorm.contains("direit") || textoNorm.contains(" ld ") || textoNorm.endsWith(" ld")) {
            map.put("Lado", "Direito (Passageiro)");
        } else if (textoNorm.contains("esquerd") || textoNorm.contains(" le ") || textoNorm.endsWith(" le")) {
            map.put("Lado", "Esquerdo (Motorista)");
        } else if (textoNorm.contains("par ") || textoNorm.contains("jogo")) {
            map.put("Conteúdo da Embalagem", "Par / Jogo completo");
        }

        if (textoNorm.contains("ceram")) map.put("Material", "Composto Cerâmico");
        else if (textoNorm.contains("inox")) map.put("Material", "Aço Inox");
        else if (textoNorm.contains("aluminio") || textoNorm.contains("alumínio")) map.put("Material", "Alumínio");

        if (textoNorm.contains("com abs")) map.put("Sistema de Freio", "Com ABS");
        else if (textoNorm.contains("sem abs")) map.put("Sistema de Freio", "Sem ABS");

        map.put("Garantia", regra != null ? regra.garantiaPadrao() : "3 meses contra defeitos de fabricação");
        map.put("Condição", "Produto Novo com Nota Fiscal");

        return map.entrySet().stream()
                .map(e -> new ProdutoSpecDTO(e.getKey(), e.getValue()))
                .toList();
    }

    private String montarDescricaoComercial(
            String nome,
            String manufacturer,
            Categoria categoria,
            List<AssistenteCompatibilidadeSugestao> compats,
            RegraAutopeca regra
    ) {
        StringBuilder sb = new StringBuilder();
        sb.append(nome);
        if (!isBlank(manufacturer) && !nome.toLowerCase(Locale.ROOT).contains(manufacturer.toLowerCase(Locale.ROOT))) {
            sb.append(" — marca ").append(manufacturer);
        }
        sb.append(".\n\n");
        sb.append("Peça automotiva nova, selecionada com padrão de qualidade original");
        if (categoria != null) {
            sb.append(" para a linha de ").append(categoria.getName());
        }
        sb.append(", garantindo encaixe preciso, segurança e alta durabilidade no dia a dia.");

        if (!compats.isEmpty()) {
            sb.append("\n\nPrincipais aplicações identificadas: ");
            List<String> apps = compats.stream()
                    .map(c -> c.montadora() + " " + c.modelo()
                            + (c.anoInicio() != null ? " (" + c.anoInicio() + (c.anoFim() != null ? "–" + c.anoFim() : "+") + ")" : ""))
                    .toList();
            sb.append(String.join(", ", apps)).append(".");
        }

        sb.append("\n\nRecomendamos que a instalação seja feita por um profissional qualificado. ");
        sb.append("Produto acompanhado de Nota Fiscal e garantia de ")
                .append(regra != null ? regra.garantiaPadrao() : "3 meses")
                .append(" na GuinaCar Autopeças.");
        return sb.toString();
    }

    private String detectarUnidade(String textoNorm, String fallback) {
        if (textoNorm.contains("kit ")) return "KT";
        if (textoNorm.contains("jogo ") || textoNorm.contains("jg ")) return "JG";
        if (textoNorm.contains("par ")) return "PR";
        if (textoNorm.contains("litro") || textoNorm.contains(" 1l") || textoNorm.contains(" 1 lt")) return "LT";
        return fallback;
    }

    private Categoria resolverCategoria(String slugSugerido, List<Categoria> categorias, Long fallbackId) {
        if (categorias == null || categorias.isEmpty()) return null;
        if (!isBlank(slugSugerido)) {
            String norm = normalizar(slugSugerido);
            for (Categoria c : categorias) {
                if (normalizar(c.getSlug()).equals(norm) || normalizar(c.getName()).equals(norm)) {
                    return c;
                }
            }
        }
        if (fallbackId != null) {
            for (Categoria c : categorias) {
                if (fallbackId.equals(c.getId())) return c;
            }
        }
        return categorias.get(0);
    }

    private ModeloVeiculo encontrarModelo(String montNome, String modNome, List<Montadora> montadoras, List<ModeloVeiculo> modelos) {
        String montNorm = normalizar(montNome);
        String modNorm = normalizar(modNome);
        for (ModeloVeiculo m : modelos) {
            if (m.getMontadora() == null || m.getNome() == null) continue;
            if (normalizar(m.getMontadora().getName()).equals(montNorm)
                    && normalizar(m.getNome()).equals(modNorm)) {
                return m;
            }
        }
        for (ModeloVeiculo m : modelos) {
            if (m.getMontadora() == null || m.getNome() == null) continue;
            if (normalizar(m.getMontadora().getName()).contains(montNorm)
                    && (normalizar(m.getNome()).contains(modNorm) || modNorm.contains(normalizar(m.getNome())))) {
                return m;
            }
        }
        return null;
    }

    private String padronizarNome(String raw) {
        if (isBlank(raw)) return "Peça Automotiva";
        String limpo = raw.trim().replaceAll("\\s+", " ");
        // Se veio todo em MAIÚSCULAS (comum em XML de NF-e), converte para Title Case legível
        if (limpo.equals(limpo.toUpperCase(Locale.ROOT)) && limpo.length() > 4) {
            String[] words = limpo.toLowerCase(Locale.ROOT).split(" ");
            Set<String> minusculas = Set.of("de", "da", "do", "das", "dos", "e", "para", "com", "sem", "em", "na", "no");
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < words.length; i++) {
                String w = words[i];
                if (w.isEmpty()) continue;
                if (i > 0) sb.append(' ');
                if (w.matches("^(led|abs|gnv|flex|tsi|gti|suv|ld|le|diant|tras|h[1-9]|h11|g[1-9]|16v|8v|12v)$")) {
                    sb.append(w.toUpperCase(Locale.ROOT));
                } else if (i > 0 && minusculas.contains(w)) {
                    sb.append(w);
                } else {
                    sb.append(Character.toUpperCase(w.charAt(0))).append(w.substring(1));
                }
            }
            return sb.toString();
        }
        return limpo;
    }

    private String extrairBlocoJson(String text) {
        String s = text.trim();
        if (s.startsWith("```")) {
            s = s.replaceAll("^```(?:json)?\\s*", "").replaceAll("\\s*```$", "").trim();
        }
        int ini = s.indexOf('{');
        int fim = s.lastIndexOf('}');
        if (ini >= 0 && fim > ini) {
            return s.substring(ini, fim + 1);
        }
        return s;
    }

    private BigDecimal parseDecimal(Object v, BigDecimal fallback, BigDecimal min, BigDecimal max) {
        if (v == null) return fallback;
        try {
            BigDecimal bd = new BigDecimal(String.valueOf(v).replace(",", ".").trim()).setScale(3, RoundingMode.HALF_UP);
            if (bd.compareTo(min) < 0 || bd.compareTo(max) > 0) return fallback;
            return bd;
        } catch (Exception e) {
            return fallback;
        }
    }

    private int parseIntRange(Object v, int fallback, int min, int max) {
        Integer n = parseIntNullable(v);
        if (n == null || n < min || n > max) return fallback;
        return n;
    }

    private Integer parseIntNullable(Object v) {
        if (v == null) return null;
        if (v instanceof Number num) return num.intValue();
        try {
            String s = String.valueOf(v).replaceAll("[^0-9-]", "");
            return s.isEmpty() ? null : Integer.parseInt(s);
        } catch (Exception e) {
            return null;
        }
    }

    private String limparDigitos(String s, int maxLen) {
        if (s == null) return "";
        String d = s.replaceAll("\\D", "");
        return d.length() > maxLen ? d.substring(0, maxLen) : d;
    }

    private String normalizar(String s) {
        if (s == null) return "";
        return Normalizer.normalize(s.trim().toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "");
    }

    private String str(Object o) {
        return o == null ? "" : String.valueOf(o);
    }

    private String safe(String s) {
        return s == null ? "" : s.trim();
    }

    private boolean isBlank(String s) {
        return s == null || s.trim().isEmpty();
    }

    private String firstNonBlank(String... vals) {
        for (String v : vals) {
            if (!isBlank(v)) return v.trim();
        }
        return "";
    }

    private String truncar(String s, int max) {
        if (s == null) return "";
        return s.length() > max ? s.substring(0, max) : s;
    }
}
