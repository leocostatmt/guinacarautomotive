package guinacar.guinacarautomotive.service;

import java.text.Normalizer;
import java.util.List;
import java.util.Locale;

/**
 * Biblioteca visual interna de capas de referência por tipo de autopeça (custo R$ 0,00,
 * sem dependência externa e sem risco de link quebrado).
 * <p>
 * Permite preencher automaticamente a foto de capa no Assistente IA, na Importação de XML NF-e
 * e no preenchimento em massa do estoque existente, garantindo identificação visual imediata.
 */
public final class CatalogoImagemReferencia {

    public static final String PREFIXO_REFERENCIA = "/images/pecas-catalogo/";

    public record ItemReferencia(
            String id,
            String label,
            String categoriaSugerida,
            String url,
            List<String> palavrasChave,
            List<String> ncmPrefixos
    ) {}

    private static final List<ItemReferencia> ITENS = List.of(
            // Mais específicos primeiro para evitar colisões (ex.: "filtro de oleo" antes de "oleo")
            new ItemReferencia(
                    "filtro-oleo",
                    "Filtro de Óleo / Combustível",
                    "lubrificantes",
                    PREFIXO_REFERENCIA + "filtro-oleo.jpg",
                    List.of("filtro de oleo", "filtro oleo", "filtro lubrificante", "filtro combustivel", "filtro de combustivel", "filtro diesel", "psl", "ph", "wo-"),
                    List.of("842123")
            ),
            new ItemReferencia(
                    "filtro-ar",
                    "Filtro de Ar / Cabine",
                    "motor",
                    PREFIXO_REFERENCIA + "filtro-ar.jpg",
                    List.of("filtro de ar", "filtro ar", "filtro cabine", "filtro de cabine", "anti polen", "antipolen", "filtro ar condicionado", "arl", "acp", "akx"),
                    List.of("842131")
            ),
            new ItemReferencia(
                    "oleo-motor",
                    "Óleo de Motor / Lubrificante",
                    "lubrificantes",
                    PREFIXO_REFERENCIA + "oleo-motor.jpg",
                    List.of("oleo motor", "oleo de motor", "oleo sintetico", "oleo semissintetico", "oleo mineral", "oleo cambio", "lubrificante", "5w30", "5w40", "0w20", "10w40", "15w40", "20w50", "atf", "fluido freio", "dot4", "dot 4", "dot3", "oleo"),
                    List.of("271019")
            ),
            new ItemReferencia(
                    "disco-freio",
                    "Disco / Tambor de Freio",
                    "freios",
                    PREFIXO_REFERENCIA + "disco-freio.jpg",
                    List.of("disco de freio", "disco freio", "discos de freio", "tambor de freio", "tambor freio", "disco ventilado", "disco solido"),
                    List.of("87083019")
            ),
            new ItemReferencia(
                    "pastilha-freio",
                    "Pastilha / Lona de Freio",
                    "freios",
                    PREFIXO_REFERENCIA + "pastilha-freio.jpg",
                    List.of("pastilha de freio", "pastilha freio", "pastilhas", "pastilha", "lona de freio", "lona freio", "sapata de freio", "sapata freio", "pinca freio", "cilindro mestre", "cilindro de roda", "flexivel freio", "freio"),
                    List.of("87083090", "870830")
            ),
            new ItemReferencia(
                    "amortecedor",
                    "Amortecedor / Mola / Kit Batente",
                    "suspensao",
                    PREFIXO_REFERENCIA + "amortecedor.jpg",
                    List.of("amortecedor", "amortecedores", "kit amortecedor", "batente amortecedor", "coxim amortecedor", "mola helicoidal", "mola dianteira", "mola traseira", "coifa amortecedor", "turbogas", "super"),
                    List.of("870880")
            ),
            new ItemReferencia(
                    "rolamento-cubo",
                    "Rolamento / Cubo de Roda / Homocinética",
                    "suspensao",
                    PREFIXO_REFERENCIA + "rolamento-cubo.jpg",
                    List.of("rolamento", "cubo de roda", "cubo roda", "homocinetica", "junta homocinetica", "tulipa", "trizeta", "semi eixo", "semieixo", "coifa homocinetica"),
                    List.of("848210", "8482")
            ),
            new ItemReferencia(
                    "suspensao-direcao",
                    "Suspensão & Direção (Bandeja, Pivô, Bieleta)",
                    "suspensao",
                    PREFIXO_REFERENCIA + "suspensao-direcao.jpg",
                    List.of("bandeja", "braco oscilante", "pivo", "bieleta", "terminal de direcao", "terminal direcao", "barra axial", "caixa de direcao", "bucha bandeja", "bucha barra", "coxim motor", "coxim cambio", "suspensao", "direcao"),
                    List.of("870894")
            ),
            new ItemReferencia(
                    "bateria",
                    "Bateria Automotiva 12V",
                    "eletrica",
                    PREFIXO_REFERENCIA + "bateria.jpg",
                    List.of("bateria", "60ah", "50ah", "70ah", "45ah", "75ah", "80ah", "100ah", "moura", "heliar", "acumulador"),
                    List.of("850710", "8507")
            ),
            new ItemReferencia(
                    "vela-ignicao",
                    "Vela / Cabo / Bobina de Ignição",
                    "eletrica",
                    PREFIXO_REFERENCIA + "vela-ignicao.jpg",
                    List.of("vela de ignicao", "vela ignicao", "velas", "cabo de vela", "cabo vela", "bobina de ignicao", "bobina ignicao", "bobina", "iridium", "ngk"),
                    List.of("851110", "851130")
            ),
            new ItemReferencia(
                    "correia-motor",
                    "Correia Dentada / Poly-V / Tensor",
                    "motor",
                    PREFIXO_REFERENCIA + "correia-motor.jpg",
                    List.of("correia dentada", "kit correia", "correia poly", "correia alternador", "correia micro v", "correia", "tensor", "esticador", "polia", "corrente comando"),
                    List.of("401035", "40103")
            ),
            new ItemReferencia(
                    "embreagem",
                    "Kit Embreagem (Platô, Disco e Rolamento)",
                    "motor",
                    PREFIXO_REFERENCIA + "embreagem.jpg",
                    List.of("kit embreagem", "embreagem", "plato", "disco embreagem", "atuador embreagem", "cilindro embreagem", "volante bimassa"),
                    List.of("870893")
            ),
            new ItemReferencia(
                    "iluminacao-farol",
                    "Farol / Lanterna / Lâmpada LED",
                    "iluminacao",
                    PREFIXO_REFERENCIA + "iluminacao-farol.jpg",
                    List.of("farol", "lanterna", "pisca", "milha", "neblina", "lampada", "led", "super branca", "xenon", "h4", "h7", "h1", "h11", "hb4", "p21w"),
                    List.of("851220", "853921")
            ),
            new ItemReferencia(
                    "arrefecimento",
                    "Arrefecimento (Radiador, Bomba d'Água, Aditivo)",
                    "arrefecimento",
                    PREFIXO_REFERENCIA + "arrefecimento.svg",
                    List.of("radiador", "bomba d agua", "bomba dagua", "bomba de agua", "bomba agua", "aditivo radiador", "aditivo arrefecimento", "paraflu", "valvula termostatica", "termostatica", "reservatorio expansao", "reservatorio agua", "eletroventilador", "ventoinha", "mangueira radiador", "arrefecimento"),
                    List.of("870891", "841330", "382000")
            ),
            new ItemReferencia(
                    "palheta-limpador",
                    "Palheta / Limpador de Para-brisa",
                    "acessorios",
                    PREFIXO_REFERENCIA + "palheta-limpador.svg",
                    List.of("palheta", "palhetas", "limpador", "parabrisa", "para brisa", "silicone flat", "dyna", "trico"),
                    List.of("851240", "851290")
            ),
            new ItemReferencia(
                    "eletrica-sensores",
                    "Elétrica, Alternador, Sensores & Relés",
                    "eletrica",
                    PREFIXO_REFERENCIA + "eletrica-sensores.svg",
                    List.of("alternador", "motor de partida", "arranque", "sensor", "sonda lambda", "rele", "fusivel", "chicote", "atuador marcha lenta", "bico injetor", "bomba combustivel", "bomba de combustivel", "refil bomba", "interruptor", "cebolinha", "eletrica"),
                    List.of("851150", "851140", "9026", "9032")
            ),
            new ItemReferencia(
                    "escapamento",
                    "Escapamento, Abafador & Catalisador",
                    "escapamento",
                    PREFIXO_REFERENCIA + "escapamento.svg",
                    List.of("escapamento", "abafador", "silencioso", "catalisador", "ponteira", "coletor escape", "downpipe", "flexivel escape"),
                    List.of("870892")
            ),
            new ItemReferencia(
                    "peca-geral",
                    "Peça Mecânica / Motor (Referência Geral)",
                    "motor",
                    PREFIXO_REFERENCIA + "peca-geral.svg",
                    List.of("pistao", "junta cabecote", "jogo de juntas", "retentor", "comando valvulas", "bronzin", "anel segmento", "tucho", "motor"),
                    List.of("8409", "8484", "870899")
            )
    );

