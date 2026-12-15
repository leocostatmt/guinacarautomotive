package guinacar.guinacarautomotive.dto.marketing;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.List;

public record PromocaoResponse(
        Long id,
        String nome,
        String badge,
        String tipoDesconto,
        BigDecimal valorDesconto,
        LocalDateTime dataInicio,
        LocalDateTime dataFim,
        boolean ativa,
        boolean exclusivaClube,
        String mensagemEmail,
        LocalDateTime emailEnviadoEm,
        Integer totalEmailsEnviados,
        String statusVigencia,
        LocalDateTime criadoEm,
        List<ProdutoResumoPromocao> produtos
) {
    public record ProdutoResumoPromocao(Long id, String slug, String name, BigDecimal precoOriginal, BigDecimal precoPromocional) {}
}
