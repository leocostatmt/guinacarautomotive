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
import org.springframework.web.client.RestClientResponseException;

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

    private static final Map<String, String> ALIASES_MONTADORA = Map.ofEntries(
            Map.entry("vw", "Volkswagen"),
            Map.entry("volks", "Volkswagen"),
            Map.entry("gm", "Chevrolet"),
            Map.entry("chevy", "Chevrolet"),
            Map.entry("mb", "Mercedes-Benz"),
            Map.entry("mercedes", "Mercedes-Benz"),
            Map.entry("citroen", "Citroën"),
            Map.entry("caoa chery", "Chery"),
            Map.entry("landrover", "Land Rover"),
            Map.entry("alfa", "Alfa Romeo")
    );

    private static final Set<String> MONTADORAS_GENERICAS_INVALIDAS = Set.of(
            "universal", "todos", "todas", "diversos", "diversas", "varios", "varias", "generico", "nenhum", "n/a", "nao informado"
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
    private volatile List<String> modelosDescobertosCache = List.of();
    private volatile long modelosDescobertosExpiraEm = 0L;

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

    @Transactional
    public AssistenteProdutoResponse sugerirPreenchimento(AssistenteProdutoRequest request) {
        if (request == null || (isBlank(request.termo()) && isBlank(request.sku()) && isBlank(request.codigoBarras()))) {
            throw new RegraNegocioException("Informe o nome da peça, código SKU ou código de barras para o preenchimento inteligente.");
        }

        List<Categoria> categorias = categoriaRepository.findAll();
        List<Montadora> montadoras = new ArrayList<>(montadoraRepository.findAll());
        List<ModeloVeiculo> modelos = new ArrayList<>(modeloVeiculoRepository.findAll());

        // Sempre calcula uma base local rápida como fallback e validação
        AssistenteProdutoResponse baseLocal = construirSugestaoLocal(request, categorias, montadoras, modelos);

        if (!isGeminiConfigurado()) {
            return baseLocal;
        }

        String ultimoErroGemini = null;
        try {
            AssistenteProdutoResponse iaResp = consultarGemini(request, baseLocal, categorias, montadoras, modelos);
            if (iaResp != null) {
                return iaResp;
            }
        } catch (Exception ex) {
            ultimoErroGemini = resumirErroSeguro(ex);
            log.warn("Falha ao consultar Gemini API (usando Motor Local como fallback): {}", ultimoErroGemini);
        }

        String detalheErro = !isBlank(ultimoErroGemini) ? " [Motivo: " + ultimoErroGemini + "]" : "";
        return new AssistenteProdutoResponse(
                "MOTOR_LOCAL",
                "Motor Local Autopeças (fallback)",
                "A IA do Google falhou ou atingiu o limite gratuito" + detalheErro + ". Os campos foram preenchidos com o Motor Inteligente Local — confira NCM/CEST e aplicações antes de salvar.",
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
                baseLocal.compatibilidades(),
                baseLocal.imagemSugerida(),
                baseLocal.imagemSugeridaLabel()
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

        // Monta resumo das montadoras/modelos já cadastrados no banco para priorizar nomenclatura idêntica
        Map<String, List<String>> modelosPorMontadora = new LinkedHashMap<>();
        for (ModeloVeiculo mv : modelos) {
            if (mv.getMontadora() == null || isBlank(mv.getMontadora().getName()) || isBlank(mv.getNome())) continue;
            modelosPorMontadora
                    .computeIfAbsent(mv.getMontadora().getName(), k -> new ArrayList<>())
                    .add(mv.getNome());
        }
        StringBuilder catalogoVeiculos = new StringBuilder();
        modelosPorMontadora.entrySet().stream()
                .limit(20)
                .forEach(e -> {
                    catalogoVeiculos.append("- ").append(e.getKey()).append(": ")
                            .append(String.join(", ", e.getValue().stream().limit(18).toList()))
                            .append("\n");
                });
        String resumoVeiculos = catalogoVeiculos.length() > 0
                ? catalogoVeiculos.toString().trim()
                : "- Chevrolet, Volkswagen, Fiat, Ford, Honda, Toyota, Hyundai, Renault, Nissan, Jeep, Peugeot, Citroën";

        String prompt = """
                Você é um especialista sênior em catálogo mecânico de autopeças brasileiro (Motor, Suspensão, Freios, Transmissão/Câmbio/Embreagem, Direção, Arrefecimento, Ignição/Elétrica, Escapamento) e tributação Simples Nacional (autopeças SP).
                Analise os dados abaixo de uma peça automotiva e retorne APENAS um objeto JSON válido (sem markdown, sem comentários) com o preenchimento completo para e-commerce e PDV:

                Dados informados pelo operador:
                - Nome/Termo: %s
                - Fabricante informado: %s
                - SKU / Código fabricante / OEM: %s
                - Código de barras (EAN): %s
                - NCM já informado: %s
                - Observação/Descrição prévia: %s

                Categorias válidas do sistema (escolha exatamente um slug desta lista):
                %s

                Montadoras e modelos já cadastrados no sistema (prefira usar estes nomes exatos quando corresponderem; pode informar outros veículos reais vendidos no Brasil caso a peça se aplique a eles):
                %s

                Retorne JSON exatamente neste formato:
                {
                  "name": "Nome limpo e padronizado para anúncio (máx 120 chars)",
                  "manufacturer": "Marca/Fabricante (ex: Bosch, Cofap, Nakata, Gates, LuK, TRW, Original)",
                  "categoriaSlug": "slug_da_categoria",
                  "description": "Descrição técnica e comercial profissional em português do Brasil (2 parágrafos curtos, destacando função mecânica, qualidade e recomendação de instalação por profissional)",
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
                    {"label": "Sistema", "value": "Freios"},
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
                      "observacoesTecnicas": "Freio a disco dianteiro ventilado"
                    }
                  ]
                }

                Regras IMPORTANTES para peças mecânicas (Motor, Suspensão, Freios, Transmissão/Embreagem, Direção, Arrefecimento):
                1. ESPECIFICAÇÕES TÉCNICAS ("specs"): inclua entre 5 e 8 especificações técnicas úteis e reais conforme o tipo da peça:
                   - Freios: Sistema (Freios), Posição (Dianteira/Traseira), Lado, Tipo (Disco Ventilado/Sólido, Cerâmica/Semimetálica), Sistema de Pinça/Freio (Bosch/Teves/TRW/Varga), Compatibilidade ABS, Código de Referência/OEM, Conteúdo da Embalagem, Garantia.
                   - Suspensão: Sistema (Suspensão), Posição, Lado (Direito/Esquerdo/Ambos), Tipo (Estrutural/Pressurizado a Gás/Hidráulico), Fixação/Material, Código de Referência, Conteúdo da Embalagem, Garantia.
                   - Motor: Sistema (Motor), Aplicação no Motor, Motorização/Válvulas, Combustível, Material/Norma (ex: nº dentes/largura p/ correias, grau térmico p/ velas, viscosidade/API p/ óleos), Código de Referência, Garantia.
                   - Transmissão/Embreagem: Sistema (Transmissão), Tipo de Câmbio (Manual/Automático/CVT), Lado (Roda/Câmbio), Diâmetro/Estrias (quando conhecido), Conteúdo do Kit, Código de Referência, Garantia.
                   - Direção/Arrefecimento/Elétrica: Sistema, Tipo de Direção/Tensão/Pressão, Material, Código de Referência, Garantia.
                2. APLICAÇÕES DE VEÍCULOS ("compatibilidades"):
                   - SEMPRE pesquise na web (quando a ferramenta de busca estiver disponível) o código fabricante, SKU, OEM ou código de barras EAN informado (ex.: SK315S, 7894325010621, GP32480, BB272, PH5949, etc.) para confirmar o fabricante real, especificações exatas e as aplicações reais de veículos no mercado brasileiro.
                   - Liste até 12 veículos mais comuns compatíveis no Brasil, com montadora por extenso (use "Volkswagen" em vez de "VW", "Chevrolet" em vez de "GM"), modelo limpo (ex: "Gol", "Onix", "Civic", "Corolla", "Palio", "Strada", "HB20"), anoInicio, anoFim (ou null se ainda em produção), motorizacao (ex: "1.0 8V Fire Flex", "1.6 16V MSI"), versao e observacoesTecnicas (ex: "Câmbio manual", "Com ABS", "Apenas direção hidráulica").
                   - Se a peça for genuinamente universal (ex: óleo de motor genérico, lâmpada universal, palheta universal) ou se mesmo após consulta não houver informação suficiente para saber os veículos compatíveis com segurança, retorne "compatibilidades": []. Nunca invente veículos incompatíveis.
                3. Se o NCM já foi informado pelo operador, mantenha-o corrigindo apenas formatação para 8 dígitos.
                4. Retorne APENAS o objeto JSON puro, sem texto antes ou depois e sem blocos markdown.
                """.formatted(
                safe(req.termo()),
                safe(req.manufacturer()),
                safe(req.sku()),
                safe(req.codigoBarras()),
                safe(req.ncm()),
                safe(req.description()),
                listaCategorias,
                resumoVeiculos
        );

        // Monta lista de modelos ativos: tenta o configurado + descoberta dinâmica via GET /v1beta/models da própria chave
        List<String> modelosParaTentar = resolverModelosDisponiveis();

        Map<String, Object> parsed = null;
        boolean usouGoogleSearch = false;
        String modeloUsado = geminiModel;
        List<String> errosPorModelo = new ArrayList<>();

        for (String modeloAtual : modelosParaTentar) {
            String url = "https://generativelanguage.googleapis.com/v1beta/models/" + modeloAtual + ":generateContent";
            boolean modeloNaoEncontrado = false;

            // 1ª tentativa no modelo: com Google Search Grounding (consulta SKU/OEM/EAN reais na web, ex: SK315S, 7894325010621)
            try {
                Map<String, Object> bodyComBusca = Map.of(
                        "contents", List.of(Map.of(
                                "parts", List.of(Map.of("text", prompt))
                        )),
                        "tools", List.of(Map.of("google_search", Map.of())),
                        "generationConfig", Map.of(
                                "temperature", 0.1
                        )
                );
                String textoBusca = chamarGeminiTexto(url, bodyComBusca);
                if (!isBlank(textoBusca)) {
                    parsed = JsonParserFactory.getJsonParser().parseMap(extrairBlocoJson(textoBusca));
                    usouGoogleSearch = true;
                    modeloUsado = modeloAtual;
                    break;
                }
            } catch (RestClientResponseException exHttp) {
                log.info("Gemini ({} + Google Search) retornou HTTP {}: {}", modeloAtual, exHttp.getStatusCode().value(), truncar(exHttp.getResponseBodyAsString(), 220));
                if (isErroChaveInvalida(exHttp)) {
                    throw exHttp;
                }
                if (exHttp.getStatusCode().value() == 404) {
                    modeloNaoEncontrado = true;
                    errosPorModelo.add(modeloAtual + ": 404");
                }
            } catch (Exception exBusca) {
                log.info("Gemini ({} + Google Search) falhou ({}), tentando modo JSON padrão.", modeloAtual, exBusca.getMessage());
            }

            if (modeloNaoEncontrado) {
                continue;
            }

            // 2ª tentativa no modelo: modo JSON estruturado padrão
            try {
                Map<String, Object> bodyPadrao = Map.of(
                        "contents", List.of(Map.of(
                                "parts", List.of(Map.of("text", prompt))
                        )),
                        "generationConfig", Map.of(
                                "temperature", 0.2,
                                "responseMimeType", "application/json"
                        )
                );
                String textoPadrao = chamarGeminiTexto(url, bodyPadrao);
                if (!isBlank(textoPadrao)) {
                    parsed = JsonParserFactory.getJsonParser().parseMap(extrairBlocoJson(textoPadrao));
                    usouGoogleSearch = false;
                    modeloUsado = modeloAtual;
                    break;
                }
            } catch (RestClientResponseException exHttp) {
                errosPorModelo.add(modeloAtual + ": " + resumirErroSeguro(exHttp));
                log.warn("Gemini ({} JSON) retornou HTTP {}: {}", modeloAtual, exHttp.getStatusCode().value(), truncar(exHttp.getResponseBodyAsString(), 220));
                if (isErroChaveInvalida(exHttp)) {
                    throw exHttp;
                }
            } catch (Exception exPadrao) {
                errosPorModelo.add(modeloAtual + ": " + resumirErroSeguro(exPadrao));
                log.warn("Gemini ({} JSON) falhou: {}", modeloAtual, exPadrao.getMessage());
            }
        }

        if (parsed == null) {
            if (!errosPorModelo.isEmpty()) {
                throw new RuntimeException(String.join(" | ", errosPorModelo));
            }
            return null;
        }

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
        Set<String> dedupCompats = new LinkedHashSet<>();
        Object rawCompats = parsed.get("compatibilidades");
        if (rawCompats instanceof List<?> list) {
            for (Object item : list) {
                if (item instanceof Map<?, ?> m) {
                    String montNome = str(m.get("montadora")).trim();
                    String modNome = str(m.get("modelo")).trim();
                    if (montNome.isEmpty() || modNome.isEmpty()) continue;
                    ModeloVeiculo matched = encontrarOuCriarModelo(montNome, modNome, montadoras, modelos);
                    if (matched == null) continue;
                    Integer anoIni = parseIntNullable(m.get("anoInicio"));
                    if (anoIni == null || anoIni < 1950 || anoIni > 2035) anoIni = 2015;
                    Integer anoFim = parseIntNullable(m.get("anoFim"));
                    if (anoFim != null && anoFim < anoIni) anoFim = anoIni;
                    String motorStr = truncar(str(m.get("motorizacao")).trim(), 80);
                    String key = matched.getId() + "|" + anoIni + "|" + (anoFim != null ? anoFim : "") + "|" + normalizar(motorStr);
                    if (!dedupCompats.add(key)) continue;
                    compats.add(new AssistenteCompatibilidadeSugestao(
                            matched.getId(),
                            matched.getMontadora().getName(),
                            matched.getNome(),
                            anoIni,
                            anoFim,
                            motorStr,
                            truncar(firstNonBlank(str(m.get("versao")), "Todas as versões"), 80),
                            truncar(str(m.get("observacoesTecnicas")).trim(), 200)
                    ));
                    if (compats.size() >= 12) break;
                }
            }
        }
        if (compats.isEmpty() && !fallback.compatibilidades().isEmpty()) {
            compats = fallback.compatibilidades();
        }

        CatalogoImagemReferencia.ItemReferencia imgIa = CatalogoImagemReferencia.sugerir(
                name + " " + (catResolvida != null ? catResolvida.getName() : ""),
                ncm,
                catResolvida != null ? catResolvida.getSlug() : null
        );

        return new AssistenteProdutoResponse(
                "GEMINI_AI",
                usouGoogleSearch ? modeloUsado + " + Web" : modeloUsado,
                "Preenchido com Google Gemini IA (" + (usouGoogleSearch ? modeloUsado + " com busca web" : modeloUsado) + "). Confira NCM, CEST, preço e aplicações antes de salvar.",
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
                compats,
                imgIa.url(),
                imgIa.label()
        );
    }

    @SuppressWarnings("unchecked")
    private List<String> resolverModelosDisponiveis() {
        long agora = System.currentTimeMillis();
        List<String> descobertos = modelosDescobertosCache;
        if (descobertos.isEmpty() || agora > modelosDescobertosExpiraEm) {
            try {
                Map<String, Object> resp = restClient.get()
                        .uri("https://generativelanguage.googleapis.com/v1beta/models")
                        .header("x-goog-api-key", geminiApiKey)
                        .retrieve()
                        .body(new ParameterizedTypeReference<Map<String, Object>>() {});
                if (resp != null && resp.get("models") instanceof List<?> rawList) {
                    List<String> flashPreferidos = new ArrayList<>();
                    List<String> outrosGemini = new ArrayList<>();
                    for (Object o : rawList) {
                        if (!(o instanceof Map<?, ?> m)) continue;
                        String nomeCompleto = str(m.get("name")); // ex: "models/gemini-2.5-flash"
                        if (isBlank(nomeCompleto)) continue;
                        String id = nomeCompleto.startsWith("models/") ? nomeCompleto.substring(7) : nomeCompleto;
                        String lower = id.toLowerCase(Locale.ROOT);
                        if (!lower.startsWith("gemini-")) continue;
                        if (lower.contains("embedding") || lower.contains("tts") || lower.contains("audio")
                                || lower.contains("image") || lower.contains("vision") || lower.contains("robotics")
                                || lower.contains("computer-use") || lower.contains("deep-research")) {
                            continue;
                        }
                        Object methods = m.get("supportedGenerationMethods");
                        boolean suportaGenerate = false;
                        if (methods instanceof List<?> ml) {
                            for (Object mt : ml) {
                                if ("generateContent".equals(str(mt))) {
                                    suportaGenerate = true;
                                    break;
                                }
                            }
                        }
                        if (!suportaGenerate) continue;
                        if (lower.contains("flash")) {
                            flashPreferidos.add(id);
                        } else {
                            outrosGemini.add(id);
                        }
                    }
                    // Ordena priorizando versões mais recentes de flash (ex: 3.x / 2.5-flash antes de lite/exp)
                    flashPreferidos.sort((a, b) -> Integer.compare(pontuacaoModelo(b), pontuacaoModelo(a)));
                    List<String> combinados = new ArrayList<>();
                    combinados.addAll(flashPreferidos);
                    combinados.addAll(outrosGemini);
                    if (!combinados.isEmpty()) {
                        descobertos = combinados.stream().limit(4).toList();
                        modelosDescobertosCache = descobertos;
                        modelosDescobertosExpiraEm = agora + 30L * 60L * 1000L;
                        log.info("Modelos Gemini ativos descobertos para a chave configurada: {}", descobertos);
                    }
                }
            } catch (Exception ex) {
                log.warn("Não foi possível listar modelos ativos no Gemini API ({}), usando lista padrão.", resumirErroSeguro(ex));
            }
        }

        LinkedHashSet<String> ordem = new LinkedHashSet<>();
        if (!descobertos.isEmpty()) {
            if (descobertos.contains(geminiModel)) {
                ordem.add(geminiModel);
            }
            ordem.addAll(descobertos);
        } else {
            ordem.add(geminiModel);
            ordem.add("gemini-2.5-flash");
            ordem.add("gemini-2.5-flash-lite");
            ordem.add("gemini-flash-latest");
        }
        return new ArrayList<>(ordem).subList(0, Math.min(4, ordem.size()));
    }

    private int pontuacaoModelo(String id) {
        String l = id.toLowerCase(Locale.ROOT);
        int score = 0;
        if (l.contains("flash")) score += 50;
        if (l.contains("2.5-flash") && !l.contains("lite") && !l.contains("preview") && !l.contains("exp")) score += 40;
        if (l.contains("3-flash") || l.contains("3.0-flash") || l.contains("3.1-flash")) score += 38;
        if (l.equals("gemini-flash-latest")) score += 35;
        if (l.contains("flash-lite")) score += 30;
        if (l.contains("preview") || l.contains("exp")) score -= 10;
        return score;
    }

    @SuppressWarnings("unchecked")
    private String chamarGeminiTexto(String url, Map<String, Object> body) {
        Map<String, Object> apiResp = restClient.post()
                .uri(url)
                .header("x-goog-api-key", geminiApiKey)
                .contentType(MediaType.APPLICATION_JSON)
                .body(body)
                .retrieve()
                .body(new ParameterizedTypeReference<Map<String, Object>>() {});
        if (apiResp == null) return "";
        List<Map<String, Object>> candidates = (List<Map<String, Object>>) apiResp.get("candidates");
        if (candidates == null || candidates.isEmpty()) return "";
        Map<String, Object> content = (Map<String, Object>) candidates.get(0).get("content");
        if (content == null) return "";
        List<Map<String, Object>> parts = (List<Map<String, Object>>) content.get("parts");
        if (parts == null || parts.isEmpty()) return "";
        StringBuilder sb = new StringBuilder();
        for (Map<String, Object> p : parts) {
            // Ignora partes internas de raciocínio ("thought": true) do Gemini 2.5
            if (Boolean.TRUE.equals(p.get("thought"))) continue;
            String t = str(p.get("text"));
            if (!t.isBlank()) sb.append(t).append("\n");
        }
        return sb.toString().trim();
    }

    private boolean isErroChaveInvalida(RestClientResponseException ex) {
        int code = ex.getStatusCode().value();
        String body = ex.getResponseBodyAsString();
        String upper = body != null ? body.toUpperCase(Locale.ROOT) : "";
        return code == 401 || code == 403 || upper.contains("API_KEY_INVALID") || upper.contains("API KEY NOT VALID");
    }

    private String resumirErroSeguro(Exception ex) {
        if (ex instanceof RestClientResponseException httpEx) {
            int status = httpEx.getStatusCode().value();
            String body = httpEx.getResponseBodyAsString();
            String msg = "";
            if (!isBlank(body)) {
                try {
                    Map<String, Object> errMap = JsonParserFactory.getJsonParser().parseMap(body);
                    Object errObj = errMap.get("error");
                    if (errObj instanceof Map<?, ?> em) {
                        msg = firstNonBlank(str(em.get("status")), str(em.get("message")));
                    }
                } catch (Exception ignored) {
                    msg = truncar(body.replaceAll("\\s+", " "), 110);
                }
            }
            return "HTTP " + status + (!isBlank(msg) ? " - " + truncar(msg, 100) : "");
        }
        String raw = ex.getMessage() != null ? ex.getMessage() : ex.getClass().getSimpleName();
        // Remove qualquer possível trecho de chave da mensagem
        raw = raw.replaceAll("key=[^&\\s]+", "key=***").replaceAll("AIza[0-9A-Za-z_-]+", "AIza***");
        return truncar(raw, 120);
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

        CatalogoImagemReferencia.ItemReferencia imgLocal = CatalogoImagemReferencia.sugerir(
                nomePadronizado + " " + textoAnalise,
                ncm,
                categoria != null ? categoria.getSlug() : (regra != null ? regra.categoriaSlug() : null)
        );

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
                compatibilidades,
                imgLocal.url(),
                imgLocal.label()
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
        if (regra != null) {
            String sist = switch (regra.categoriaSlug()) {
                case "freios" -> "Sistema de Freios";
                case "suspensao" -> "Sistema de Suspensão";
                case "motor" -> "Motor & Transmissão";
                case "direcao" -> "Sistema de Direção";
                case "arrefecimento" -> "Sistema de Arrefecimento";
                case "escapamento" -> "Sistema de Escapamento";
                case "eletrica" -> "Sistema Elétrico & Ignição";
                case "iluminacao" -> "Sistema de Iluminação";
                case "lubrificantes" -> "Lubrificação & Filtros";
                default -> "Acessórios Automotivos";
            };
            map.put("Sistema", sist);
        }
        if (!isBlank(manufacturer)) map.put("Marca / Fabricante", manufacturer);
        if (!isBlank(req.sku())) map.put("Código / Referência", req.sku().trim().toUpperCase(Locale.ROOT));
        if (!isBlank(req.codigoBarras())) map.put("Código de Barras (EAN)", req.codigoBarras().trim());

        if (textoNorm.contains("dianteir")) map.put("Posição", "Dianteira");
        else if (textoNorm.contains("traseir")) map.put("Posição", "Traseira");

        if (textoNorm.contains("direit") || textoNorm.contains(" ld ") || textoNorm.endsWith(" ld")) {
            map.put("Lado", "Direito (Passageiro)");
        } else if (textoNorm.contains("esquerd") || textoNorm.contains(" le ") || textoNorm.endsWith(" le")) {
            map.put("Lado", "Esquerdo (Motorista)");
        } else if (textoNorm.contains("par ") || textoNorm.contains("jogo") || textoNorm.contains("kit ")) {
            map.put("Conteúdo da Embalagem", textoNorm.contains("kit ") ? "Kit completo" : "Par / Jogo completo");
        }

        // Especificações mecânicas específicas (Freios, Suspensão, Transmissão, Motor, Direção)
        if (textoNorm.contains("ventilad")) map.put("Tipo de Disco", "Ventilado");
        else if (textoNorm.contains("solido") || textoNorm.contains("sólido")) map.put("Tipo de Disco", "Sólido");

        if (textoNorm.contains("pressuriz") || textoNorm.contains("turbogas") || textoNorm.contains("a gas")) {
            map.put("Tipo de Amortecedor", "Pressurizado a Gás");
        } else if (textoNorm.contains("hidraulic") && textoNorm.contains("amortecedor")) {
            map.put("Tipo de Amortecedor", "Hidráulico");
        }

        if (textoNorm.contains("cambio manual") || textoNorm.contains("câmbio manual") || textoNorm.contains("embreagem")) {
            map.put("Tipo de Transmissão", "Câmbio Manual");
        } else if (textoNorm.contains("automatic") || textoNorm.contains("automátic") || textoNorm.contains("atf") || textoNorm.contains("cvt")) {
            map.put("Tipo de Transmissão", textoNorm.contains("cvt") ? "Câmbio CVT" : "Câmbio Automático");
        }

        if (textoNorm.contains("direcao hidraulica") || textoNorm.contains("direção hidráulica")) {
            map.put("Tipo de Direção", "Hidráulica");
        } else if (textoNorm.contains("direcao eletrica") || textoNorm.contains("direção elétrica")) {
            map.put("Tipo de Direção", "Elétrica");
        } else if (textoNorm.contains("direcao mecanica") || textoNorm.contains("direção mecânica")) {
            map.put("Tipo de Direção", "Mecânica");
        }

        if (textoNorm.contains("ceram")) map.put("Material", "Composto Cerâmico");
        else if (textoNorm.contains("semimetal") || textoNorm.contains("semi-metal")) map.put("Material", "Semimetálico");
        else if (textoNorm.contains("inox")) map.put("Material", "Aço Inox");
        else if (textoNorm.contains("aluminio") || textoNorm.contains("alumínio")) map.put("Material", "Alumínio");

        if (textoNorm.contains("com abs")) map.put("Sistema de Freio", "Com ABS");
        else if (textoNorm.contains("sem abs")) map.put("Sistema de Freio", "Sem ABS");

        Matcher mMotor = MOTOR_PATTERN.matcher(firstNonBlank(req.termo(), req.description()));
        if (mMotor.find()) {
            map.put("Motorização", mMotor.group(1).trim().toUpperCase(Locale.ROOT));
        }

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

    private ModeloVeiculo encontrarOuCriarModelo(
            String montNomeRaw,
            String modNomeRaw,
            List<Montadora> montadoras,
            List<ModeloVeiculo> modelos
    ) {
        String montLimpa = resolverAliasMontadora(montNomeRaw);
        String modLimpo = modNomeRaw != null ? modNomeRaw.trim().replaceAll("\\s+", " ") : "";
        String montNorm = normalizar(montLimpa);
        String modNorm = normalizar(modLimpo);

        if (montNorm.length() < 2 || modNorm.length() < 2 || montLimpa.length() > 60 || modLimpo.length() > 60) {
            return null;
        }
        if (MONTADORAS_GENERICAS_INVALIDAS.contains(montNorm) || MONTADORAS_GENERICAS_INVALIDAS.contains(modNorm)) {
            return null;
        }

        // 1. Match exato ou aproximado nos modelos já cadastrados
        ModeloVeiculo existente = encontrarModelo(montLimpa, modLimpo, montadoras, modelos);
        if (existente != null) {
            return existente;
        }

        // 2. Localiza ou cria a Montadora de forma segura (evita conflito de slug/nome único)
        Montadora montadora = null;
        for (Montadora m : montadoras) {
            if (m.getName() == null) continue;
            String mNorm = normalizar(m.getName());
            if (mNorm.equals(montNorm) || mNorm.contains(montNorm) || montNorm.contains(mNorm)) {
                montadora = m;
                break;
            }
        }
        if (montadora == null) {
            String slugBase = gerarSlugSimples(montLimpa);
            if (slugBase.isEmpty()) return null;
            montadora = montadoraRepository.findBySlug(slugBase)
                    .or(() -> montadoraRepository.findByNameIgnoreCase(montLimpa))
                    .orElse(null);
            if (montadora == null) {
                Montadora novaMont = new Montadora();
                novaMont.setName(truncar(montLimpa, 100));
                novaMont.setSlug(truncar(slugBase, 80));
                montadora = montadoraRepository.save(novaMont);
            }
            montadoras.add(montadora);
        }

        // 3. Verifica novamente se o modelo já existe no banco antes de salvar
        final Long montId = montadora.getId();
        for (ModeloVeiculo m : modeloVeiculoRepository.findByMontadoraId(montId)) {
            if (m.getNome() != null && normalizar(m.getNome()).equals(modNorm)) {
                if (modelos.stream().noneMatch(ex -> ex.getId().equals(m.getId()))) {
                    modelos.add(m);
                }
                return m;
            }
        }

        ModeloVeiculo novoModelo = new ModeloVeiculo();
        novoModelo.setMontadora(montadora);
        novoModelo.setNome(truncar(modLimpo, 100));
        ModeloVeiculo salvo = modeloVeiculoRepository.save(novoModelo);
        modelos.add(salvo);
        return salvo;
    }

    private String resolverAliasMontadora(String raw) {
        if (isBlank(raw)) return "";
        String trimmed = raw.trim().replaceAll("\\s+", " ");
        String norm = normalizar(trimmed);
        return ALIASES_MONTADORA.getOrDefault(norm, trimmed);
    }

    private String gerarSlugSimples(String texto) {
        String norm = normalizar(texto);
        return norm.replaceAll("[^a-z0-9]+", "-").replaceAll("^-+|-+$", "");
    }

    private ModeloVeiculo encontrarModelo(String montNome, String modNome, List<Montadora> montadoras, List<ModeloVeiculo> modelos) {
        String montNorm = normalizar(resolverAliasMontadora(montNome));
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
            String mMontNorm = normalizar(m.getMontadora().getName());
            String mModNorm = normalizar(m.getNome());
            if ((mMontNorm.contains(montNorm) || montNorm.contains(mMontNorm))
                    && (mModNorm.equals(modNorm) || mModNorm.startsWith(modNorm + " ") || modNorm.startsWith(mModNorm + " "))) {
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