    private CatalogoImagemReferencia() {
    }

    public static List<ItemReferencia> listarTodas() {
        return ITENS;
    }

    public static boolean isImagemReferencia(String url) {
        return url != null && url.trim().startsWith(PREFIXO_REFERENCIA);
    }

    /**
     * Identifica automaticamente a foto de capa mais adequada para uma peça a partir
     * do nome, NCM e categoria (sem chamadas de rede, instantâneo e determinístico).
     */
    public static ItemReferencia sugerir(String nomeOuTermo, String ncm, String categoriaSlug) {
        String textoNorm = normalizar(nomeOuTermo);
        String ncmLimpo = ncm != null ? ncm.replaceAll("\\D", "") : "";
        String catNorm = normalizar(categoriaSlug);

        // 1. Melhor correspondência por palavras-chave no nome/termo (priorizando frases mais longas)
        ItemReferencia melhor = null;
        int melhorScore = 0;
        if (!textoNorm.isEmpty()) {
            for (ItemReferencia item : ITENS) {
                if ("peca-geral".equals(item.id())) continue;
                int score = 0;
                for (String kw : item.palavrasChave()) {
                    String kwNorm = normalizar(kw);
                    if (kwNorm.isEmpty()) continue;
                    if (textoNorm.contains(kwNorm)) {
                        // Frases específicas (ex: "filtro de oleo") valem muito mais que palavras genéricas ("oleo")
                        score += kwNorm.contains(" ") ? (20 + kwNorm.length()) : (8 + kwNorm.length());
                    }
                }
                if (score > melhorScore) {
                    melhorScore = score;
                    melhor = item;
                }
            }
        }
        if (melhor != null) {
            return melhor;
        }

        // 2. Correspondência pelo NCM fiscal (8 dígitos ou prefixo)
        if (ncmLimpo.length() >= 4) {
            for (ItemReferencia item : ITENS) {
                for (String pref : item.ncmPrefixos()) {
                    if (ncmLimpo.startsWith(pref)) {
                        return item;
                    }
                }
            }
        }

        // 3. Fallback pela categoria da peça
        if (!catNorm.isEmpty()) {
            if (catNorm.contains("freio")) return buscarPorId("pastilha-freio");
            if (catNorm.contains("suspens")) return buscarPorId("amortecedor");
            if (catNorm.contains("direc")) return buscarPorId("suspensao-direcao");
            if (catNorm.contains("lubrif") || catNorm.contains("oleo")) return buscarPorId("oleo-motor");
            if (catNorm.contains("arrefec")) return buscarPorId("arrefecimento");
            if (catNorm.contains("ilumin") || catNorm.contains("farol")) return buscarPorId("iluminacao-farol");
            if (catNorm.contains("eletr")) return buscarPorId("eletrica-sensores");
            if (catNorm.contains("escap")) return buscarPorId("escapamento");
        }

        return buscarPorId("peca-geral");
    }

    public static ItemReferencia buscarPorId(String id) {
        return ITENS.stream()
                .filter(i -> i.id().equalsIgnoreCase(id))
                .findFirst()
                .orElse(ITENS.get(ITENS.size() - 1));
    }

    private static String normalizar(String s) {
        if (s == null || s.isBlank()) return "";
        return Normalizer.normalize(s.trim().toLowerCase(Locale.ROOT), Normalizer.Form.NFD)
                .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                .replaceAll("[^a-z0-9\\s-]+", " ")
                .replaceAll("\\s+", " ")
                .trim();
    }
}
