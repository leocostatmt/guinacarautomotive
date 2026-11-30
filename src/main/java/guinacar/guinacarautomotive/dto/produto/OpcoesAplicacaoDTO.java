package guinacar.guinacarautomotive.dto.produto;

import java.util.List;

public record OpcoesAplicacaoDTO(
        List<String> motorizacoes,
        List<String> versoes,
        List<String> sistemas
) {
}
