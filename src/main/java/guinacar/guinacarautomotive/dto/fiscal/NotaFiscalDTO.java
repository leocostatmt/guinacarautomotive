package guinacar.guinacarautomotive.dto.fiscal;

import guinacar.guinacarautomotive.dto.fiscal.FiscalDTOs.DiagnosticoRejeicaoDTO;

import java.math.BigDecimal;
import java.time.LocalDateTime;

public record NotaFiscalDTO(
        Long id,
        Long pedidoId,
        String canalVenda,
        String numeroCupomFiscal,
        String clienteNome,
        String cpfNota,
        String modelo,
        String status,
        String referencia,
        String numero,
        String serie,
        String chaveAcesso,
        String protocolo,
        String qrcodeUrl,
        String danfeUrl,
        String xmlUrl,
        BigDecimal valorTotal,
        BigDecimal valorTributosAprox,
        String ambiente,
        String codigoSefaz,
        String mensagemRetorno,
        String motivoCancelamento,
        String emitidaPor,
        Integer tentativasEmissao,
        boolean temXmlSalvo,
        DiagnosticoRejeicaoDTO diagnosticoRejeicao,
        LocalDateTime emitidaEm,
        LocalDateTime canceladaEm,
        LocalDateTime criadoEm,
        LocalDateTime atualizadoEm
) {
}
